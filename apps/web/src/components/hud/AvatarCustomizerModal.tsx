import { useState } from 'react';
import { Dices, LogOut, Sparkles, X } from 'lucide-react';
import {
  type AccessoryType,
  type AvatarProfile,
  type BackGearType,
  type CharacterType,
  type OutfitType
} from '../three/PastelAvatar';
import { AvatarStagePreview } from './AvatarStagePreview';
import { CharacterPicker } from './CharacterPicker';
import { getCharacterGroup } from '../../world/avatarBody';
import {
  applyCharacterSelection,
  applyLookbookToProfile,
  AURA_COLORS,
  BACK_GEARS,
  BOTTOM_COLORS,
  EYE_COLORS,
  getAccessoriesFor,
  getLookbooksFor,
  HAIR_COLORS,
  OUTFITS,
  SHOE_COLORS,
  SKIN_TONES,
  TOP_COLORS,
  type ColorOption
} from '../../world/avatarCatalog';

interface AvatarCustomizerModalProps {
  profile: AvatarProfile;
  onSave: (next: AvatarProfile) => void;
  onSwitchAccount?: () => void;
  onClose: () => void;
}

type CustomizerTab = 'lookbook' | 'hair' | 'outfit' | 'gear';

function ColorSwatchGrid({
  items,
  selected,
  onSelect
}: {
  items: ColorOption[];
  selected: string;
  onSelect: (color: string) => void;
}) {
  return (
    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
      {items.map((item) => {
        const active = selected.toLowerCase() === item.color.toLowerCase();
        return (
          <button
            key={item.color}
            type="button"
            onClick={() => onSelect(item.color)}
            className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border px-1.5 py-2 text-[10px] font-semibold transition ${
              active
                ? 'border-[#FF85A9] bg-[#FFF0F5] text-[#3A2D28] shadow-sm'
                : 'border-[#F1E4DC] bg-white/85 text-[#7D6B63] hover:bg-[#FFF8F4]'
            }`}
          >
            <span
              className="h-4 w-4 rounded-full border border-black/10 shadow-sm"
              style={{ backgroundColor: item.color }}
            />
            <span className="max-w-full truncate">{item.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AvatarCustomizerModal({
  profile,
  onSave,
  onSwitchAccount,
  onClose
}: AvatarCustomizerModalProps) {
  const [tab, setTab] = useState<CustomizerTab>('lookbook');
  const [characterType, setCharacterType] = useState<CharacterType>(profile.characterType ?? 'girl');
  const [nickname, setNickname] = useState(profile.nickname);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [color, setColor] = useState(profile.color);
  const [skinColor, setSkinColor] = useState(profile.skinColor ?? '#EED0BE');
  const [hairColor, setHairColor] = useState(profile.hairColor ?? '#5B3D32');
  const [bottomColor, setBottomColor] = useState(profile.bottomColor ?? '#3B526B');
  const [shoeColor, setShoeColor] = useState(profile.shoeColor ?? '#5C4033');
  const [eyeColor, setEyeColor] = useState(profile.eyeColor ?? '#3B82F6');
  const [auraColor, setAuraColor] = useState(profile.auraColor ?? profile.color);
  const [accessory, setAccessory] = useState<AccessoryType>(profile.accessory);
  const [backGear, setBackGear] = useState<BackGearType>(profile.backGear ?? 'none');
  const [outfit, setOutfit] = useState<OutfitType>(profile.outfit ?? 'none');

  const group = getCharacterGroup(characterType);
  const isAnimal = group === 'animal';
  const lookbooks = getLookbooksFor(characterType);
  const accessories = getAccessoriesFor(characterType);
  const groupLabel = group === 'girl' ? '여자' : group === 'boy' ? '남자' : '동물 친구';

  const draftProfile: AvatarProfile = {
    ...profile,
    characterType,
    nickname: nickname.trim() || '멜로우',
    bio: bio.trim(),
    color,
    skinColor,
    hairColor,
    bottomColor,
    shoeColor,
    eyeColor,
    auraColor,
    accessory,
    backGear,
    outfit
  };

  const handleSelectCharacter = (nextType: CharacterType) => {
    const updated = applyCharacterSelection(draftProfile, nextType);
    setCharacterType(nextType);
    setColor(updated.color);
    if (updated.skinColor) setSkinColor(updated.skinColor);
    if (updated.hairColor) setHairColor(updated.hairColor);
    if (updated.bottomColor) setBottomColor(updated.bottomColor);
    if (updated.shoeColor) setShoeColor(updated.shoeColor);
    if (updated.eyeColor) setEyeColor(updated.eyeColor);
    if (updated.auraColor) setAuraColor(updated.auraColor);
    setAccessory(updated.accessory);
    setBackGear(updated.backGear ?? 'none');
    setOutfit(updated.outfit ?? 'none');
  };

  const applyLookbook = (lookId: string) => {
    const found = lookbooks.find((l) => l.id === lookId);
    if (!found) return;
    // Colours a lookbook does not define (fur and eyes of animals) stay as they are
    const next = applyLookbookToProfile(draftProfile, found);
    setColor(next.color);
    setSkinColor(next.skinColor ?? skinColor);
    setHairColor(next.hairColor ?? hairColor);
    setBottomColor(next.bottomColor ?? bottomColor);
    setShoeColor(next.shoeColor ?? shoeColor);
    setEyeColor(next.eyeColor ?? eyeColor);
    setAuraColor(next.auraColor ?? next.color);
    setAccessory(next.accessory);
    setBackGear(next.backGear ?? 'none');
    setOutfit(next.outfit ?? 'none');
  };

  const randomizeLook = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]!;
    const nextTop = pick(TOP_COLORS).color;
    setColor(nextTop);
    // Animals keep their fur, ear and eye colours: only the clothes are shuffled
    if (!isAnimal) {
      setSkinColor(pick(SKIN_TONES).color);
      setHairColor(pick(HAIR_COLORS).color);
      setEyeColor(pick(EYE_COLORS).color);
    }
    setBottomColor(pick(BOTTOM_COLORS).color);
    setShoeColor(pick(SHOE_COLORS).color);
    setAuraColor(pick(AURA_COLORS).color);
    setAccessory(pick(accessories).id);
    setBackGear(pick(BACK_GEARS).id);
    setOutfit(Math.random() < 0.5 ? 'none' : pick(OUTFITS).id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181326]/45 p-3 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        className="app-glass-light max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-[30px] p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF9EBB] to-[#C9B6F2] text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#3A2D28] sm:text-lg">
                마이 아바타 스튜디오
              </h2>
              {profile.loginId && (
                <p className="text-[11px] font-medium text-[#8C776E]">
                  아이디 @{profile.loginId}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onSwitchAccount && (
              <button
                type="button"
                onClick={onSwitchAccount}
                className="flex cursor-pointer items-center gap-1 rounded-full border border-[#F0DFD6] bg-white/85 px-3 py-1.5 text-[11px] font-bold text-[#7D6B63] hover:bg-[#FFF5F0]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>계정 전환</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="cursor-pointer rounded-full bg-[#FFEAF2] p-2 text-[#C94B77] hover:bg-[#FFD6E6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="mt-4 grid gap-4 md:grid-cols-[248px_1fr]">
          {/* Left: Live 3D Stage */}
          <div className="flex flex-col gap-2.5">
            <AvatarStagePreview profile={draftProfile} heightClass="h-60 md:h-72" />

            <button
              type="button"
              onClick={randomizeLook}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#F0DCD2] bg-white/90 py-2.5 text-xs font-bold text-[#3A2D28] transition hover:bg-[#FFF0F5]"
            >
              <Dices className="h-3.5 w-3.5 text-[#FF85A9]" />
              오늘의 랜덤 코디
            </button>
          </div>

          {/* Right: Identity & Tabs */}
          <div className="flex flex-col gap-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-[#7D6B63]">닉네임</label>
                <input
                  type="text"
                  maxLength={16}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-[#EFE2DA] bg-white/90 px-3.5 py-2 text-sm font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                  placeholder="내 닉네임 입력"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#7D6B63]">한 줄 무드</label>
                <input
                  type="text"
                  maxLength={40}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-[#EFE2DA] bg-white/90 px-3.5 py-2 text-sm font-medium text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                  placeholder="예: 오늘 밤 카공 중 ☕"
                />
              </div>
            </div>

            {/* Category Tabs */}
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#F4EAE4] p-1">
              {[
                { id: 'lookbook' as CustomizerTab, label: '✨ 캐릭터·룩북' },
                { id: 'hair' as CustomizerTab, label: '💇 헤어·털·톤' },
                { id: 'outfit' as CustomizerTab, label: '👗 코디' },
                { id: 'gear' as CustomizerTab, label: '🎀 소품' }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`cursor-pointer rounded-xl py-1.5 text-[11px] font-bold transition ${
                    tab === item.id
                      ? 'bg-white text-[#3A2D28] shadow-sm'
                      : 'text-[#7D6B63] hover:text-[#3A2D28]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'lookbook' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#F1E4DC] bg-white/60 p-3">
                  <span className="mb-1.5 block text-[11px] font-bold text-[#3A2D28]">
                    캐릭터 타입 (여자 · 남자 · 동물)
                  </span>
                  <CharacterPicker
                    selected={characterType}
                    onSelect={handleSelectCharacter}
                  />
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-[#7D6B63]">
                    원클릭 감성 룩북 · {groupLabel} 전용
                  </span>
                  <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {lookbooks.map((look) => (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => applyLookbook(look.id)}
                      className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#EFE2DA] bg-white/90 px-3.5 py-2.5 text-left transition hover:border-[#FF85A9] hover:bg-[#FFF5F8]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-lg">{look.emoji}</span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#3A2D28]">{look.name}</div>
                          <div className="truncate text-[10px] font-medium text-[#8C776E]">{look.mood}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 -space-x-1">
                        {[look.color, look.hairColor ?? look.bottomColor, look.auraColor].map((c, idx) => (
                          <span
                            key={idx}
                            className="h-4 w-4 rounded-full border border-white shadow-sm"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </button>
                  ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'hair' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">
                    {isAnimal ? '포인트 컬러 (귀 안쪽 · 배 · 발)' : '피부 톤'}
                  </label>
                  <ColorSwatchGrid items={SKIN_TONES} selected={skinColor} onSelect={setSkinColor} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">
                    {isAnimal ? '털 컬러' : '헤어 컬러'}
                  </label>
                  <ColorSwatchGrid items={HAIR_COLORS} selected={hairColor} onSelect={setHairColor} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">눈동자 컬러</label>
                  <ColorSwatchGrid items={EYE_COLORS} selected={eyeColor} onSelect={setEyeColor} />
                </div>
              </div>
            )}

            {tab === 'outfit' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">컨셉 의상</label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {OUTFITS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setOutfit(item.id)}
                        className={`cursor-pointer truncate rounded-2xl border px-2 py-2 text-[11px] font-bold transition ${
                          outfit === item.id
                            ? 'border-[#FF85A9] bg-[#FFF0F5] text-[#3A2D28]'
                            : 'border-[#F1E4DC] bg-white/85 text-[#7D6B63] hover:bg-[#FFF8F4]'
                        }`}
                      >
                        <span className="mr-1">{item.emoji}</span>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-[#7D6B63]">상의 컬러</label>
                    <input
                      type="color"
                      aria-label="직접 색상 선택"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                  <ColorSwatchGrid items={TOP_COLORS} selected={color} onSelect={setColor} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">하의 컬러</label>
                  <ColorSwatchGrid items={BOTTOM_COLORS} selected={bottomColor} onSelect={setBottomColor} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#7D6B63]">신발</label>
                    <ColorSwatchGrid items={SHOE_COLORS} selected={shoeColor} onSelect={setShoeColor} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#7D6B63]">바닥 아우라</label>
                    <ColorSwatchGrid items={AURA_COLORS} selected={auraColor} onSelect={setAuraColor} />
                  </div>
                </div>
              </div>
            )}

            {tab === 'gear' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">
                    헤어 &amp; 페이스 포인트
                  </label>
                  <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                    {accessories.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setAccessory(acc.id)}
                        className={`relative cursor-pointer rounded-2xl border px-1.5 py-2 text-[10px] font-bold transition ${
                          accessory === acc.id
                            ? 'border-[#FF85A9] bg-[#FFF0F5] text-[#3A2D28]'
                            : 'border-[#F1E4DC] bg-white/85 text-[#7D6B63] hover:bg-[#FFF8F4]'
                        }`}
                      >
                        {acc.tag && (
                          <span className="absolute -top-1.5 right-1 rounded-full bg-[#FF85A9] px-1.5 py-0 text-[8px] text-white">
                            {acc.tag}
                          </span>
                        )}
                        <div className="text-base">{acc.emoji}</div>
                        <div className="mt-0.5 truncate">{acc.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#7D6B63]">백 &amp; 윙 아이템</label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {BACK_GEARS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setBackGear(g.id)}
                        className={`cursor-pointer rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                          backGear === g.id
                            ? 'border-[#FF85A9] bg-[#FFF0F5] text-[#3A2D28]'
                            : 'border-[#F1E4DC] bg-white/85 text-[#7D6B63] hover:bg-[#FFF8F4]'
                        }`}
                      >
                        <span className="mr-1">{g.emoji}</span>
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex justify-end gap-2 border-t border-[#EFE2DA] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-2xl bg-[#F4EAE4] px-4 py-2 text-xs font-bold text-[#7D6B63]"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draftProfile);
              onClose();
            }}
            className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-6 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
          >
            코디 저장하기
          </button>
        </div>
      </div>
    </div>
  );
}
