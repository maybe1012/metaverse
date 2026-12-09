import type {
  AccessoryType,
  AvatarProfile,
  BackGearType,
  CharacterType,
  OutfitType
} from '../components/three/PastelAvatar';
import { getCharacterGroup, type CharacterGroup } from './avatarBody';

export interface ColorOption {
  name: string;
  color: string;
}

export interface WearableOption<T extends string> {
  id: T;
  label: string;
  emoji: string;
  tag?: string;
}

export interface CharacterOption {
  id: CharacterType;
  label: string;
  emoji: string;
  group: CharacterGroup;
  subtitle: string;
  defaultColors?: Partial<
    Pick<AvatarProfile, 'color' | 'hairColor' | 'skinColor' | 'bottomColor' | 'shoeColor' | 'eyeColor'>
  >;
}

/**
 * A ready-made outfit. Each lookbook belongs to one group (girl / boy / animal) so the
 * concept suits the body it is worn on. Animal lookbooks leave skin, fur and eye colours
 * alone: a bear stays a bear-coloured bear whatever it wears.
 */
export interface StyleLookbook {
  id: string;
  group: CharacterGroup;
  name: string;
  mood: string;
  emoji: string;
  color: string;
  skinColor?: string;
  hairColor?: string;
  bottomColor: string;
  shoeColor?: string;
  eyeColor?: string;
  auraColor: string;
  accessory: AccessoryType;
  backGear: BackGearType;
  outfit: OutfitType;
}

export const CHARACTER_OPTIONS: CharacterOption[] = [
  {
    id: 'girl',
    label: '파스텔 걸',
    emoji: '👧',
    group: 'girl',
    subtitle: '클래식 3D 휴머노이드',
    defaultColors: { color: '#FF9EBB', hairColor: '#5B3D32', skinColor: '#EED0BE' }
  },
  {
    id: 'girl-dress',
    label: '원피스 걸',
    emoji: '👗',
    group: 'girl',
    subtitle: '긴 생머리 & 플레어 원피스',
    defaultColors: { color: '#FF9EBB', hairColor: '#5B3D32', skinColor: '#F7DFD2', bottomColor: '#FFF7F0', shoeColor: '#9F1239' }
  },
  {
    id: 'girl-sporty',
    label: '스포티 걸',
    emoji: '🎽',
    group: 'girl',
    subtitle: '포니테일 & 트랙 재킷',
    defaultColors: { color: '#9BE3C8', hairColor: '#3B2822', skinColor: '#E3BFA9', bottomColor: '#334155', shoeColor: '#F8FAFC' }
  },
  {
    id: 'girl-bob',
    label: '단발 걸',
    emoji: '🎒',
    group: 'girl',
    subtitle: '단발머리 & 플리츠 스커트',
    defaultColors: { color: '#C9B6F2', hairColor: '#1E293B', skinColor: '#EED0BE', bottomColor: '#3B526B', shoeColor: '#5C4033' }
  },
  {
    id: 'boy-hoodie',
    label: '후드 보이',
    emoji: '🧥',
    group: 'boy',
    subtitle: '포근한 후드티 스타일',
    defaultColors: { color: '#93C5FD', hairColor: '#1E293B', skinColor: '#EED0BE', bottomColor: '#334155' }
  },
  {
    id: 'boy-cardigan',
    label: '가디건 보이',
    emoji: '🧶',
    group: 'boy',
    subtitle: '부드러운 캠퍼스 니트',
    defaultColors: { color: '#9BE3C8', hairColor: '#5B3D32', skinColor: '#EED0BE', bottomColor: '#E7E5E4' }
  },
  {
    id: 'boy-cap',
    label: '볼캡 보이',
    emoji: '🧢',
    group: 'boy',
    subtitle: '캐주얼 스트릿 무드',
    defaultColors: { color: '#FFB396', hairColor: '#3B2822', skinColor: '#EED0BE', bottomColor: '#1E293B' }
  },
  {
    id: 'bunny',
    label: '토끼',
    emoji: '🐰',
    group: 'animal',
    subtitle: '폭신한 롱이어 & 솜꼬리',
    defaultColors: { color: '#FF9EBB', hairColor: '#FFF7F0', skinColor: '#FBCFE8', bottomColor: '#FCE7F3' }
  },
  {
    id: 'bear',
    label: '곰돌이',
    emoji: '🐻',
    group: 'animal',
    subtitle: '포근한 허니 베어',
    defaultColors: { color: '#9BE3C8', hairColor: '#B47B48', skinColor: '#FDE68A', bottomColor: '#6D4C3D' }
  },
  {
    id: 'cat',
    label: '고양이',
    emoji: '🐱',
    group: 'animal',
    subtitle: '살랑살랑 냥이',
    defaultColors: { color: '#C9B6F2', hairColor: '#E2E8F0', skinColor: '#FBCFE8', bottomColor: '#334155' }
  },
  {
    id: 'puppy',
    label: '강아지',
    emoji: '🐶',
    group: 'animal',
    subtitle: '발랄한 댕댕이',
    defaultColors: { color: '#93C5FD', hairColor: '#E5B87B', skinColor: '#FFF7F0', bottomColor: '#3B526B' }
  },
  {
    id: 'panda',
    label: '팬더',
    emoji: '🐼',
    group: 'animal',
    subtitle: '대나무 숲 귀요미',
    defaultColors: { color: '#9BE3C8', hairColor: '#FFFDF9', skinColor: '#FBCFE8', bottomColor: '#1E293B' }
  },
  {
    id: 'lion',
    label: '사자',
    emoji: '🦁',
    group: 'animal',
    subtitle: '복슬복슬 아기 사자',
    defaultColors: { color: '#FFB396', hairColor: '#F5B041', skinColor: '#FDE68A', bottomColor: '#6D4C3D' }
  }
];

