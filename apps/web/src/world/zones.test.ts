import { describe, expect, it } from 'vitest';
import { clampWorldPosition, findNearestZone, WORLD_LIMIT, ZONES } from './zones';

describe('world zones', () => {
  it('defines all 5 requested metaverse spaces', () => {
    const ids = ZONES.map((z) => z.id);
    expect(ids).toEqual(['study', 'cinema', 'arcade', 'cafe', 'karaoke']);
  });

  it('clamps avatar coordinates inside world bounds', () => {
    expect(clampWorldPosition(50, -50)).toEqual([WORLD_LIMIT, -WORLD_LIMIT]);
    expect(clampWorldPosition(3, -4)).toEqual([3, -4]);
  });

  it('detects nearest zone when standing at interaction point', () => {
    const study = ZONES.find((z) => z.id === 'study')!;
    const detected = findNearestZone(study.interactionPoint[0], study.interactionPoint[1]);
    expect(detected?.id).toBe('study');
  });

  it('returns null when standing at plaza center far from doors', () => {
    expect(findNearestZone(0, 4)).toBeNull();
  });
});
