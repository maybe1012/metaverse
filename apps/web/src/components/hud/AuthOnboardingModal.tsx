import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Sparkles,
  UserPlus
} from 'lucide-react';
import type { AvatarProfile, CharacterType } from '../three/PastelAvatar';
import { AvatarStagePreview } from './AvatarStagePreview';
import { CharacterPicker } from './CharacterPicker';
import {
  applyCharacterSelection,
  applyLookbookToProfile,
  HINT_QUESTIONS,
  getLookbooksFor,
  STYLE_LOOKBOOKS
} from '../../world/avatarCatalog';
import {
  apiRequest,
  encodeAppearance,
  getDeviceId,
  saveAuthSession,
  type ServerUserProfile
} from '../../lib/api';

interface AuthOnboardingModalProps {
  initialProfile: AvatarProfile;
  onAuthenticated: (profile: AvatarProfile) => void;
}

type AuthTab = 'register' | 'login' | 'recover';
type RecoverSubTab = 'find-id' | 'reset-pw';

export function AuthOnboardingModal({
  initialProfile,
  onAuthenticated
}: AuthOnboardingModalProps) {
  const [tab, setTab] = useState<AuthTab>('register');
  const [recoverTab, setRecoverTab] = useState<RecoverSubTab>('find-id');

  // Register state
  const [nickname, setNickname] = useState(
    initialProfile.nickname === '멜로우' ? '' : initialProfile.nickname
  );
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [hintPreset, setHintPreset] = useState<string>(HINT_QUESTIONS[0]);
  const [customHint, setCustomHint] = useState('');
  const [hintAnswer, setHintAnswer] = useState('');
  const [selectedLookId, setSelectedLookId] = useState<string>(STYLE_LOOKBOOKS[0]!.id);
  const [draftAvatar, setDraftAvatar] = useState<AvatarProfile>(() =>
    applyLookbookToProfile({ characterType: 'girl', ...initialProfile }, STYLE_LOOKBOOKS[0]!)
  );

  const handleSelectCharacter = (charType: CharacterType) => {
    const next = applyCharacterSelection(draftAvatar, charType);
    // A lookbook of another group no longer applies, so nothing is highlighted
    if (!getLookbooksFor(charType).some((look) => look.id === selectedLookId)) setSelectedLookId('');
    setDraftAvatar(next);
  };
  const [idCheckStatus, setIdCheckStatus] = useState<{
    checked: boolean;
    available: boolean;
    message: string;
  }>({ checked: false, available: false, message: '' });

  // Login state
  const [loginInputId, setLoginInputId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Recover state
  const [findNickname, setFindNickname] = useState('');
  const [findHintQuestion, setFindHintQuestion] = useState<string>(HINT_QUESTIONS[0]);
  const [findHintCustom, setFindHintCustom] = useState('');
  const [findHintAnswer, setFindHintAnswer] = useState('');
  const [foundLoginId, setFoundLoginId] = useState('');

  const [resetLoginId, setResetLoginId] = useState('');
  const [fetchedHintQuestion, setFetchedHintQuestion] = useState('');
  const [resetHintAnswer, setResetHintAnswer] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const previewProfile: AvatarProfile = {
    ...draftAvatar,
    nickname: nickname.trim() || '나만의 아바타'
  };

  useEffect(() => {
    const trimmed = loginId.trim();
    if (!trimmed) {
      setIdCheckStatus({ checked: false, available: false, message: '' });
      return;
    }
    if (trimmed.length < 4) {
      setIdCheckStatus({
        checked: false,
        available: false,
        message: '최소 4자리 이상 입력해 주세요'
      });
      return;
    }

    const timer = window.setTimeout(() => {
      void apiRequest<{ available: boolean; reason?: string }>(
        `/api/auth/check?loginId=${encodeURIComponent(trimmed)}`
      )
        .then((res) => {
          setIdCheckStatus({
            checked: true,
            available: res.available,
            message: res.available ? '사용 가능한 아이디예요' : (res.reason ?? '이미 사용 중입니다')
          });
        })
        .catch(() => {
          setIdCheckStatus({ checked: false, available: false, message: '' });
        });
    }, 320);

    return () => window.clearTimeout(timer);
  }, [loginId]);

  const effectiveHintQuestion =
    hintPreset === '__custom__' ? customHint.trim() : hintPreset;
  const effectiveFindHintQuestion =
    findHintQuestion === '__custom__' ? findHintCustom.trim() : findHintQuestion;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanNick = nickname.trim();
    const cleanId = loginId.trim();
    if (!cleanNick) {
      setErrorMsg('사용할 닉네임을 입력해 주세요.');
      return;
    }
    if (cleanId.length < 4) {
      setErrorMsg('아이디는 최소 4자리 이상이어야 합니다.');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('비밀번호는 최소 4자리 이상이어야 합니다.');
      return;
    }
    if (!effectiveHintQuestion || !hintAnswer.trim()) {
      setErrorMsg('아이디·비밀번호 찾기용 힌트 질문과 답변을 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const nextAvatar: AvatarProfile = {
        ...draftAvatar,
        nickname: cleanNick,
        loginId: cleanId.toLowerCase()
      };
      const res = await apiRequest<{ profile: ServerUserProfile; deviceToken: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            loginId: cleanId,
            password,
            nickname: cleanNick,
            hintQuestion: effectiveHintQuestion,
            hintAnswer: hintAnswer.trim(),
            deviceId: getDeviceId(),
            avatarColor: nextAvatar.color,
            accessory: nextAvatar.accessory,
            appearanceJson: encodeAppearance(nextAvatar)
          })
        }
      );
      const saved = saveAuthSession(res.profile, res.deviceToken);
      onAuthenticated(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '계정 생성에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (loginInputId.trim().length < 4 || loginPassword.length < 4) {
      setErrorMsg('아이디와 비밀번호(4자리 이상)를 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ profile: ServerUserProfile; deviceToken: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            loginId: loginInputId.trim(),
            password: loginPassword,
            deviceId: getDeviceId()
          })
        }
      );
      const saved = saveAuthSession(res.profile, res.deviceToken);
      onAuthenticated(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFindId = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setFoundLoginId('');

    if (!findNickname.trim() || !effectiveFindHintQuestion || !findHintAnswer.trim()) {
      setErrorMsg('닉네임, 힌트 질문, 답변을 모두 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ loginId: string }>('/api/auth/find-id', {
        method: 'POST',
        body: JSON.stringify({
          nickname: findNickname.trim(),
          hintQuestion: effectiveFindHintQuestion,
          hintAnswer: findHintAnswer.trim()
        })
      });
      setFoundLoginId(res.loginId);
      setInfoMsg(`등록된 아이디를 찾았어요: ${res.loginId}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '아이디를 찾지 못했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupHint = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (resetLoginId.trim().length < 4) {
      setErrorMsg('아이디 4자리 이상을 먼저 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ loginId: string; hintQuestion: string }>(
        '/api/auth/hint-question',
        {
          method: 'POST',
          body: JSON.stringify({ loginId: resetLoginId.trim() })
        }
      );
      setFetchedHintQuestion(res.hintQuestion);
    } catch (err) {
      setFetchedHintQuestion('');
      setErrorMsg(err instanceof Error ? err.message : '힌트 질문 조회에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (resetLoginId.trim().length < 4 || !resetHintAnswer.trim() || resetNewPassword.length < 4) {
      setErrorMsg('아이디, 힌트 답변, 새 비밀번호(4자리 이상)를 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        profile: ServerUserProfile;
        deviceToken: string;
      }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          loginId: resetLoginId.trim(),
          hintAnswer: resetHintAnswer.trim(),
          newPassword: resetNewPassword,
          deviceId: getDeviceId()
        })
      });
      const saved = saveAuthSession(res.profile, res.deviceToken);
      onAuthenticated(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '비밀번호 재설정에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181326]/55 p-3 backdrop-blur-md sm:p-5">
      <div className="app-glass-light max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-[30px] p-4 sm:p-7">
        {/* Top Welcome Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF9EBB] to-[#C9B6F2] text-white shadow-md">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-[#3A2D28] sm:text-xl">
                MellowTown 에 오신 걸 환영해요
              </h1>
              <p className="text-xs font-medium text-[#7D6B63]">
                나만의 아이덴티티를 만들고, 이 기기에서 바로 자동 재접속해요
              </p>
            </div>
          </div>

          {/* Main Mode Switcher */}
          <div className="flex rounded-2xl bg-[#F4EAE4] p-1 text-xs font-bold">
            {[
              { id: 'register' as AuthTab, label: '새 캐릭터', icon: UserPlus },
              { id: 'login' as AuthTab, label: '로그인', icon: LogIn },
              { id: 'recover' as AuthTab, label: '아이디·비번 찾기', icon: KeyRound }
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 transition ${
                    active
                      ? 'bg-white text-[#3A2D28] shadow-sm'
                      : 'text-[#7D6B63] hover:text-[#3A2D28]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#F472B6]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-[270px_1fr]">
          {/* Left: Live 3D Character Studio Preview */}
          <div className="flex flex-col gap-3">
            <AvatarStagePreview profile={previewProfile} heightClass="h-52 md:h-64" />

            <div className="rounded-2xl border border-[#F3E7E0] bg-white/70 p-2.5">
              <span className="mb-1.5 block text-[11px] font-bold text-[#3A2D28]">
                캐릭터 선택 (여자 · 남자 · 동물)
              </span>
              <CharacterPicker
                selected={draftAvatar.characterType ?? 'girl'}
                onSelect={handleSelectCharacter}
                compact
              />
            </div>

            <div>
              <span className="text-[11px] font-bold text-[#7D6B63]">
                스타일 룩북 선택
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {getLookbooksFor(draftAvatar.characterType).map((look) => {
                  const selected = selectedLookId === look.id;
                  return (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => {
                        setSelectedLookId(look.id);
                        setDraftAvatar((prev) => applyLookbookToProfile(prev, look));
                      }}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-2xl border px-2.5 py-2 text-left transition ${
                        selected
                          ? 'border-[#FF85A9] bg-[#FFF0F5] shadow-sm'
                          : 'border-[#F1E4DC] bg-white/85 hover:bg-[#FFF8F4]'
                      }`}
                    >
                      <span className="shrink-0 text-sm">{look.emoji}</span>
                      <span className="min-w-0 truncate text-[11px] font-bold text-[#3A2D28]">
                        {look.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Auth Form Area */}
          <div className="flex flex-col justify-between rounded-[24px] border border-white/90 bg-white/80 p-4 shadow-sm sm:p-5">
            {errorMsg && (
              <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="mb-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                {infoMsg}
              </div>
            )}

            {tab === 'register' && (
              <form onSubmit={(e) => void handleRegister(e)} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#7D6B63]">
                      메타버스 닉네임
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="예: 시연, 딸기라떼"
                      className="mt-1 w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-[#7D6B63]">
                        아이디 (4자리 이상)
                      </label>
                      {idCheckStatus.message && (
                        <span
                          className={`text-[10px] font-bold ${
                            idCheckStatus.available ? 'text-emerald-600' : 'text-rose-500'
                          }`}
                        >
                          {idCheckStatus.message}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={20}
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="영문·숫자·한글 4자+"
                      className="mt-1 w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">
                    비밀번호 (4자리 이상)
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPw ? 'text' : 'password'}
                      maxLength={64}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="4자리 이상 숫자 또는 비밀번호"
                      className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 pr-10 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#9A857B]"
                      aria-label="비밀번호 표시 전환"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#F3E7E0] bg-[#FFF9F5] p-3">
                  <span className="block text-[11px] font-bold text-[#7D6B63]">
                    아이디·비밀번호 찾기 힌트 설정
                  </span>
                  <select
                    value={hintPreset}
                    onChange={(e) => setHintPreset(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#EFE2DA] bg-white px-3 py-2 text-xs font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                  >
                    {HINT_QUESTIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                    <option value="__custom__">직접 질문 입력하기</option>
                  </select>
                  {hintPreset === '__custom__' && (
                    <input
                      type="text"
                      maxLength={80}
                      value={customHint}
                      onChange={(e) => setCustomHint(e.target.value)}
                      placeholder="나만의 힌트 질문을 입력해 주세요"
                      className="mt-1.5 w-full rounded-xl border border-[#EFE2DA] bg-white px-3 py-2 text-xs font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                  )}
                  <input
                    type="text"
                    maxLength={64}
                    value={hintAnswer}
                    onChange={(e) => setHintAnswer(e.target.value)}
                    placeholder="힌트 답변 입력 (예: 바닐라라떼)"
                    className="mt-1.5 w-full rounded-xl border border-[#EFE2DA] bg-white px-3 py-2 text-xs font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] py-3 text-sm font-bold text-white shadow-md transition hover:brightness-105 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{submitting ? '아바타 생성 중...' : '내 아바타 만들고 입장하기'}</span>
                </button>
              </form>
            )}

            {tab === 'login' && (
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">아이디</label>
                  <input
                    type="text"
                    value={loginInputId}
                    onChange={(e) => setLoginInputId(e.target.value)}
                    placeholder="가입한 아이디 입력"
                    className="mt-1 w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">
                    비밀번호 (4자리 이상)
                  </label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="비밀번호 입력"
                    className="mt-1 w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                  />
                </div>
                <p className="rounded-2xl bg-[#FFF7F2] px-3.5 py-2.5 text-[11px] font-medium text-[#7D6B63]">
                  로그인에 성공하면 이 단말기에 인증 토큰이 안전하게 저장되어, 다음 방문부터는 별도 입력 없이 자동으로 내 캐릭터로 재접속됩니다.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] py-3 text-sm font-bold text-white shadow-md transition hover:brightness-105 disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{submitting ? '불러오는 중...' : '내 아바타로 입장하기'}</span>
                </button>
              </form>
            )}

            {tab === 'recover' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4EAE4] p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setRecoverTab('find-id');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`cursor-pointer rounded-xl py-1.5 transition ${
                      recoverTab === 'find-id' ? 'bg-white text-[#3A2D28] shadow-sm' : 'text-[#7D6B63]'
                    }`}
                  >
                    아이디 찾기
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoverTab('reset-pw');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`cursor-pointer rounded-xl py-1.5 transition ${
                      recoverTab === 'reset-pw' ? 'bg-white text-[#3A2D28] shadow-sm' : 'text-[#7D6B63]'
                    }`}
                  >
                    비밀번호 재설정
                  </button>
                </div>

                {recoverTab === 'find-id' ? (
                  <form onSubmit={(e) => void handleFindId(e)} className="space-y-2.5">
                    <input
                      type="text"
                      value={findNickname}
                      onChange={(e) => setFindNickname(e.target.value)}
                      placeholder="가입 시 사용한 닉네임"
                      className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                    <select
                      value={findHintQuestion}
                      onChange={(e) => setFindHintQuestion(e.target.value)}
                      className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-xs font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    >
                      {HINT_QUESTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                      <option value="__custom__">직접 입력한 질문</option>
                    </select>
                    {findHintQuestion === '__custom__' && (
                      <input
                        type="text"
                        value={findHintCustom}
                        onChange={(e) => setFindHintCustom(e.target.value)}
                        placeholder="가입 시 입력한 힌트 질문"
                        className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-xs font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                      />
                    )}
                    <input
                      type="text"
                      value={findHintAnswer}
                      onChange={(e) => setFindHintAnswer(e.target.value)}
                      placeholder="힌트 답변"
                      className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full cursor-pointer rounded-2xl bg-[#3A2D28] py-2.5 text-xs font-bold text-white transition hover:bg-[#4F3E37]"
                    >
                      아이디 찾기
                    </button>
                    {foundLoginId && (
                      <button
                        type="button"
                        onClick={() => {
                          setLoginInputId(foundLoginId);
                          setTab('login');
                        }}
                        className="w-full cursor-pointer rounded-2xl bg-[#FFEAF2] py-2 text-xs font-bold text-[#C94B77]"
                      >
                        찾은 아이디({foundLoginId})로 바로 로그인하기 →
                      </button>
                    )}
                  </form>
                ) : (
                  <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={resetLoginId}
                        onChange={(e) => setResetLoginId(e.target.value)}
                        placeholder="아이디 입력"
                        className="min-w-0 flex-1 rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleLookupHint()}
                        className="cursor-pointer rounded-2xl bg-[#F4EAE4] px-3.5 text-xs font-bold text-[#3A2D28] hover:bg-[#EADBD2]"
                      >
                        힌트 보기
                      </button>
                    </div>
                    {fetchedHintQuestion && (
                      <div className="rounded-2xl bg-[#FFF7F2] px-3.5 py-2 text-xs font-bold text-[#C94B77]">
                        힌트 질문: {fetchedHintQuestion}
                      </div>
                    )}
                    <input
                      type="text"
                      value={resetHintAnswer}
                      onChange={(e) => setResetHintAnswer(e.target.value)}
                      placeholder="힌트 답변 입력"
                      className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                    <input
                      type="password"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="새 비밀번호 (4자리 이상)"
                      className="w-full rounded-2xl border border-[#EFE2DA] bg-[#FFFDFB] px-3.5 py-2.5 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] py-2.5 text-xs font-bold text-white shadow-md"
                    >
                      비밀번호 재설정 & 자동 입장
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
