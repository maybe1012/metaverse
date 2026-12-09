import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import {
  cameraRelativeMovement,
  clampIndoorPosition,
  lerpAngle,
  type IndoorBounds
} from '../../world/movementMath';

/**
 * How an indoor player tells the other players where it is. Provided once around every
 * interior so each room does not have to pass the callbacks down by hand.
 */
export interface IndoorSync {
  onMoveSync: (x: number, z: number, rotationY: number, y?: number) => void;
  onPoseSync?: (poseMode: 'stand' | 'study-seated' | 'lounge-seated', seatHeight?: number) => void;
  /** True when another player already occupies this spot of the room. */
  isSpotTaken?: (x: number, z: number) => boolean;
}

/** Steps tried, in order, when the default entry seat is already taken by someone else. */
const ENTRY_SIDE_STEPS: [number, number][] = [
  [-1.1, 0.8],
  [1.0, 0.9],
  [0, 1.5],
  [1.8, 1.2],
  [-1.8, 1.2],
  [0, 2.4]
];

export const IndoorSyncContext = createContext<IndoorSync | null>(null);

const SYNC_INTERVAL_MS = 70;

export interface IndoorTarget {
  x: number;
  z: number;
  seatRotY?: number;
  seatElevationY?: number;
  seatHeight?: number;
  seq: number;
}

interface IndoorPlayerRigProps {
  profile: AvatarProfile;
  initialPos: [number, number];
  initialRotY: number;
  initialSeated?: boolean;
  initialElevationY?: number;
  seatPoseMode?: 'study-seated' | 'lounge-seated';
  bounds: IndoorBounds;
  walkTarget: IndoorTarget | null;
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  keysPressed: React.MutableRefObject<Set<string>>;
  isModalOpen: boolean;
  speechBubble?: string;
  emojiReaction?: string;
  drink?: string;
  voiceActive?: boolean;
  hideAuraRing?: boolean;
}

/**
 * Shared indoor player controller giving every 3D space WASD/joystick/tap walking
 * plus click-to-sit / auto-stand interaction on chairs and sofas.
 */