export const HINT_QUESTIONS = [
  '가장 좋아하는 카페 메뉴는?',
  '어릴 적 별명은 무엇인가요?',
  '가장 기억에 남는 여행지는?',
  '가장 아끼는 보물이나 소울 아이템은?',
  '기분 전환할 때 꼭 듣는 노래는?'
] as const;

export const SKIN_TONES: ColorOption[] = [
  { name: '포슬린', color: '#F7DFD2' },
  { name: '피치웜', color: '#EED0BE' },
  { name: '내추럴', color: '#E3BFA9' },
  { name: '허니탠', color: '#D1A384' }
];

export const TOP_COLORS: ColorOption[] = [
  { name: '딸기우유', color: '#FF9EBB' },
  { name: '민트마카롱', color: '#9BE3C8' },
  { name: '라벤더', color: '#C9B6F2' },
  { name: '스카이블루', color: '#93C5FD' },
  { name: '피치소다', color: '#FFB396' },
  { name: '크림아이보리', color: '#F5EFE6' },
  { name: '버터옐로우', color: '#FDE68A' },
  { name: '미드나잇', color: '#334155' }
];

export const HAIR_COLORS: ColorOption[] = [
  { name: '체스넛', color: '#5B3D32' },
  { name: '애쉬블론드', color: '#E5C07B' },
  { name: '미드나잇', color: '#1E293B' },
  { name: '로즈핑크', color: '#F472B6' },
  { name: '라벤더실버', color: '#C4B5FD' },
  { name: '카라멜', color: '#B45309' },
  { name: '에스프레소', color: '#3B2822' },
  { name: '민트애쉬', color: '#6EE7B7' }
];

export const EYE_COLORS: ColorOption[] = [
  { name: '오션블루', color: '#3B82F6' },
  { name: '딥헤이즐', color: '#78350F' },
  { name: '에메랄드', color: '#10B981' },
  { name: '바이올렛', color: '#8B5CF6' },
  { name: '앰버골드', color: '#F59E0B' },
  { name: '차콜', color: '#334155' }
];

