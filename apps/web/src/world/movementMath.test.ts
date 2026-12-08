import { describe, expect, it } from 'vitest';
import {
  cameraRelativeMovement,
  clampJoystickVector,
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
});
