import { describe, expect, it } from 'vitest';
import {
  clampWorldPosition,
  findNearestZone,
  resolveWorldMovement,
  WORLD_LIMIT,
  ZONES
} from './zones';
import { findNearestSeatInGroup, PLAZA_SEATS } from './plazaSeats';

describe('world zones', () => {
  it('defines all 5 requested metaverse spaces', () => {
    const ids = ZONES.map((z) => z.id);
    expect(ids).toEqual(['study', 'cinema', 'arcade', 'cafe', 'karaoke']);
  });

  it('clamps avatar coordinates inside world bounds', () => {
    expect(clampWorldPosition(50, -50)).toEqual([WORLD_LIMIT, -WORLD_LIMIT]);
    expect(clampWorldPosition(3, -4)).toEqual([3, -4]);
  });

  it('prevents walking into the central fountain, plaza benches, or buildings', () => {
    const [fx, fz] = resolveWorldMovement(0.5, 0.5);
    expect(Math.hypot(fx, fz)).toBeGreaterThanOrEqual(1.64);

    const [bxBench, bzBench] = resolveWorldMovement(-3.2, 1.9);
    expect(Math.hypot(bxBench - -3.2, bzBench - 1.9)).toBeGreaterThanOrEqual(0.77);

    const study = ZONES.find((z) => z.id === 'study')!;
    const [bx, bz] = resolveWorldMovement(study.position[0], study.position[2]);
    expect(
      Math.abs(bx - study.position[0]) >= 2.34 || Math.abs(bz - study.position[2]) >= 2.04
    ).toBe(true);

    // Interaction points stay reachable without being pushed away
    expect(
      resolveWorldMovement(study.interactionPoint[0], study.interactionPoint[1])
    ).toEqual(study.interactionPoint);
  });

  it('detects nearest zone when standing at interaction point', () => {
    const study = ZONES.find((z) => z.id === 'study')!;
    const detected = findNearestZone(study.interactionPoint[0], study.interactionPoint[1]);
    expect(detected?.id).toBe('study');
  });

  it('returns null when standing at plaza center far from doors', () => {
    expect(findNearestZone(0, 4)).toBeNull();
  });

  it('defines plaza bench, sofa, and armchair seats with nearest seat lookup', () => {
    expect(PLAZA_SEATS.length).toBeGreaterThanOrEqual(8);
    const nearest = findNearestSeatInGroup('bench-left', -2.7, 2.1);
    expect(nearest?.id).toBe('bench-left-2');
    expect(nearest?.seatHeight).toBeGreaterThan(0.4);
  });
});