export const BOTTOM_COLORS: ColorOption[] = [
  { name: '워싱데님', color: '#3B526B' },
  { name: '다크차콜', color: '#1E293B' },
  { name: '크림치노', color: '#E7E5E4' },
  { name: '모카브라운', color: '#6D4C3D' },
  { name: '파스텔민트', color: '#6EE7B7' },
  { name: '로즈핑크', color: '#F9A8D4' }
];

export const SHOE_COLORS: ColorOption[] = [
  { name: '모카레더', color: '#5C4033' },
  { name: '화이트', color: '#F8FAFC' },
  { name: '블랙', color: '#1E293B' },
  { name: '체리버건디', color: '#9F1239' },
  { name: '스카이블루', color: '#38BDF8' }
];

export const AURA_COLORS: ColorOption[] = [
  { name: '블러시 핑크', color: '#FF9EBB' },
  { name: '문라이트 스카이', color: '#7DD3FC' },
  { name: '라벤더 미스트', color: '#C4B5FD' },
  { name: '민트 글로우', color: '#6EE7B7' },
  { name: '선셋 피치', color: '#FDBA74' },
  { name: '샴페인 골드', color: '#FDE68A' }
];

export const ACCESSORIES: WearableOption<AccessoryType>[] = [
  { id: 'none', label: '없음', emoji: '✨' },
  { id: 'ribbon', label: '리본 핀', emoji: '🎀', tag: '인기' },
  { id: 'flower-clip', label: '플라워 핀', emoji: '🌸', tag: 'NEW' },
  { id: 'pearl-band', label: '진주 밴드', emoji: '🤍', tag: 'NEW' },
  { id: 'bunny-ears', label: '버니 이어', emoji: '🐰', tag: 'NEW' },
  { id: 'cat-ears', label: '고양이 귀', emoji: '🐱' },
  { id: 'star-pin', label: '별빛 핀', emoji: '⭐' },
  { id: 'headphones', label: '헤드폰', emoji: '🎧' },
  { id: 'beret', label: '베레모', emoji: '🎨' },
  { id: 'glasses', label: '동글 안경', emoji: '👓' },
  { id: 'chef-hat', label: '셰프 모자', emoji: '👩‍🍳', tag: 'NEW' },
  { id: 'army-cap', label: '밀리터리 캡', emoji: '🪖', tag: 'NEW' },
  { id: 'explorer-hat', label: '탐험가 모자', emoji: '🤠', tag: 'NEW' }
];

/** Ear head bands are hidden for animals: they already have ears of their own. */
const ANIMAL_HIDDEN_ACCESSORIES: AccessoryType[] = ['bunny-ears', 'cat-ears'];

export function getAccessoriesFor(characterType: CharacterType | undefined): WearableOption<AccessoryType>[] {
  if (getCharacterGroup(characterType) !== 'animal') return ACCESSORIES;
  return ACCESSORIES.filter((acc) => !ANIMAL_HIDDEN_ACCESSORIES.includes(acc.id));
}

export const OUTFITS: WearableOption<OutfitType>[] = [
  { id: 'none', label: '기본 옷', emoji: '👕' },
  { id: 'chef', label: '셰프 앞치마', emoji: '🍳' },
  { id: 'painter', label: '화가 앞치마', emoji: '🎨' },
  { id: 'military', label: '밀리터리 조끼', emoji: '🪖' },
  { id: 'sailor', label: '세일러 카라', emoji: '⚓' },
  { id: 'overalls', label: '멜빵 오버롤', emoji: '👖' }
];

export const BACK_GEARS: WearableOption<BackGearType>[] = [
  { id: 'none', label: '없음', emoji: '✖️' },
  { id: 'backpack', label: '미니 백팩', emoji: '🎒' },
  { id: 'wings', label: '천사 날개', emoji: '🪽' }
];

