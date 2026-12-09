import type { CharacterType } from '../three/PastelAvatar';
import { CHARACTER_OPTIONS } from '../../world/avatarCatalog';

interface CharacterPickerProps {
  selected: CharacterType;
  onSelect: (characterType: CharacterType) => void;
  compact?: boolean;
}

const GROUPS: { id: 'girl' | 'boy' | 'animal'; label: string }[] = [
  { id: 'girl', label: '여자' },
  { id: 'boy', label: '남자' },
  { id: 'animal', label: '동물 친구들' }
];

export function CharacterPicker({ selected, onSelect, compact = false }: CharacterPickerProps) {
  return (
    <div className="space-y-2">
      {GROUPS.map((group) => {
        const items = CHARACTER_OPTIONS.filter((c) => c.group === group.id);
        return (
          <div key={group.id}>
            <span className="block text-[10px] font-bold text-[#8C776E]">{group.label}</span>
            <div
              className={`mt-1 grid gap-1.5 ${
                compact
                  ? group.id === 'animal'
                    ? 'grid-cols-3'
                    : 'grid-cols-2'
                  : group.id === 'animal'
                    ? 'grid-cols-3 sm:grid-cols-6'
                    : 'grid-cols-3'
              }`}
            >
              {items.map((item) => {
                const active = selected === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.id)}
                    title={item.subtitle}
                    className={`flex cursor-pointer items-center justify-center gap-1 rounded-2xl border px-2 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'border-[#FF85A9] bg-[#FFF0F5] text-[#3A2D28] shadow-sm'
                        : 'border-[#F1E4DC] bg-white/85 text-[#6B574C] hover:bg-[#FFF8F4]'
                    }`}
                  >
                    <span className="text-sm">{item.emoji}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
