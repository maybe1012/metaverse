import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock, Flame, Pause, Play, RotateCcw, Save, Star, X } from 'lucide-react';
import { apiRequest, formatClock, formatDurationKo, getUserId } from '../../lib/api';

interface StudySessionItem {
  id: string;
  subject: string;
  memo: string;
  durationSeconds: number;
  focusScore: number;
  startedAt: string;
}

interface StudyStats {
  todaySeconds: number;
  totalSeconds: number;
  sessionCount: number;
  averageFocusScore: number;
  streakDays: number;
  weeklyDaily: { date: string; label: string; seconds: number }[];
  bySubject: { subject: string; seconds: number; percentage: number }[];
}

interface StudyCafeModalProps {
  nickname: string;
  initialElapsedSeconds?: number;
  onSavedStudy?: () => void;
  onClose: () => void;
  onStatusChange: (badge: string) => void;
}

const DEFAULT_SUBJECTS = ['개발', '영어', '자격증', '독서', '기타'];
const POMODORO_FOCUS_SEC = 25 * 60;
const POMODORO_BREAK_SEC = 5 * 60;
const LOCAL_STUDY_KEY = 'mellowtown:studySessions';

function computeLocalStats(sessions: StudySessionItem[]): StudyStats {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  let todaySeconds = 0;
  let totalSeconds = 0;
  let focusSum = 0;
  const subjectMap = new Map<string, number>();

  for (const s of sessions) {
    totalSeconds += s.durationSeconds;
    focusSum += s.focusScore;
    if (s.startedAt.slice(0, 10) === todayStr) todaySeconds += s.durationSeconds;
    subjectMap.set(s.subject, (subjectMap.get(s.subject) ?? 0) + s.durationSeconds);
  }

  const weeklyDaily = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const sec = sessions
      .filter((s) => s.startedAt.slice(0, 10) === key)
      .reduce((acc, s) => acc + s.durationSeconds, 0);
    return {
      date: key,
      label: i === 6 ? '오늘' : ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] ?? '',
      seconds: sec
    };
  });

  return {
    todaySeconds,
    totalSeconds,
    sessionCount: sessions.length,
    averageFocusScore: sessions.length > 0 ? Number((focusSum / sessions.length).toFixed(1)) : 0,
    streakDays: todaySeconds > 0 ? 1 : 0,
    weeklyDaily,
    bySubject: Array.from(subjectMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([subject, seconds]) => ({
        subject,
        seconds,
        percentage: totalSeconds > 0 ? Math.round((seconds / totalSeconds) * 100) : 0
      }))
  };
}

