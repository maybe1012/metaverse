import type { CharacterType } from '../components/three/PastelAvatar';

export type CharacterGroup = 'girl' | 'boy' | 'animal';

export interface BodySpec {
  group: CharacterGroup;
  /** Overall size multiplier (height). 1 = the base rig of that group. */
  scale: number;
  /** Torso / hip / shoulder width multiplier: < 1 slim, > 1 chubby. */
  bulk: number;
  /** Extra height above the skull that labels must clear (animal ears, lion mane). */
  topExtra: number;
}

/** Height in metres of each base rig at scale 1 (floor to top of the hair / skull). */
const BASE_HEIGHT: Record<'classic' | 'human' | 'animal', number> = {
  classic: 1.73,
  human: 1.64,
  animal: 1.24
};

/**
 * Every character gets its own build so a line-up of friends does not look cloned:
 * boys are a little taller than girls, and each animal has its own size and chubbiness.
 */
export const BODY_SPECS: Record<CharacterType, BodySpec> = {
  girl: { group: 'girl', scale: 1, bulk: 1, topExtra: 0 },
  'girl-dress': { group: 'girl', scale: 0.98, bulk: 0.9, topExtra: 0 },
  'girl-sporty': { group: 'girl', scale: 1.01, bulk: 0.92, topExtra: 0.02 },
  'girl-bob': { group: 'girl', scale: 0.95, bulk: 0.9, topExtra: 0 },
  'boy-hoodie': { group: 'boy', scale: 1.06, bulk: 1.06, topExtra: 0 },
  'boy-cardigan': { group: 'boy', scale: 1.1, bulk: 0.95, topExtra: 0 },
  'boy-cap': { group: 'boy', scale: 1.03, bulk: 1.02, topExtra: 0.02 },
  bunny: { group: 'animal', scale: 0.94, bulk: 0.92, topExtra: 0.3 },
  bear: { group: 'animal', scale: 1.1, bulk: 1.14, topExtra: 0.06 },
  cat: { group: 'animal', scale: 0.92, bulk: 0.9, topExtra: 0.1 },
  puppy: { group: 'animal', scale: 0.88, bulk: 0.97, topExtra: 0 },
  panda: { group: 'animal', scale: 1.05, bulk: 1.18, topExtra: 0.06 },
  lion: { group: 'animal', scale: 1.13, bulk: 1.08, topExtra: 0.1 }
};

export function getBodySpec(characterType: CharacterType | undefined): BodySpec {
  return BODY_SPECS[characterType ?? 'girl'] ?? BODY_SPECS.girl;
}

export function getCharacterGroup(characterType: CharacterType | undefined): CharacterGroup {
  return getBodySpec(characterType).group;
}

export function isAnimalCharacter(characterType: CharacterType | undefined): boolean {
  return getCharacterGroup(characterType) === 'animal';
}

/** The classic girl is the rigged GLB model; every other character is built from soft primitives. */
export function isClassicGirl(characterType: CharacterType | undefined): boolean {
  return (characterType ?? 'girl') === 'girl';
}

/** Standing height in metres from the floor to the top of the head (without ears). */
export function getAvatarHeight(characterType: CharacterType | undefined): number {
  const spec = getBodySpec(characterType);
  if (isClassicGirl(characterType)) return BASE_HEIGHT.classic * spec.scale;
  return (spec.group === 'animal' ? BASE_HEIGHT.animal : BASE_HEIGHT.human) * spec.scale;
}

/** Where the floating name label sits so it clears hats, ears and manes of any build. */
export function getLabelHeight(characterType: CharacterType | undefined, seated: boolean): number {
  const spec = getBodySpec(characterType);
  const standing = getAvatarHeight(characterType) + spec.topExtra * spec.scale + 0.36;
  if (!seated) return standing;
  return standing - (spec.group === 'animal' ? 0.24 : 0.42) * spec.scale;
}

/** Height of a held drink next to the avatar. */
export function getDrinkHeight(characterType: CharacterType | undefined, seated: boolean): number {
  if (seated) return 0.78;
  return getAvatarHeight(characterType) * (isAnimalCharacter(characterType) ? 0.62 : 0.6);
}
