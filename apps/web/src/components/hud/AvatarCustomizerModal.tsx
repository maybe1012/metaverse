import { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import type { AccessoryType, AvatarProfile } from '../three/PastelAvatar';

interface AvatarCustomizerModalProps {
  profile: AvatarProfile;
  onSave: (next: AvatarProfile) => void;
  onClose: () => void;
}

const PASTEL_OUTFITS = [
  { name: '딸기우유', color: '#FF9EBB' },
  { name: '민트마카롱', color: '#9BE3C8' },
  { name: '라벤더', color: '#C9B6F2' },
  { name: '레몬버터', color: '#FFE08A' },
  { name: '피치소다', color: '#FFB396' },
  { name: '하늘솜사탕', color: '#A6DCFA' }
];

const ACCESSORIES: { id: AccessoryType; label: string; emoji: string }[] = [
  { id: 'ribbon', label: '리본 핀', emoji: '🎀' },
  { id: 'cat-ears', label: '고양이 귀', emoji: '🐱' },
  { id: 'star-pin', label: '별빛 핀', emoji: '⭐' }
];

export function AvatarCustomizerModal({ profile, onSave, onClose }: AvatarCustomizerModalProps) {
  const [nickname, setNickname] = useState(profile.nickname);
  const [color, setColor] = useState(profile.color);
  const [accessory, setAccessory] = useState<AccessoryType>(profile.accessory);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A3B32]/25 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border-2 border-white bg-[#FFFDF9] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#FF85A9]" />
            <h2 className="text-lg font-extrabold text-[#4A3B32]">아바타 꾸미기</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full bg-[#FFEAF2] p-1.5 text-[#C95A82]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#7B6559]">닉네임</label>
            <input
              type="text"
              maxLength={14}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#F0DCD2] bg-[#FFF7F0] px-4 py-2.5 text-sm font-semibold text-[#4A3B32] outline-none focus:border-[#FF9EBB]"
              placeholder="내 닉네임 입력"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#7B6559]">파스텔 의상 컬러</label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {PASTEL_OUTFITS.map((item) => (
                <button
                  key={item.color}
                  type="button"
                  onClick={() => setColor(item.color)}
                  className={`flex cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                    color === item.color
                      ? 'border-[#FF85A9] bg-[#FFEAF2] text-[#4A3B32]'
                      : 'border-[#F3E4DC] bg-white text-[#6B574C]'
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#7B6559]">머리 장식</label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ACCESSORIES.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setAccessory(acc.id)}
                  className={`cursor-pointer rounded-2xl border px-3 py-2.5 text-xs font-bold transition ${
                    accessory === acc.id
                      ? 'border-[#FF85A9] bg-[#FFEAF2] text-[#4A3B32]'
                      : 'border-[#F3E4DC] bg-white text-[#6B574C]'
                  }`}
                >
                  <div className="text-base">{acc.emoji}</div>
                  <div className="mt-0.5">{acc.label}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-2xl bg-[#F5EAE3] px-4 py-2 text-xs font-bold text-[#6B574C]"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({
                ...profile,
                nickname: nickname.trim() || '멜로우친구',
                color,
                accessory
              });
              onClose();
            }}
            className="cursor-pointer rounded-2xl bg-[#FF9EBB] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#FF85A9]"
          >
            저장하기
          </button>
        </div>
      </div>
    </div>
  );
}
