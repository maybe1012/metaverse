export function lerpAngle(current: number, target: number, alpha: number): number {
  const twoPi = Math.PI * 2;
  let diff = ((target - current + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  if (diff < -Math.PI) diff += twoPi;
  return current + diff * Math.min(1, Math.max(0, alpha));
}

/**
 * Normalizes a 2D joystick drag offset into [-1, 1] unit circle with deadzone.
 */
export function clampJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.08
): { x: number; y: number } {
  if (maxRadius <= 0) return { x: 0, y: 0 };
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { x: 0, y: 0 };
  const norm = Math.min(1, dist / maxRadius);
  if (norm < deadzone) return { x: 0, y: 0 };
  const scale = norm / dist;
  return { x: dx * scale, y: dy * scale };
}

/**
 * Converts screen-space input (x: right, y: down/back) into world XZ movement
 * aligned with the OrbitControls camera azimuth angle.
 */
export function cameraRelativeMovement(
  inputX: number,
  inputY: number,
  azimuthAngle: number
): { wx: number; wz: number } {
  const len = Math.hypot(inputX, inputY);
  if (len === 0) return { wx: 0, wz: 0 };
  const nx = inputX / len;
  const ny = inputY / len;
  const mag = Math.min(1, len);

  const sin = Math.sin(azimuthAngle);
  const cos = Math.cos(azimuthAngle);

  // Camera forward on XZ is (-sin, -cos); camera right on XZ is (cos, -sin)
  const wx = (nx * cos + ny * sin) * mag;
  const wz = (-nx * sin + ny * cos) * mag;
  return { wx, wz };
}
