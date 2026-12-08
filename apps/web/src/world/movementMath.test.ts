import { describe, expect, it } from 'vitest';
import {
  cameraRelativeMovement,
  clampIndoorPosition,
  clampJoystickVector,
  computeProximityVolume,
  lerpAngle
} from './movementMath';

describe('movementMath', () => {
  it('interpolates angles along the shortest arc across -PI/+PI', () => {
    const next = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    expect(Math.abs(Math.abs(next) - Math.PI)).toBeLessThan(0.05);
  });

  it('clamps joystick vectors inside unit radius and respects deadzone', () => {
    expect(clampJoystickVector(2, 2, 48)).toEqual({ x: 0, y: 0 });
    const maxed = clampJoystickVector(100, 0, 40);
    expect(maxed.x).toBeCloseTo(1);
    expect(maxed.y).toBeCloseTo(0);
  });

  it('aligns movement direction with camera azimuth angle', () => {
    // At azimuth 0, pushing forward (inputY = -1) moves toward -Z
    const forward = cameraRelativeMovement(0, -1, 0);
    expect(forward.wx).toBeCloseTo(0);
    expect(forward.wz).toBeCloseTo(-1);

    // Rotated 90 deg right (PI/2): pushing forward moves toward -X
    const rotated = cameraRelativeMovement(0, -1, Math.PI / 2);
    expect(rotated.wx).toBeCloseTo(-1);
    expect(rotated.wz).toBeCloseTo(0);
  });

  it('attenuates proximity voice volume by distance between avatars', () => {
    expect(computeProximityVolume(0, 0, 1, 1, 2.5, 11)).toBe(1);
    expect(computeProximityVolume(0, 0, 15, 0, 2.5, 11)).toBe(0);
    const mid = computeProximityVolume(0, 0, 6.75, 0, 2.5, 11);
    expect(mid).toBeCloseTo(0.5, 1);
  });

  it('clamps indoor coordinates within room bounds', () => {
    const bounds = { minX: -5.2, maxX: 5.2, minZ: -4.2, maxZ: 4.2 };
    expect(clampIndoorPosition(-10, 8, bounds)).toEqual([-5.2, 4.2]);
    expect(clampIndoorPosition(2.5, -1.5, bounds)).toEqual([2.5, -1.5]);
  });
});