export function IndoorPlayerRig({
  profile,
  initialPos,
  initialRotY,
  initialSeated = false,
  initialElevationY = 0,
  seatPoseMode = 'study-seated',
  bounds,
  walkTarget,
  joystickRef,
  keysPressed,
  isModalOpen,
  speechBubble,
  emojiReaction,
  drink,
  voiceActive,
  hideAuraRing = false
}: IndoorPlayerRigProps) {
  const { controls } = useThree();
  const avatarRef = useRef<Group>(null);
  const rippleRef = useRef<Mesh>(null);
  const sync = useContext(IndoorSyncContext);

  // Everyone enters a room at the same default seat. If a friend is already there, come in
  // standing next to it instead of sitting inside them.
  const [entry] = useState(() => {
    const taken = sync?.isSpotTaken;
    if (!taken || !taken(initialPos[0], initialPos[1])) {
      return { pos: initialPos, seated: initialSeated, elevation: initialElevationY };
    }
    for (const [dx, dz] of ENTRY_SIDE_STEPS) {
      const [x, z] = clampIndoorPosition(initialPos[0] + dx, initialPos[1] + dz, bounds);
      if (!taken(x, z)) return { pos: [x, z] as [number, number], seated: false, elevation: 0 };
    }
    return { pos: initialPos, seated: false, elevation: 0 };
  });

  const posRef = useRef<[number, number]>([...entry.pos]);
  const rotRef = useRef(initialRotY);
  const elevationRef = useRef(entry.elevation);
  const isMovingRef = useRef(false);
  const pendingTargetRef = useRef<IndoorTarget | null>(null);
  const [seated, setSeated] = useState(entry.seated);
  const seatedRef = useRef(entry.seated);

  const syncRef = useRef(sync);
  syncRef.current = sync;
  // Start "dirty" so the spawn position inside the room is announced right away
  const syncDirtyRef = useRef(true);
  const lastSyncAtRef = useRef(0);
  const lastSyncedRef = useRef({ x: NaN, z: NaN, rot: NaN, y: NaN });
  const seatHeight = walkTarget?.seatHeight ?? 0.45;

  useEffect(() => {
    syncRef.current?.onPoseSync?.(seated ? seatPoseMode : 'stand', seatHeight);
  }, [seated, seatPoseMode, seatHeight]);

  useEffect(() => {
    if (!walkTarget) return;
    pendingTargetRef.current = walkTarget;
    if (seatedRef.current) {
      seatedRef.current = false;
      setSeated(false);
    }
    elevationRef.current = 0;
  }, [walkTarget]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    let inX = joystickRef.current.x;
    let inY = joystickRef.current.y;

    if (!isModalOpen) {
      const keys = keysPressed.current;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inY += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
    }

    const orbitControls = controls as unknown as { getAzimuthalAngle?: () => number } | null;
    const azimuth = orbitControls?.getAzimuthalAngle ? orbitControls.getAzimuthalAngle() : 0;
    const speed = 5.0;
    let moving = false;
    const [px, pz] = posRef.current;

    if (Math.hypot(inX, inY) > 0.05) {
      pendingTargetRef.current = null;
      if (seatedRef.current) {
        seatedRef.current = false;
        setSeated(false);
      }
      elevationRef.current = 0;
      const { wx, wz } = cameraRelativeMovement(inX, inY, azimuth);
      const [nx, nz] = clampIndoorPosition(px + wx * speed * dt, pz + wz * speed * dt, bounds);
      posRef.current = [nx, nz];
      rotRef.current = lerpAngle(rotRef.current, Math.atan2(wx, wz), 0.24);
      moving = true;
    } else if (pendingTargetRef.current) {
      const target = pendingTargetRef.current;
      const dx = target.x - px;
      const dz = target.z - pz;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.16) {
        posRef.current = [target.x, target.z];
        if (target.seatRotY !== undefined) {
          rotRef.current = target.seatRotY;
          elevationRef.current = target.seatElevationY ?? 0;
          seatedRef.current = true;
          setSeated(true);
        }
        pendingTargetRef.current = null;
      } else {
        const step = Math.min(dist, speed * dt);
        const ux = dx / dist;
        const uz = dz / dist;
        const [nx, nz] = clampIndoorPosition(px + ux * step, pz + uz * step, bounds);
        posRef.current = [nx, nz];
        rotRef.current = lerpAngle(rotRef.current, Math.atan2(ux, uz), 0.24);
        moving = true;
      }
    }

    isMovingRef.current = moving;

    if (avatarRef.current) {
      avatarRef.current.position.set(posRef.current[0], elevationRef.current, posRef.current[1]);
      avatarRef.current.rotation.y = rotRef.current;
    }

    // Share position with the other players: throttled, and once more after stopping so the
    // final spot (a seat, for example) always arrives
    const last = lastSyncedRef.current;
    if (
      last.x !== posRef.current[0] ||
      last.z !== posRef.current[1] ||
      last.y !== elevationRef.current ||
      Math.abs(last.rot - rotRef.current) > 0.01
    ) {
      syncDirtyRef.current = true;
    }
    const nowMs = performance.now();
    if (syncDirtyRef.current && syncRef.current && nowMs - lastSyncAtRef.current >= SYNC_INTERVAL_MS) {
      lastSyncAtRef.current = nowMs;
      syncDirtyRef.current = false;
      lastSyncedRef.current = {
        x: posRef.current[0],
        z: posRef.current[1],
        rot: rotRef.current,
        y: elevationRef.current
      };
      syncRef.current.onMoveSync(posRef.current[0], posRef.current[1], rotRef.current, elevationRef.current);
    }

    if (rippleRef.current) {
      if (pendingTargetRef.current) {
        rippleRef.current.visible = true;
        rippleRef.current.position.set(
          pendingTargetRef.current.x,
          0.03,
          pendingTargetRef.current.z
        );
        const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 6) * 0.2;
        rippleRef.current.scale.set(pulse, pulse, 1);
      } else {
        rippleRef.current.visible = false;
      }
    }
  });

  return (
    <>
      <mesh ref={rippleRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, 0.44, 24]} />
        <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.6} />
      </mesh>

      <PastelAvatar
        ref={avatarRef}
        profile={profile}
        position={[entry.pos[0], entry.elevation, entry.pos[1]]}
        rotationY={initialRotY}
        isMovingRef={isMovingRef}
        poseMode={seated ? seatPoseMode : 'stand'}
        seatHeight={seatHeight}
        studyPhase="auto"
        speechBubble={speechBubble}
        emojiReaction={emojiReaction}
        drink={drink}
        voiceActive={voiceActive}
        hideAuraRing={hideAuraRing}
        hideLabels={isModalOpen}
      />
    </>
  );
}
