import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import {
  cameraRelativeMovement,
  clampIndoorPosition,
  lerpAngle,
  type IndoorBounds
} from '../../world/movementMath';

export interface IndoorTarget {
  x: number;
  z: number;
  seatRotY?: number;
  seatElevationY?: number;
  seq: number;
}

interface IndoorPlayerRigProps {
  profile: AvatarProfile;
  initialPos: [number, number];
  initialRotY: number;
  initialSeated?: boolean;
  initialElevationY?: number;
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

  const posRef = useRef<[number, number]>([...initialPos]);
  const rotRef = useRef(initialRotY);
  const elevationRef = useRef(initialElevationY);
  const isMovingRef = useRef(false);
  const pendingTargetRef = useRef<IndoorTarget | null>(null);
  const [seated, setSeated] = useState(initialSeated);
  const seatedRef = useRef(initialSeated);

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
        position={[initialPos[0], initialElevationY, initialPos[1]]}
        rotationY={initialRotY}
        isMovingRef={isMovingRef}
        poseMode={seated ? 'study-seated' : 'stand'}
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
