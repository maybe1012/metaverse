import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Dices, Sparkles, X } from 'lucide-react';
import {
  PastelAvatar,
  type AccessoryType,
  type AvatarProfile,
  type BackGearType
} from '../three/PastelAvatar';

interface AvatarCustomizerModalProps {
  profile: AvatarProfile;
  onSave: (next: AvatarProfile) => void;
  onClose: () => void;
}

type CustomizerTab = 'hair' | 'outfit' | 'gear';

const TOP_COLORS = [
  { name: '딸기우유', color: '#FF9EBB' },
  { name: '민트마카롱', color: '#9BE3C8' },
  { name: '라벤더', color: '#C9B6F2' },
  { name: '스카이블루', color: '#93C5FD' },
  { name: '피치소다', color: '#FFB396' },
  { name: '크림아이보리', color: '#F5EFE6' },
  { name: '미드나잇', color: '#334155' },
  { name: '버터옐로우', color: '#FDE68A' }
];

const HAIR_COLORS = [
  { name: '체스넛', color: '#5B3D32' },
  { name: '애쉬블론드', color: '#E5C07B' },
  { name: '미드나잇', color: '#1E293B' },
  { name: '로즈핑크', color: '#F472B6' },
  { name: '라벤더실버', color: '#C4B5FD' },
  { name: '카라멜', color: '#B45309' },
  { name: '다크에스프레소', color: '#3B2822' },
  { name: '민트애쉬', color: '#6EE7B7' }
];

const EYE_COLORS = [
  { name: '오션블루', color: '#3B82F6' },
  { name: '딥헤이즐', color: '#78350F' },
  { name: '에메랄드', color: '#10B981' },
  { name: '바이올렛', color: '#8B5CF6' },
  { name: '앰버골드', color: '#F59E0B' },
  { name: '차콜', color: '#334155' }
];

const BOTTOM_COLORS = [
  { name: '워싱데님', color: '#3B526B' },
  { name: '다크차콜', color: '#1E293B' },
  { name: '크림치노', color: '#E7E5E4' },
  { name: '모카브라운', color: '#6D4C3D' },
  { name: '파스텔민트', color: '#6EE7B7' },
  { name: '로즈핑크', color: '#F9A8D4' }
];

const SHOE_COLORS = [
  { name: '모카레더', color: '#5C4033' },
  { name: '화이트', color: '#F8FAFC' },
  { name: '블랙', color: '#1E293B' },
  { name: '체리버건디', color: '#9F1239' },
  { name: '스카이블루', color: '#38BDF8' }
];

const ACCESSORIES: { id: AccessoryType; label: string; emoji: string }[] = [
  { id: 'none', label: '없음', emoji: '✨' },
  { id: 'ribbon', label: '리본 핀', emoji: '🎀' },
  { id: 'cat-ears', label: '고양이 귀', emoji: '🐱' },
  { id: 'star-pin', label: '별빛 핀', emoji: '⭐' },
  { id: 'headphones', label: '헤드폰', emoji: '🎧' },
  { id: 'beret', label: '베레모', emoji: '🎨' },
  { id: 'glasses', label: '동글 안경', emoji: '👓' }
];

const BACK_GEARS: { id: BackGearType; label: string; emoji: string }[] = [
  { id: 'none', label: '없음', emoji: '✖️' },
  { id: 'backpack', label: '미니 백팩', emoji: '🎒' },
  { id: 'wings', label: '천사 날개', emoji: '🪽' }
];

interface StylePreset {
  name: string;
  color: string;
  hairColor: string;
  bottomColor: string;
  shoeColor: string;
  eyeColor: string;
  accessory: AccessoryType;
  backGear: BackGearType;
}

const STYLE_PRESETS: StylePreset[] = [
  {
    name: '✨ 캠퍼스 룩',
    color: '#FF9EBB',
    hairColor: '#5B3D32',
    bottomColor: '#3B526B',
    shoeColor: '#F8FAFC',
    eyeColor: '#78350F',
    accessory: 'ribbon',
    backGear: 'backpack'
  },
  {
    name: '🎧 시티 힙스터',
    color: '#93C5FD',
    hairColor: '#1E293B',
    bottomColor: '#1E293B',
    shoeColor: '#F8FAFC',
    eyeColor: '#3B82F6',
    accessory: 'headphones',
    backGear: 'none'
  },
  {
    name: '🎨 파리 아틀리에',
    color: '#F5EFE6',
    hairColor: '#B45309',
    bottomColor: '#6D4C3D',
    shoeColor: '#5C4033',
    eyeColor: '#10B981',
    accessory: 'beret',
    backGear: 'none'
  },
  {
    name: '🪽 스타라이트 요정',
    color: '#C9B6F2',
    hairColor: '#E5C07B',
    bottomColor: '#E7E5E4',
    shoeColor: '#F8FAFC',
    eyeColor: '#8B5CF6',
    accessory: 'star-pin',
    backGear: 'wings'
  }
];

