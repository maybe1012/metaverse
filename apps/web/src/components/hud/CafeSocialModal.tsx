import { useEffect, useRef, useState } from 'react';
import { Check, Coffee, Copy, Mic, MicOff, Send, Users, Wifi, WifiOff, X } from 'lucide-react';
import type { ChatMessage, RemotePlayer } from '../../lib/useTownMultiplayer';

interface CafeSocialModalProps {
  roomCode: string;
  connected: boolean;
  selfNickname: string;
  remotePlayers: RemotePlayer[];
  chatMessages: ChatMessage[];
  micOn: boolean;
  voiceError: string;
  drink: string;
  onSendChat: (text: string) => void;
  onSendEmoji: (emoji: string) => void;
  onSelectDrink: (drink: string) => void;
  onToggleMic: () => void;
  onStatusChange: (badge: string) => void;
  onClose: () => void;
}

const EMOJI_REACTIONS = ['❤️', '✨', '👏', '💃'];
const CAFE_MENU = [
  { id: 'latte', label: '따뜻한 라떼', emoji: '☕' },
  { id: 'smoothie', label: '딸기 스무디', emoji: '🍓' },
  { id: 'macaron', label: '민트 마카롱', emoji: '🧁' },
  { id: '', label: '내려놓기', emoji: '🙌' }
];

export function CafeSocialModal({
  roomCode,
  connected,
  selfNickname,
  remotePlayers,
  chatMessages,
  micOn,
  voiceError,
  drink,
  onSendChat,
  onSendEmoji,
  onSelectDrink,
  onToggleMic,
  onStatusChange,
  onClose
}: CafeSocialModalProps) {
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onStatusChange('☕ 수다 중');
  }, [onStatusChange]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`
      : `http://localhost:5173/?room=${roomCode}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignore
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendChat(draft);
    setDraft('');
  };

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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FCE4EE] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F5] text-2xl">
              ☕
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#4A3B32]">스트로베리 마카롱 카페</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    connected
                      ? 'bg-[#E7F9F1] text-[#2F8F6D]'
                      : 'bg-[#FFF0E6] text-[#D96B43]'
                  }`}
                >
                  {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  {connected ? `실시간 접속 (${remotePlayers.length + 1}명)` : '싱글 미리보기'}
                </span>
              </div>
              <p className="text-xs text-[#7A655B]">
                초대 링크를 친구에게 보내 같은 광장에서 수다·이모지·음성 대화를 즐기세요.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#FFEAF2] px-3.5 py-2 text-xs font-extrabold text-[#C95A82] hover:bg-[#FFD6E6]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '초대 링크 복사됨!' : '친구 초대 링크 복사'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="cursor-pointer rounded-full bg-[#FFEAF2] p-2 text-[#C95A82]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[260px_1fr]">
          {/* Left: Voice + Friends + Cafe Menu */}
          <div className="space-y-4">
            {/* WebRTC Voice Chat */}
            <div className="rounded-3xl border border-[#F8DCE7] bg-[#FFF6F9] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#4A3B32]">음성 테이블 (WebRTC)</span>
                <button
                  type="button"
                  onClick={onToggleMic}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-extrabold transition ${
                    micOn
                      ? 'bg-[#66C7A3] text-white shadow-sm'
                      : 'bg-white text-[#6B574C] border border-[#F0DCE4]'
                  }`}
                >
                  {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  {micOn ? '마이크 ON' : '마이크 OFF'}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[#7A655B]">
                {micOn
                  ? '다른 친구도 마이크를 켜면 Colyseus 시그널링을 통해 음성으로 대화할 수 있어요.'
                  : '마이크를 켜면 같은 방 친구들과 음성 채팅을 시작합니다.'}
              </p>
              {voiceError && (
                <p className="mt-2 rounded-xl bg-[#FFEAF2] px-2.5 py-1.5 text-[11px] font-bold text-[#C95A82]">
                  {voiceError}
                </p>
              )}
            </div>

            {/* Cafe Menu (Drink in hand) */}
            <div className="rounded-3xl border border-[#F8DCE7] bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <Coffee className="h-3.5 w-3.5 text-[#FF85A9]" /> 카페 메뉴 들기
              </h3>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {CAFE_MENU.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectDrink(item.id)}
                    className={`cursor-pointer rounded-2xl border px-2.5 py-2 text-xs font-bold transition ${
                      drink === item.id
                        ? 'border-[#FF85A9] bg-[#FFEAF2] text-[#C95A82]'
                        : 'border-[#F3E4DC] bg-[#FFFDF9] text-[#6B574C]'
                    }`}
                  >
                    {item.emoji} {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Online Friends */}
            <div className="rounded-3xl border border-[#F8DCE7] bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <Users className="h-3.5 w-3.5 text-[#FF85A9]" /> 함께 있는 친구들
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs">
                <li className="flex items-center justify-between rounded-2xl bg-[#FFF6F9] px-3 py-2 font-bold text-[#4A3B32]">
                  <span>{selfNickname} (나)</span>
                  <span>{micOn ? '🎙️' : '💬'}</span>
                </li>
                {remotePlayers.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl bg-[#FFFDF9] px-3 py-2 text-[#4A3B32]"
                  >
                    <span className="font-semibold">{p.nickname}</span>
                    <span className="text-[11px] text-[#8C7468]">
                      {p.voiceActive ? '🎙️ ' : ''}
                      {p.statusBadge || '🌸'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Realtime Chat & Reactions */}
          <div className="flex h-[420px] flex-col rounded-3xl border border-[#F8DCE7] bg-[#FFF9FB] p-4">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-extrabold text-[#4A3B32]">실시간 카페 수다</span>
              <div className="flex gap-1.5">
                {EMOJI_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onSendEmoji(emoji)}
                    className="cursor-pointer rounded-full bg-white px-2.5 py-1 text-sm shadow-xs transition hover:scale-110"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl bg-white p-3">
              {chatMessages.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#9A8174]">
                  아직 대화가 없어요. 첫 인사를 건네고 아바타 머리 위 말풍선을 띄워보세요!
                </p>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="rounded-2xl bg-[#FFF7FA] px-3 py-2 text-xs">
                    <span className="font-extrabold text-[#D65A86]">{msg.nickname}</span>
                    <span className="mx-1.5 text-[#D8C5BC]">·</span>
                    <span className="text-[#4A3B32]">{msg.text}</span>
                  </div>
                ))
              )}
              <div ref={endRef} />
            </div>

            <form onSubmit={handleSend} className="mt-3 flex gap-2">
              <input
                type="text"
                maxLength={200}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="친구들에게 보낼 메시지 입력..."
                className="flex-1 rounded-2xl border border-[#F3DCE5] bg-white px-4 py-2.5 text-xs font-semibold text-[#4A3B32] outline-none focus:border-[#FF85A9]"
              />
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-[#FF9EBB] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#FF85A9]"
              >
                <Send className="h-3.5 w-3.5" /> 전송
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
