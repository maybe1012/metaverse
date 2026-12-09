import { useEffect, useRef, useState } from 'react';
import { Lock, Send, X } from 'lucide-react';
import type { RemotePlayer, WhisperMessage } from '../../lib/useTownMultiplayer';

interface PlayerCardPanelProps {
  /** The selected player, or null when they have left the room. */
  player: RemotePlayer | null;
  fallbackNickname: string;
  messages: WhisperMessage[];
  /** true: stored on the server, false: not stored, undefined: not known yet. */
  recorded: boolean | undefined;
  connected: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}

const ZONE_LABELS: Record<string, string> = {
  plaza: '🌸 광장',
  study: '📚 스터디 카페',
  cinema: '🎬 영화관',
  arcade: '🎮 오락실',
  cafe: '☕ 카페',
  karaoke: '🎤 노래방'
};

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Profile card that opens when another avatar is clicked: who they are, where they are,
 * and a private 1:1 whisper thread with them.
 */
export function PlayerCardPanel({
  player,
  fallbackNickname,
  messages,
  recorded,
  connected,
  onSend,
  onClose
}: PlayerCardPanelProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const nickname = player?.nickname ?? fallbackNickname;
  const canSend = Boolean(player) && connected;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const submit = () => {
    const clean = draft.trim();
    if (!clean || !canSend) return;
    onSend(clean);
    setDraft('');
  };

  return (
    <aside
      aria-label={`${nickname} 프로필과 귓속말`}
      className="app-glass-light pointer-events-auto fixed right-3 top-16 z-40 flex max-h-[70dvh] w-[min(20rem,calc(100vw-1.5rem))] flex-col rounded-3xl p-3.5 shadow-xl sm:right-5 sm:top-20"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-9 w-9 shrink-0 rounded-2xl border border-white shadow-sm"
            style={{ backgroundColor: player?.avatarColor ?? '#E7E5E4' }}
          />
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold text-[#3A2D28]">{nickname}</div>
            <div className="truncate text-[11px] font-semibold text-[#8C776E]">
              {player
                ? `${ZONE_LABELS[player.zone ?? 'plaza'] ?? '🌸 광장'} · ${player.statusBadge || '산책 중'}`
                : '지금은 접속해 있지 않아요'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="프로필 닫기"
          className="shrink-0 cursor-pointer rounded-full bg-[#FFEAF2] p-1.5 text-[#C94B77] hover:bg-[#FFD6E6]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {player?.bio && (
        <p className="mt-2 rounded-2xl bg-white/70 px-3 py-2 text-[11px] font-medium text-[#6B574C]">
          “{player.bio}”
        </p>
      )}

      <div className="mt-2.5 flex items-center gap-1 text-[10px] font-bold text-[#8C776E]">
        <Lock className="h-3 w-3" />
        <span>
          둘만 보이는 귓속말
          {recorded === true && ' · 대화가 저장돼요'}
          {recorded === false && ' · 저장되지 않는 대화예요 (둘 다 로그인해야 저장)'}
        </span>
      </div>

      <div
        ref={listRef}
        className="no-scrollbar mt-1.5 min-h-[7rem] flex-1 space-y-1.5 overflow-y-auto rounded-2xl bg-white/60 p-2"
      >
        {messages.length === 0 ? (
          <p className="py-6 text-center text-[11px] font-medium text-[#A8958C]">
            아직 나눈 귓속말이 없어요. 먼저 인사해 보세요 👋
          </p>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`flex ${message.mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-3 py-1.5 text-[12px] font-medium leading-snug ${
                  message.mine
                    ? 'rounded-br-md bg-gradient-to-r from-[#FF9EBB] to-[#C9B6F2] text-white'
                    : 'rounded-bl-md bg-white text-[#3A2D28] shadow-sm'
                }`}
              >
                <span className="break-words">{message.text}</span>
                <span
                  className={`ml-1.5 text-[9px] ${message.mine ? 'text-white/80' : 'text-[#A8958C]'}`}
                >
                  {formatTime(message.timestamp)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <form
        className="mt-2 flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          type="text"
          value={draft}
          maxLength={200}
          disabled={!canSend}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={canSend ? `${nickname}에게 귓속말` : '상대가 나가서 보낼 수 없어요'}
          className="min-w-0 flex-1 rounded-2xl border border-[#EFE2DA] bg-white/90 px-3 py-2 text-xs font-medium text-[#3A2D28] outline-none focus:border-[#FF9EBB] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!canSend || !draft.trim()}
          aria-label="귓속말 보내기"
          className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] p-2 text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