function ColorSwatchGrid({
  items,
  selected,
  onSelect
}: {
  items: { name: string; color: string }[];
  selected: string;
  onSelect: (color: string) => void;
}) {
  return (
    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
      {items.map((item) => (
        <button
          key={item.color}
          type="button"
          onClick={() => onSelect(item.color)}
          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-1.5 py-1.5 text-[10px] font-bold transition ${
            selected.toLowerCase() === item.color.toLowerCase()
              ? 'border-[#FF85A9] bg-[#FFEAF2] text-[#4A3B32] shadow-sm'
              : 'border-[#F3E4DC] bg-white text-[#6B574C] hover:bg-[#FFF7F0]'
          }`}
        >
          <span
            className="h-4 w-4 rounded-full border border-black/10 shadow-sm"
            style={{ backgroundColor: item.color }}
          />
          <span className="max-w-full truncate">{item.name}</span>
        </button>
      ))}
    </div>
  );
}

export function AvatarCustomizerModal({ profile, onSave, onClose }: AvatarCustomizerModalProps) {
  const [tab, setTab] = useState<CustomizerTab>('hair');
  const [nickname, setNickname] = useState(profile.nickname);
  const [color, setColor] = useState(profile.color);
  const [hairColor, setHairColor] = useState(profile.hairColor ?? '#5B3D32');
  const [bottomColor, setBottomColor] = useState(profile.bottomColor ?? '#3B526B');
  const [shoeColor, setShoeColor] = useState(profile.shoeColor ?? '#5C4033');
  const [eyeColor, setEyeColor] = useState(profile.eyeColor ?? '#3B82F6');
  const [accessory, setAccessory] = useState<AccessoryType>(profile.accessory);
  const [backGear, setBackGear] = useState<BackGearType>(profile.backGear ?? 'none');

  const draftProfile: AvatarProfile = {
    ...profile,
    nickname: nickname.trim() || '멜로우',
    color,
    hairColor,
    bottomColor,
    shoeColor,
    eyeColor,
    accessory,
    backGear
  };

  const applyPreset = (p: StylePreset) => {
    setColor(p.color);
    setHairColor(p.hairColor);
    setBottomColor(p.bottomColor);
    setShoeColor(p.shoeColor);
    setEyeColor(p.eyeColor);
    setAccessory(p.accessory);
    setBackGear(p.backGear);
  };

  const randomizeLook = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]!;
    setColor(pick(TOP_COLORS).color);
    setHairColor(pick(HAIR_COLORS).color);
    setBottomColor(pick(BOTTOM_COLORS).color);
    setShoeColor(pick(SHOE_COLORS).color);
    setEyeColor(pick(EYE_COLORS).color);
    setAccessory(pick(ACCESSORIES).id);
    setBackGear(pick(BACK_GEARS).id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 border-white bg-[#FFFDF9] p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#FF85A9]" />
            <h2 className="text-base font-extrabold text-[#4A3B32] sm:text-lg">
              나만의 3D 아바타 드레스룸
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full bg-[#FFEAF2] p-1.5 text-[#C95A82] hover:bg-[#FFD6E6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Split Layout: Live 3D Stage + Customization Tabs */}
        <div className="mt-4 grid gap-4 md:grid-cols-[240px_1fr]">
          {/* Left: Live 360 Rotating 3D Dressing Preview */}
          <div className="flex flex-col gap-2">
            <div className="relative h-60 w-full overflow-hidden rounded-2xl border border-[#F3E4DC] bg-gradient-to-b from-[#E0F2FE] via-[#FFF7F0] to-[#FDE2E8] shadow-inner md:h-72">
              <Canvas
                camera={{ position: [0, 0.14, 2.55], fov: 40 }}
                dpr={[1, 1.5]}
                gl={{ antialias: true, preserveDrawingBuffer: true }}
              >
                <hemisphereLight args={['#FFFDF9', '#FDE2E8', 1.55]} />
                <directionalLight position={[1.2, 2.4, 3.2]} intensity={1.15} color="#FFF8F0" />
                <pointLight position={[-1.8, 1.2, 2.2]} intensity={0.65} color="#FFE4E6" />
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.82, 0]}>
                  <circleGeometry args={[0.72, 32]} />
                  <meshStandardMaterial color="#FFFDF9" roughness={0.55} />
                </mesh>
                <Suspense fallback={null}>
                  <PastelAvatar
                    profile={draftProfile}
                    position={[0, -0.8, 0]}
                    hideAuraRing
                    hideLabels
                  />
                </Suspense>
                <OrbitControls
                  enableZoom={false}
                  enablePan={false}
                  autoRotate
                  autoRotateSpeed={1.6}
                  minPolarAngle={Math.PI * 0.36}
                  maxPolarAngle={Math.PI * 0.48}
                  target={[0, 0.04, 0]}
                />
              </Canvas>
              <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                드래그해 360° 돌려보기
              </span>
            </div>

            <button
              type="button"
              onClick={randomizeLook}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#F0DCD2] bg-[#FFF7F0] py-2 text-xs font-bold text-[#4A3B32] transition hover:bg-[#FFEAF2]"
            >
              <Dices className="h-3.5 w-3.5 text-[#FF85A9]" />
              랜덤 코디 뽑기
            </button>

            <div className="grid grid-cols-2 gap-1">
              {STYLE_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="cursor-pointer truncate rounded-xl border border-[#F3E4DC] bg-white px-2 py-1.5 text-[10px] font-bold text-[#6B574C] hover:border-[#FF9EBB] hover:bg-[#FFEAF2]"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Nickname + Categorized Tabs */}
          <div className="flex flex-col gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#7B6559]">닉네임</label>
              <input
                type="text"
                maxLength={14}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-[#F0DCD2] bg-[#FFF7F0] px-3.5 py-2 text-sm font-semibold text-[#4A3B32] outline-none focus:border-[#FF9EBB]"
                placeholder="내 닉네임 입력"
              />
            </div>

            {/* Category Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F5EAE3] p-1">
              {[
                { id: 'hair' as CustomizerTab, label: '💇 헤어 · 눈' },
                { id: 'outfit' as CustomizerTab, label: '👕 상하의 · 신발' },
                { id: 'gear' as CustomizerTab, label: '🎀 악세사리' }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`cursor-pointer rounded-xl py-1.5 text-[11px] font-bold transition ${
                    tab === item.id
                      ? 'bg-white text-[#4A3B32] shadow-sm'
                      : 'text-[#7B6559] hover:text-[#4A3B32]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'hair' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#7B6559]">헤어 컬러</label>
                  <ColorSwatchGrid items={HAIR_COLORS} selected={hairColor} onSelect={setHairColor} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7B6559]">눈동자 컬러</label>
                  <ColorSwatchGrid items={EYE_COLORS} selected={eyeColor} onSelect={setEyeColor} />
                </div>
              </div>
            )}

            {tab === 'outfit' && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-[#7B6559]">상의 티셔츠 컬러</label>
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
                  <label className="block text-[11px] font-bold text-[#7B6559]">하의 쇼츠 컬러</label>
                  <ColorSwatchGrid items={BOTTOM_COLORS} selected={bottomColor} onSelect={setBottomColor} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7B6559]">신발 컬러</label>
                  <ColorSwatchGrid items={SHOE_COLORS} selected={shoeColor} onSelect={setShoeColor} />
                </div>
              </div>
            )}

            {tab === 'gear' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#7B6559]">머리 · 얼굴 착용 아이템</label>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {ACCESSORIES.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setAccessory(acc.id)}
                        className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                          accessory === acc.id
                            ? 'border-[#FF85A9] bg-[#FFEAF2] text-[#4A3B32]'
                            : 'border-[#F3E4DC] bg-white text-[#6B574C] hover:bg-[#FFF7F0]'
                        }`}
                      >
                        <div className="text-base">{acc.emoji}</div>
                        <div className="mt-0.5 truncate">{acc.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#7B6559]">등 장식 (백팩 · 날개)</label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {BACK_GEARS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setBackGear(g.id)}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          backGear === g.id
                            ? 'border-[#FF85A9] bg-[#FFEAF2] text-[#4A3B32]'
                            : 'border-[#F3E4DC] bg-white text-[#6B574C] hover:bg-[#FFF7F0]'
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
        <div className="mt-5 flex justify-end gap-2 border-t border-[#F3E4DC] pt-3">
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
              onSave(draftProfile);
              onClose();
            }}
            className="cursor-pointer rounded-2xl bg-[#FF9EBB] px-6 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#FF85A9]"
          >
            코디 적용하기
          </button>
        </div>
      </div>
    </div>
  );
}
