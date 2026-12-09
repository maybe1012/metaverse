import { describe, expect, it } from 'vitest';
import {
  applyCharacterSelection,
  applyLookbookToProfile,
  CHARACTER_OPTIONS,
  getAccessoriesFor,
  getLookbooksFor,
  OUTFITS,
  STYLE_LOOKBOOKS
} from './avatarCatalog';
import { BODY_SPECS, getAvatarHeight, getLabelHeight } from './avatarBody';
import { encodeAppearance, parseAppearance } from '../lib/api';
import type { AvatarProfile } from '../components/three/PastelAvatar';

describe('avatarCatalog & character types', () => {
  it('includes girl, 3 boy styles, and 6 animals including panda and lion', () => {
    const ids = CHARACTER_OPTIONS.map((c) => c.id);
    expect(ids).toContain('girl');
    expect(ids).toEqual(
      expect.arrayContaining([
        'boy-hoodie',
        'boy-cardigan',
        'boy-cap',
        'bunny',
        'bear',
        'cat',
        'puppy',
        'panda',
        'lion'
      ])
    );
  });

  it('applies character defaults and round-trips characterType in appearanceJson', () => {
    const base: AvatarProfile = {
      characterType: 'girl',
      nickname: '시연',
      color: '#FF9EBB',
      accessory: 'ribbon'
    };

    const pandaProfile = applyCharacterSelection(base, 'panda');
    expect(pandaProfile.characterType).toBe('panda');
    expect(pandaProfile.hairColor).toBe('#FFFDF9');

    const encoded = encodeAppearance(pandaProfile);
    expect(encoded.length).toBeLessThan(512);
    const parsed = parseAppearance(encoded);
    expect(parsed.characterType).toBe('panda');
  });
});

describe('character variety, body builds and per-group lookbooks', () => {
  it('offers several girl styles besides the classic girl', () => {
    const girls = CHARACTER_OPTIONS.filter((c) => c.group === 'girl').map((c) => c.id);
    expect(girls).toEqual(['girl', 'girl-dress', 'girl-sporty', 'girl-bob']);
  });

  it('gives every character a body spec, with animals shorter than people', () => {
    for (const option of CHARACTER_OPTIONS) {
      expect(BODY_SPECS[option.id].group).toBe(option.group);
    }
    const heights = CHARACTER_OPTIONS.map((c) => getAvatarHeight(c.id));
    expect(new Set(heights.map((h) => h.toFixed(3))).size).toBeGreaterThan(8);
    const tallestAnimal = Math.max(
      ...CHARACTER_OPTIONS.filter((c) => c.group === 'animal').map((c) => getAvatarHeight(c.id))
    );
    const shortestHuman = Math.min(
      ...CHARACTER_OPTIONS.filter((c) => c.group !== 'animal').map((c) => getAvatarHeight(c.id))
    );
    expect(tallestAnimal).toBeLessThan(shortestHuman);
    // Labels float above the head (and ears) and drop when seated
    expect(getLabelHeight('bunny', false)).toBeGreaterThan(getAvatarHeight('bunny') + 0.3);
    expect(getLabelHeight('boy-cardigan', true)).toBeLessThan(getLabelHeight('boy-cardigan', false));
  });

  it('keeps lookbooks separate per group and includes chef, painter and military concepts', () => {
    const ids = STYLE_LOOKBOOKS.map((look) => look.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const type of ['girl-dress', 'boy-cap', 'panda'] as const) {
      const looks = getLookbooksFor(type);
      expect(looks.length).toBeGreaterThanOrEqual(5);
      expect(looks.every((look) => look.group === BODY_SPECS[type].group)).toBe(true);
      const outfits = looks.map((look) => look.outfit);
      expect(outfits).toEqual(expect.arrayContaining(['chef', 'painter', 'military']));
    }
    const outfitIds = OUTFITS.map((o) => o.id);
    for (const look of STYLE_LOOKBOOKS) expect(outfitIds).toContain(look.outfit);
  });

  it('never repaints the fur, ear or eye colours of an animal', () => {
    const bear = applyCharacterSelection(
      { characterType: 'girl', nickname: '곰', color: '#FF9EBB', accessory: 'ribbon' },
      'bear'
    );
    for (const look of getLookbooksFor('bear')) {
      const styled = applyLookbookToProfile(bear, look);
      expect(styled.hairColor).toBe(bear.hairColor);
      expect(styled.skinColor).toBe(bear.skinColor);
      expect(styled.eyeColor).toBe(bear.eyeColor);
      expect(styled.outfit).toBe(look.outfit);
    }
  });

  it('hides ear head bands for animals and takes off the old look when the group changes', () => {
    const animalAccessories = getAccessoriesFor('cat').map((a) => a.id);
    expect(animalAccessories).not.toContain('bunny-ears');
    expect(animalAccessories).not.toContain('cat-ears');
    expect(getAccessoriesFor('girl-bob').map((a) => a.id)).toContain('bunny-ears');

    const girl: AvatarProfile = {
      characterType: 'girl-dress',
      nickname: '시연',
      color: '#FF9EBB',
      accessory: 'bunny-ears',
      backGear: 'wings',
      outfit: 'chef'
    };
    const sameGroup = applyCharacterSelection(girl, 'girl-bob');
    expect(sameGroup.accessory).toBe('bunny-ears');
    expect(sameGroup.outfit).toBe('chef');

    const bunny = applyCharacterSelection(girl, 'bunny');
    expect(bunny.accessory).toBe('none');
    expect(bunny.backGear).toBe('none');
    expect(bunny.outfit).toBe('none');
  });

  it('round-trips the outfit and stays under the server appearance limit', () => {
    const profile: AvatarProfile = {
      characterType: 'girl-sporty',
      nickname: '시연',
      color: '#FF9EBB',
      skinColor: '#EED0BE',
      hairColor: '#5B3D32',
      bottomColor: '#3B526B',
      shoeColor: '#5C4033',
      eyeColor: '#3B82F6',
      auraColor: '#FF9EBB',
      accessory: 'explorer-hat',
      backGear: 'backpack',
      outfit: 'military',
      bio: '가'.repeat(40)
    };
    const encoded = encodeAppearance(profile);
    expect(encoded.length).toBeLessThan(512);
    expect(parseAppearance(encoded).outfit).toBe('military');
    // An appearance saved before outfits existed means plain clothes
    expect(parseAppearance(encodeAppearance({ ...profile, outfit: 'none' })).outfit).toBe('none');
  });
});