export function StudyCafeModal({
  nickname,
  initialElapsedSeconds = 0,
  onSavedStudy,
  onClose,
  onStatusChange
}: StudyCafeModalProps) {
  const userId = useMemo(() => getUserId(), []);
  const [mode, setMode] = useState<'stopwatch' | 'pomodoro'>(
    initialElapsedSeconds > 0 ? 'stopwatch' : 'pomodoro'
  );
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialElapsedSeconds);
  const [pomodoroPhase, setPomodoroPhase] = useState<'focus' | 'break'>('focus');
  const [pomodoroRemaining, setPomodoroRemaining] = useState(POMODORO_FOCUS_SEC);

  const [subject, setSubject] = useState('개발');
  const [customSubject, setCustomSubject] = useState('');
  const [memo, setMemo] = useState('');
  const [focusScore, setFocusScore] = useState(5);
  const [manualMinutes, setManualMinutes] = useState('25');

  const [sessions, setSessions] = useState<StudySessionItem[]>([]);
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const loadStudyData = useCallback(async () => {
    try {
      const [listRes, statsRes] = await Promise.all([
        apiRequest<{ sessions: StudySessionItem[] }>(`/api/study?userId=${encodeURIComponent(userId)}`),
        apiRequest<StudyStats>(`/api/study/stats?userId=${encodeURIComponent(userId)}`)
      ]);
      setSessions(listRes.sessions);
      setStats(statsRes);
      setIsOfflineMode(false);
    } catch {
      setIsOfflineMode(true);
      try {
        const raw = localStorage.getItem(LOCAL_STUDY_KEY);
        const local = raw ? (JSON.parse(raw) as StudySessionItem[]) : [];
        setSessions(local);
        setStats(computeLocalStats(local));
      } catch {
        setSessions([]);
      }
    }
  }, [userId]);

  useEffect(() => {
    void loadStudyData();
  }, [loadStudyData]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      if (mode === 'stopwatch') {
        setElapsedSeconds((prev) => prev + 1);
      } else {
        setPomodoroRemaining((prev) => {
          if (prev <= 1) {
            if (pomodoroPhase === 'focus') {
              setPomodoroPhase('break');
              setElapsedSeconds((e) => e + POMODORO_FOCUS_SEC);
              return POMODORO_BREAK_SEC;
            }
            setPomodoroPhase('focus');
            return POMODORO_FOCUS_SEC;
          }
          return prev - 1;
        });
        if (pomodoroPhase === 'focus') {
          setElapsedSeconds((prev) => prev + 1);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, mode, pomodoroPhase]);

  useEffect(() => {
    if (isRunning) {
      const clock = mode === 'stopwatch' ? formatClock(elapsedSeconds) : formatClock(pomodoroRemaining);
      onStatusChange(`📚 열공 중 (${clock})`);
    }
  }, [isRunning, mode, elapsedSeconds, pomodoroRemaining, onStatusChange]);

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
    setPomodoroPhase('focus');
    setPomodoroRemaining(POMODORO_FOCUS_SEC);
    onStatusChange('📚 스터디카페 휴식');
  };

  const handleSaveSession = async (overrideSeconds?: number) => {
    const activeSubject = customSubject.trim() || subject;
    const durationSeconds =
      overrideSeconds ?? (elapsedSeconds > 0 ? elapsedSeconds : Math.max(60, Number(manualMinutes || 25) * 60));

    if (!activeSubject) {
      setFeedback('과목을 입력해 주세요.');
      return;
    }

    setSaving(true);
    setFeedback('');
    try {
      if (!isOfflineMode) {
        await apiRequest('/api/study', {
          method: 'POST',
          body: JSON.stringify({
            userId,
            nickname,
            subject: activeSubject,
            memo,
            durationSeconds,
            focusScore
          })
        });
      } else {
        const nextItem: StudySessionItem = {
          id: `local-${Date.now()}`,
          subject: activeSubject,
          memo,
          durationSeconds,
          focusScore,
          startedAt: new Date().toISOString()
        };
        const nextList = [nextItem, ...sessions];
        localStorage.setItem(LOCAL_STUDY_KEY, JSON.stringify(nextList));
      }

      setMemo('');
      handleReset();
      onSavedStudy?.();
      onStatusChange('📚 열공 완료!');
      setFeedback(`"${activeSubject}" ${formatDurationKo(durationSeconds)} 기록이 저장되었어요!`);
      await loadStudyData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const maxDailySeconds = Math.max(
    1800,
    ...(stats?.weeklyDaily.map((d) => d.seconds) ?? [1800])
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3B32]/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-2 border-white bg-[#FFFDF9]/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#E7F5EE] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E7F9F1] text-2xl shadow-sm">
              📚
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#4A3B32]">민트 스터디카페</h2>
                <span className="rounded-full bg-[#E7F9F1] px-2.5 py-0.5 text-[11px] font-bold text-[#2F8F6D]">
                  {isOfflineMode ? '로컬 저장 모드' : 'PostgreSQL 연동'}
                </span>
              </div>
              <p className="text-xs font-medium text-[#7A655B]">
                집중 시간을 재고 과목별 공부 기록을 차트로 모아보세요.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="cursor-pointer rounded-full bg-[#FFEAF2] p-2 text-[#C95A82] hover:bg-[#FFD6E6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {/* Left: Timer & Study Log Form */}
          <div className="space-y-4 rounded-3xl border border-[#DCEFE6] bg-[#F7FCF9] p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2F8F6D]">
                <Clock className="h-4 w-4" /> 집중 타이머
              </span>
              <div className="flex rounded-2xl bg-white p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    setMode('pomodoro');
                  }}
                  className={`cursor-pointer rounded-xl px-3 py-1 text-xs font-bold transition ${
                    mode === 'pomodoro' ? 'bg-[#9BE3C8] text-[#215944]' : 'text-[#7A655B]'
                  }`}
                >
                  뽀모도로
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    setMode('stopwatch');
                  }}
                  className={`cursor-pointer rounded-xl px-3 py-1 text-xs font-bold transition ${
                    mode === 'stopwatch' ? 'bg-[#9BE3C8] text-[#215944]' : 'text-[#7A655B]'
                  }`}
                >
                  스톱워치
                </button>
              </div>
            </div>

            <div className="rounded-3xl bg-white py-5 text-center shadow-xs">
              <div className="text-xs font-bold text-[#66A88F]">
                {mode === 'pomodoro'
                  ? pomodoroPhase === 'focus'
                    ? '🌱 25분 집중 타임'
                    : '🍵 5분 휴식 타임'
                  : '⏱️ 자유 측정 모드'}
              </div>
              <div className="mt-1 font-mono text-5xl font-black tracking-tight text-[#4A3B32]">
                {mode === 'stopwatch' ? formatClock(elapsedSeconds) : formatClock(pomodoroRemaining)}
              </div>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsRunning((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#66C7A3] px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#52B590]"
                >
                  {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {isRunning ? '일시정지' : '공부 시작'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-[#EFE6E0] px-3.5 py-2 text-xs font-bold text-[#6B574C] hover:bg-[#E4D7CF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> 초기화
                </button>
              </div>
            </div>

            {/* Subject & Memo Form */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#6B574C]">과목 태그</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {DEFAULT_SUBJECTS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setSubject(item);
                        setCustomSubject('');
                      }}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        subject === item && !customSubject
                          ? 'bg-[#9BE3C8] text-[#215944]'
                          : 'bg-white text-[#6B574C] hover:bg-[#E7F9F1]'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="직접 입력 (예: React, SQLD)"
                  className="mt-2 w-full rounded-2xl border border-[#DCEFE6] bg-white px-3.5 py-2 text-xs font-semibold text-[#4A3B32] outline-none focus:border-[#66C7A3]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#6B574C]">공부 내용 메모</label>
                <textarea
                  rows={2}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="오늘 무엇을 공부했나요?"
                  className="mt-1 w-full rounded-2xl border border-[#DCEFE6] bg-white px-3.5 py-2 text-xs text-[#4A3B32] outline-none focus:border-[#66C7A3]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#6B574C]">집중도</label>
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFocusScore(star)}
                        className="cursor-pointer p-0.5"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            star <= focusScore
                              ? 'fill-[#FFD54F] text-[#F5B041]'
                              : 'text-[#D6CCC5]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {elapsedSeconds === 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#6B574C]">직접 기록(분):</span>
                    <input
                      type="number"
                      min={1}
                      max={600}
                      value={manualMinutes}
                      onChange={(e) => setManualMinutes(e.target.value)}
                      className="w-16 rounded-xl border border-[#DCEFE6] bg-white px-2 py-1 text-center text-xs font-bold text-[#4A3B32]"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveSession()}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#FF9EBB] py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#FF85A9] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {elapsedSeconds > 0
                  ? `측정 시간(${formatDurationKo(elapsedSeconds)}) 저장하기`
                  : `공부 기록(${manualMinutes || 25}분) 저장하기`}
              </button>

              {feedback && (
                <p className="rounded-xl bg-[#E7F9F1] px-3 py-2 text-center text-xs font-bold text-[#2F8F6D]">
                  {feedback}
                </p>
              )}
            </div>
          </div>

          {/* Right: Stats Dashboard & History */}
          <div className="space-y-4">
            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#E7F9F1] p-3.5">
                <div className="text-[11px] font-bold text-[#2F8F6D]">오늘 공부</div>
                <div className="mt-1 text-base font-extrabold text-[#4A3B32]">
                  {formatDurationKo(stats?.todaySeconds ?? 0)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFF0F5] p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[#D65A86]">
                  <Flame className="h-3.5 w-3.5" /> 연속 학습
                </div>
                <div className="mt-1 text-base font-extrabold text-[#4A3B32]">
                  {stats?.streakDays ?? 0}일
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFF8E6] p-3.5">
                <div className="text-[11px] font-bold text-[#C78D20]">평균 집중도</div>
                <div className="mt-1 text-base font-extrabold text-[#4A3B32]">
                  ★ {stats?.averageFocusScore ?? 0}
                </div>
              </div>
            </div>

            {/* Weekly Bar Chart */}
            <div className="rounded-3xl border border-[#F1E4DC] bg-white p-4">
              <h3 className="text-xs font-extrabold text-[#4A3B32]">주간 공부 그래프 (최근 7일)</h3>
              <div className="mt-3 flex h-28 items-end justify-between gap-2">
                {(stats?.weeklyDaily ?? []).map((day) => {
                  const pct = Math.max(8, Math.round((day.seconds / maxDailySeconds) * 100));
                  return (
                    <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-[10px] font-semibold text-[#8C7468]">
                        {day.seconds > 0 ? `${Math.round(day.seconds / 60)}m` : ''}
                      </span>
                      <div className="flex h-18 w-full items-end rounded-xl bg-[#F8F3EF] p-1">
                        <div
                          className="w-full rounded-lg bg-[#9BE3C8] transition-all"
                          style={{ height: `${day.seconds > 0 ? pct : 6}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-[#6B574C]">{day.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subject Share */}
            <div className="rounded-3xl border border-[#F1E4DC] bg-white p-4">
              <h3 className="text-xs font-extrabold text-[#4A3B32]">과목별 공부 비중</h3>
              {stats && stats.bySubject.length > 0 ? (
                <div className="mt-2.5 space-y-2">
                  {stats.bySubject.slice(0, 4).map((item) => (
                    <div key={item.subject} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold text-[#4A3B32]">
                        <span>{item.subject}</span>
                        <span className="text-[#66A88F]">
                          {formatDurationKo(item.seconds)} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#F5ECE6]">
                        <div
                          className="h-full rounded-full bg-[#66C7A3]"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#9A8174]">
                  아직 공부 기록이 없어요. 왼쪽 타이머로 첫 집중 세션을 기록해 보세요!
                </p>
              )}
            </div>

            {/* Recent Study History */}
            <div className="rounded-3xl border border-[#F1E4DC] bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <BookOpen className="h-3.5 w-3.5 text-[#66C7A3]" /> 최근 공부 히스토리
              </h3>
              <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {sessions.length === 0 ? (
                  <p className="text-xs text-[#9A8174]">기록된 세션이 없습니다.</p>
                ) : (
                  sessions.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-2xl bg-[#FFF9F5] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <span className="font-extrabold text-[#2F8F6D]">[{s.subject}]</span>{' '}
                        <span className="text-[#4A3B32]">{s.memo || '집중 학습 완료'}</span>
                      </div>
                      <div className="shrink-0 text-right font-bold text-[#7A655B]">
                        {formatDurationKo(s.durationSeconds)} · ★{s.focusScore}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