export const STYLE_LOOKBOOKS: StyleLookbook[] = [
  // ── 여자 ──
  {
    id: 'balletcore', group: 'girl', name: '발레코어 리본', mood: '로맨틱 & 소프트', emoji: '🩰',
    color: '#FF9EBB', skinColor: '#F7DFD2', hairColor: '#5B3D32', bottomColor: '#E7E5E4', shoeColor: '#F8FAFC',
    eyeColor: '#78350F', auraColor: '#FF9EBB', accessory: 'pearl-band', backGear: 'wings', outfit: 'none'
  },
  {
    id: 'campus', group: 'girl', name: '캠퍼스 데일리', mood: '러블리 & 캐주얼', emoji: '🎒',
    color: '#FFB396', skinColor: '#EED0BE', hairColor: '#5B3D32', bottomColor: '#3B526B', shoeColor: '#F8FAFC',
    eyeColor: '#78350F', auraColor: '#FDBA74', accessory: 'ribbon', backGear: 'backpack', outfit: 'none'
  },
  {
    id: 'citygirl', group: 'girl', name: '시티 힙스터', mood: '시크 & 모던', emoji: '🎧',
    color: '#93C5FD', skinColor: '#EED0BE', hairColor: '#1E293B', bottomColor: '#1E293B', shoeColor: '#F8FAFC',
    eyeColor: '#3B82F6', auraColor: '#7DD3FC', accessory: 'headphones', backGear: 'none', outfit: 'none'
  },
  {
    id: 'atelier', group: 'girl', name: '파리 아틀리에 화가', mood: '코지 & 빈티지', emoji: '🎨',
    color: '#F5EFE6', skinColor: '#E3BFA9', hairColor: '#B45309', bottomColor: '#6D4C3D', shoeColor: '#5C4033',
    eyeColor: '#10B981', auraColor: '#FDE68A', accessory: 'beret', backGear: 'none', outfit: 'painter'
  },
  {
    id: 'patissiere', group: 'girl', name: '딸기 파티시에', mood: '달콤 & 포근', emoji: '🍰',
    color: '#FF9EBB', skinColor: '#F7DFD2', hairColor: '#5B3D32', bottomColor: '#F9A8D4', shoeColor: '#F8FAFC',
    eyeColor: '#78350F', auraColor: '#FDE68A', accessory: 'chef-hat', backGear: 'none', outfit: 'chef'
  },
  {
    id: 'ranger-girl', group: 'girl', name: '숲속 레인저', mood: '밀리터리 & 씩씩', emoji: '🪖',
    color: '#F5EFE6', skinColor: '#EED0BE', hairColor: '#3B2822', bottomColor: '#6D4C3D', shoeColor: '#5C4033',
    eyeColor: '#10B981', auraColor: '#6EE7B7', accessory: 'army-cap', backGear: 'backpack', outfit: 'military'
  },
  {
    id: 'marine-girl', group: 'girl', name: '마린 세일러', mood: '청량 & 산뜻', emoji: '⚓',
    color: '#93C5FD', skinColor: '#F7DFD2', hairColor: '#E5C07B', bottomColor: '#E7E5E4', shoeColor: '#F8FAFC',
    eyeColor: '#3B82F6', auraColor: '#7DD3FC', accessory: 'ribbon', backGear: 'none', outfit: 'sailor'
  },
  {
    id: 'starlight', group: 'girl', name: '스타라이트 요정', mood: '몽환 & 페어리', emoji: '🧚',
    color: '#C9B6F2', skinColor: '#F7DFD2', hairColor: '#C4B5FD', bottomColor: '#E7E5E4', shoeColor: '#F8FAFC',
    eyeColor: '#8B5CF6', auraColor: '#C4B5FD', accessory: 'flower-clip', backGear: 'wings', outfit: 'none'
  },

  // ── 남자 ──
  {
    id: 'boy-chef', group: 'boy', name: '동네 꼬마 셰프', mood: '따끈 & 든든', emoji: '🍳',
    color: '#FFB396', skinColor: '#EED0BE', hairColor: '#3B2822', bottomColor: '#334155', shoeColor: '#F8FAFC',
    eyeColor: '#78350F', auraColor: '#FDBA74', accessory: 'chef-hat', backGear: 'none', outfit: 'chef'
  },
  {
    id: 'boy-painter', group: 'boy', name: '골목 화가', mood: '자유 & 감성', emoji: '🎨',
    color: '#F5EFE6', skinColor: '#EED0BE', hairColor: '#5B3D32', bottomColor: '#3B526B', shoeColor: '#5C4033',
    eyeColor: '#334155', auraColor: '#C4B5FD', accessory: 'beret', backGear: 'none', outfit: 'painter'
  },
  {
    id: 'boy-ranger', group: 'boy', name: '밀리터리 레인저', mood: '씩씩 & 듬직', emoji: '🪖',
    color: '#F5EFE6', skinColor: '#E3BFA9', hairColor: '#1E293B', bottomColor: '#6D4C3D', shoeColor: '#1E293B',
    eyeColor: '#334155', auraColor: '#6EE7B7', accessory: 'army-cap', backGear: 'backpack', outfit: 'military'
  },
  {
    id: 'boy-explorer', group: 'boy', name: '숲속 탐험가', mood: '호기심 & 모험', emoji: '🧭',
    color: '#FDE68A', skinColor: '#E3BFA9', hairColor: '#B45309', bottomColor: '#6D4C3D', shoeColor: '#5C4033',
    eyeColor: '#10B981', auraColor: '#FDE68A', accessory: 'explorer-hat', backGear: 'backpack', outfit: 'overalls'
  },
  {
    id: 'boy-marine', group: 'boy', name: '마린 세일러', mood: '청량 & 산뜻', emoji: '⚓',
    color: '#93C5FD', skinColor: '#EED0BE', hairColor: '#1E293B', bottomColor: '#E7E5E4', shoeColor: '#F8FAFC',
    eyeColor: '#3B82F6', auraColor: '#7DD3FC', accessory: 'none', backGear: 'none', outfit: 'sailor'
  },
  {
    id: 'boy-campus', group: 'boy', name: '도서관 모범생', mood: '차분 & 단정', emoji: '📚',
    color: '#9BE3C8', skinColor: '#EED0BE', hairColor: '#5B3D32', bottomColor: '#E7E5E4', shoeColor: '#5C4033',
    eyeColor: '#78350F', auraColor: '#6EE7B7', accessory: 'glasses', backGear: 'backpack', outfit: 'none'
  },
  {
    id: 'boy-street', group: 'boy', name: '스트릿 비트', mood: '힙 & 쿨', emoji: '🎧',
    color: '#C9B6F2', skinColor: '#EED0BE', hairColor: '#1E293B', bottomColor: '#1E293B', shoeColor: '#F8FAFC',
    eyeColor: '#8B5CF6', auraColor: '#C4B5FD', accessory: 'headphones', backGear: 'none', outfit: 'none'
  },

  // ── 동물 친구들 (털·눈 색은 그대로 두고 옷과 소품만 바꿉니다) ──
  {
    id: 'animal-baker', group: 'animal', name: '숲속 베이커', mood: '고소 & 포근', emoji: '🥐',
    color: '#FFB396', bottomColor: '#F5EFE6', auraColor: '#FDBA74',
    accessory: 'chef-hat', backGear: 'none', outfit: 'chef'
  },
  {
    id: 'animal-painter', group: 'animal', name: '꼬마 화가', mood: '알록달록', emoji: '🎨',
    color: '#C9B6F2', bottomColor: '#E7E5E4', auraColor: '#C4B5FD',
    accessory: 'beret', backGear: 'none', outfit: 'painter'
  },
  {
    id: 'animal-ranger', group: 'animal', name: '꼬마 대원', mood: '밀리터리 & 용감', emoji: '🪖',
    color: '#F5EFE6', bottomColor: '#6D4C3D', auraColor: '#6EE7B7',
    accessory: 'army-cap', backGear: 'backpack', outfit: 'military'
  },
  {
    id: 'animal-explorer', group: 'animal', name: '탐험대장', mood: '모험 & 호기심', emoji: '🧭',
    color: '#FDE68A', bottomColor: '#6D4C3D', auraColor: '#FDE68A',
    accessory: 'explorer-hat', backGear: 'backpack', outfit: 'none'
  },
  {
    id: 'animal-sailor', group: 'animal', name: '꼬마 선원', mood: '청량 & 씩씩', emoji: '⚓',
    color: '#93C5FD', bottomColor: '#E7E5E4', auraColor: '#7DD3FC',
    accessory: 'none', backGear: 'none', outfit: 'sailor'
  },
  {
    id: 'animal-farmer', group: 'animal', name: '멜빵 농부', mood: '느긋 & 햇살', emoji: '🌻',
    color: '#FDE68A', bottomColor: '#3B526B', auraColor: '#FDE68A',
    accessory: 'flower-clip', backGear: 'none', outfit: 'overalls'
  },
  {
    id: 'animal-fairy', group: 'animal', name: '달빛 요정', mood: '몽환 & 반짝', emoji: '🧚',
    color: '#C9B6F2', bottomColor: '#E7E5E4', auraColor: '#C4B5FD',
    accessory: 'star-pin', backGear: 'wings', outfit: 'none'
  }
];

