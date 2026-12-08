export interface StudySessionRecord {
  id: string;
  userId: string;
  subject: string;
  memo: string;
  durationSeconds: number;
  focusScore: number;
  startedAt: Date;
  endedAt: Date;
}

export interface DailyStudyPoint {
  date: string;
  label: string;
  seconds: number;
}

export interface SubjectStudyShare {
  subject: string;
  seconds: number;
  percentage: number;
}

export interface StudyStatsSummary {
  todaySeconds: number;
  totalSeconds: number;
  sessionCount: number;
  averageFocusScore: number;
  streakDays: number;
  weeklyDaily: DailyStudyPoint[];
  bySubject: SubjectStudyShare[];
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * Computes daily, weekly, subject-level, and streak statistics from study sessions.
 */
export function computeStudyStats(
  sessions: StudySessionRecord[],
  now = new Date()
): StudyStatsSummary {
  const todayKey = toLocalDateKey(now);
  let todaySeconds = 0;
  let totalSeconds = 0;
  let focusSum = 0;

  const dayTotals = new Map<string, number>();
  const subjectTotals = new Map<string, number>();

  for (const session of sessions) {
    const duration = Math.max(0, Math.round(session.durationSeconds));
    const dateKey = toLocalDateKey(new Date(session.startedAt));
    totalSeconds += duration;
    focusSum += session.focusScore;
    if (dateKey === todayKey) {
      todaySeconds += duration;
    }
    dayTotals.set(dateKey, (dayTotals.get(dateKey) ?? 0) + duration);
    const subject = session.subject.trim() || '기타';
    subjectTotals.set(subject, (subjectTotals.get(subject) ?? 0) + duration);
  }

  // Build trailing 7 days including today
  const weeklyDaily: DailyStudyPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = toLocalDateKey(d);
    weeklyDaily.push({
      date: key,
      label: offset === 0 ? '오늘' : WEEKDAY_LABELS[d.getDay()] ?? '',
      seconds: dayTotals.get(key) ?? 0
    });
  }

  // Compute consecutive study days ending today (or yesterday if today has 0 yet)
  let streakDays = 0;
  const cursor = new Date(now);
  cursor.setHours(0, 0, 0, 0);
  if ((dayTotals.get(toLocalDateKey(cursor)) ?? 0) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((dayTotals.get(toLocalDateKey(cursor)) ?? 0) > 0) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const bySubject: SubjectStudyShare[] = Array.from(subjectTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([subject, seconds]) => ({
      subject,
      seconds,
      percentage: totalSeconds > 0 ? Math.round((seconds / totalSeconds) * 100) : 0
    }));

  return {
    todaySeconds,
    totalSeconds,
    sessionCount: sessions.length,
    averageFocusScore:
      sessions.length > 0 ? Number((focusSum / sessions.length).toFixed(1)) : 0,
    streakDays,
    weeklyDaily,
    bySubject
  };
}
