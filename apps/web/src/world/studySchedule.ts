import { lerpAngle } from './movementMath';

export type CoStudierActivity =
  | 'studying'
  | 'sipping'
  | 'walking-out'
  | 'break'
  | 'walking-back';

export interface CoStudierWaypointConfig {
  seatPos: [number, number];
  seatRotY?: number;
  aislePos: [number, number];
  doorPos: [number, number];
  breakPos: [number, number];
  phaseOffset: number;
  cycleDuration?: number;
  breakLabel?: string;
}

export interface CoStudierPoseSample {
  x: number;
  z: number;
  rotationY: number;
  isMoving: boolean;
  poseMode: 'stand' | 'study-seated';
  studyPhase: 'auto' | 'sipping';
  activity: CoStudierActivity;
  statusText?: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function samplePath(
  pts: [number, number][],
  progress: number
): { x: number; z: number; yaw: number } {
  const clamped = Math.max(0, Math.min(0.9999, progress));
  const segCount = pts.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const [ax, az] = pts[idx]!;
  const [bx, bz] = pts[idx + 1]!;
  const x = lerp(ax, bx, localT);
  const z = lerp(az, bz, localT);
  const dx = bx - ax;
  const dz = bz - az;
  const yaw = Math.hypot(dx, dz) > 0.001 ? Math.atan2(dx, dz) : Math.PI;
  return { x, z, yaw };
}

/**
 * Evaluates a living study-cafe co-studier's position, orientation, and activity state
 * at any simulation timestamp: seated studying -> sipping tea -> walking outside/coffee -> returning.
 */
export function evaluateCoStudierSchedule(
  elapsedSeconds: number,
  config: CoStudierWaypointConfig
): CoStudierPoseSample {
  const duration = config.cycleDuration ?? 44;
  const seatYaw = config.seatRotY ?? Math.PI;
  const phase = (((elapsedSeconds + config.phaseOffset) % duration) + duration) % duration;

  // Phase windows (relative to 44s canonical loop)
  const s = phase / duration;

  if (s < 0.5) {
    return {
      x: config.seatPos[0],
      z: config.seatPos[1],
      rotationY: seatYaw,
      isMoving: false,
      poseMode: 'study-seated',
      studyPhase: 'auto',
      activity: 'studying'
    };
  }

  if (s < 0.61) {
    return {
      x: config.seatPos[0],
      z: config.seatPos[1],
      rotationY: seatYaw,
      isMoving: false,
      poseMode: 'study-seated',
      studyPhase: 'sipping',
      activity: 'sipping',
      statusText: '🍵 차 한 모금'
    };
  }

  if (s < 0.76) {
    const t = (s - 0.61) / 0.15;
    const sample = samplePath(
      [config.seatPos, config.aislePos, config.doorPos, config.breakPos],
      t
    );
    return {
      x: sample.x,
      z: sample.z,
      rotationY: sample.yaw,
      isMoving: true,
      poseMode: 'stand',
      studyPhase: 'auto',
      activity: 'walking-out',
      statusText: config.breakLabel ?? '🚶 잠깐 휴식'
    };
  }

  if (s < 0.87) {
    const faceOutYaw = Math.atan2(
      config.breakPos[0] - config.doorPos[0],
      config.breakPos[1] - config.doorPos[1]
    );
    return {
      x: config.breakPos[0],
      z: config.breakPos[1],
      rotationY: faceOutYaw,
      isMoving: false,
      poseMode: 'stand',
      studyPhase: 'auto',
      activity: 'break',
      statusText: config.breakLabel ?? '🌿 바람 쐬는 중'
    };
  }

  // Walking back into seat and turning around smoothly to face table/bar (seatYaw)
  const backT = (s - 0.87) / 0.13;
  const sample = samplePath(
    [config.breakPos, config.doorPos, config.aislePos, config.seatPos],
    backT
  );
  const rotationY =
    backT > 0.88
      ? lerpAngle(sample.yaw, seatYaw, (backT - 0.88) / 0.12)
      : sample.yaw;

  return {
    x: sample.x,
    z: sample.z,
    rotationY,
    isMoving: backT < 0.94,
    poseMode: backT >= 0.94 ? 'study-seated' : 'stand',
    studyPhase: 'auto',
    activity: 'walking-back',
    statusText: '📖 자리 복귀 중'
  };
}