/** Lookbooks that suit the given character: girls, boys and animals each get their own set. */
export function getLookbooksFor(characterType: CharacterType | undefined): StyleLookbook[] {
  const group = getCharacterGroup(characterType);
  return STYLE_LOOKBOOKS.filter((look) => look.group === group);
}

export function applyLookbookToProfile(base: AvatarProfile, look: StyleLookbook): AvatarProfile {
  return {
    ...base,
    color: look.color,
    ...(look.skinColor ? { skinColor: look.skinColor } : {}),
    ...(look.hairColor ? { hairColor: look.hairColor } : {}),
    bottomColor: look.bottomColor,
    ...(look.shoeColor ? { shoeColor: look.shoeColor } : {}),
    ...(look.eyeColor ? { eyeColor: look.eyeColor } : {}),
    auraColor: look.auraColor,
    accessory: look.accessory,
    backGear: look.backGear,
    outfit: look.outfit
  };
}

export function applyCharacterSelection(
  base: AvatarProfile,
  characterType: CharacterType
): AvatarProfile {
  const opt = CHARACTER_OPTIONS.find((c) => c.id === characterType);
  if (!opt) return { ...base, characterType };
  // Moving between girl / boy / animal takes off the previous concept look, so a ballet
  // lookbook does not follow you onto a bear. Within a group the gear is kept.
  const groupChanged = getCharacterGroup(base.characterType) !== opt.group;
  const accessory =
    !groupChanged && getAccessoriesFor(characterType).some((acc) => acc.id === base.accessory)
      ? base.accessory
      : 'none';
  return {
    ...base,
    characterType,
    accessory,
    ...(groupChanged ? { backGear: 'none' as const, outfit: 'none' as const } : {}),
    ...(opt.defaultColors?.color ? { color: opt.defaultColors.color } : {}),
    ...(opt.defaultColors?.hairColor ? { hairColor: opt.defaultColors.hairColor } : {}),
    ...(opt.defaultColors?.skinColor ? { skinColor: opt.defaultColors.skinColor } : {}),
    ...(opt.defaultColors?.bottomColor ? { bottomColor: opt.defaultColors.bottomColor } : {}),
    ...(opt.defaultColors?.shoeColor ? { shoeColor: opt.defaultColors.shoeColor } : {}),
    ...(opt.defaultColors?.eyeColor ? { eyeColor: opt.defaultColors.eyeColor } : {}),
    ...(opt.defaultColors?.color ? { auraColor: opt.defaultColors.color } : {})
  };
}
