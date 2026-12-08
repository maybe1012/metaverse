import { Suspense, forwardRef, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import { Color, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type AccessoryType = 'ribbon' | 'cat-ears' | 'star-pin';

export interface AvatarProfile {
  nickname: string;
  color: string;
  accessory: AccessoryType;
  statusBadge?: string;
}

interface PastelAvatarProps {
  profile: AvatarProfile;
  position?: [number, number, number];
  rotationY?: number;
  isMoving?: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
  speechBubble?: string;
  emojiReaction?: string;
  drink?: string;
  voiceActive?: boolean;
  hideLabels?: boolean;
}

const HVGIRL_MODEL_PATH = '/assets/models/HVGirl.glb';
// Native skinned height of HVGirl.glb is ~23.41 units (minY ~= -0.027); scale to ~1.73m and seat soles at y = 0.
const HVGIRL_SCALE = 0.074;
const HVGIRL_GROUND_OFFSET_Y = 0.002;

function HumanoidGirlAvatar({
  shirtColor,
  isMoving,
  isMovingRef
}: {
  shirtColor: string;
  isMoving: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
}) {
  const modelRef = useRef<Group>(null);
  const { scene, animations } = useGLTF(HVGIRL_MODEL_PATH);

  const clonedScene = useMemo(() => {
    const cloned = clone(scene) as Group;
    cloned.traverse((obj) => {
      if (!(obj as Mesh).isMesh) return;
      const mesh = obj as Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Clone materials per avatar instance so T-shirt tinting never leaks between players.
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    });
    return cloned;
  }, [scene]);

  useEffect(() => {
    const tint = new Color(shirtColor);
    clonedScene.traverse((obj) => {
      if (!(obj as Mesh).isMesh) return;
      const mesh = obj as Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && mat.name === 'T-shirt' && 'color' in mat) {
          (mat as MeshStandardMaterial).color.copy(tint);
        }
      }
    });
  }, [clonedScene, shirtColor]);

  const { actions } = useAnimations(animations, modelRef);
  const prevMovingRef = useRef<boolean>(false);

  useEffect(() => {
    prevMovingRef.current = false;
    const idleAction = actions.Idle;
    if (idleAction) {
      idleAction.reset().fadeIn(0.2).play();
    }
    return () => {
      idleAction?.fadeOut(0.15);
      actions.Walking?.fadeOut(0.15);
    };
  }, [actions]);

  useFrame(() => {
    const moving = isMovingRef ? isMovingRef.current : isMoving;
    if (prevMovingRef.current === moving) return;

    const idle = actions.Idle;
    const walk = actions.Walking;
    if (!idle || !walk) return;
    prevMovingRef.current = moving;

    if (moving) {
      idle.fadeOut(0.18);
      walk.reset().fadeIn(0.18).play();
    } else {
      walk.fadeOut(0.18);
      idle.reset().fadeIn(0.18).play();
    }
  });

  return (
    <group ref={modelRef}>
      <primitive
        object={clonedScene}
        scale={HVGIRL_SCALE}
        position={[0, HVGIRL_GROUND_OFFSET_Y, 0]}
      />
    </group>
  );
}

useGLTF.preload(HVGIRL_MODEL_PATH);

export const PastelAvatar = forwardRef<Group, PastelAvatarProps>(function PastelAvatar(
  {
    profile,
    position = [0, 0, 0],
    rotationY = 0,
    isMoving = false,
    isMovingRef,
    speechBubble,
    emojiReaction,
    drink,
    voiceActive,
    hideLabels = false
  },
  forwardedRef
) {
  return (
    <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Personal Color Aura Ring under feet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
        <ringGeometry args={[0.36, 0.43, 32]} />
        <meshStandardMaterial
          color={profile.color}
          emissive={profile.color}
          emissiveIntensity={1.15}
          transparent
          opacity={0.75}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
        <circleGeometry args={[0.36, 24]} />
        <meshBasicMaterial color="#090D1A" transparent opacity={0.3} />
      </mesh>

      <Suspense
        fallback={
          <mesh position={[0, 0.9, 0]} castShadow>
            <capsuleGeometry args={[0.22, 0.9, 8, 12]} />
            <meshStandardMaterial color={profile.color} roughness={0.4} />
          </mesh>
        }
      >
        <HumanoidGirlAvatar
          shirtColor={profile.color}
          isMoving={isMoving}
          isMovingRef={isMovingRef}
        />
      </Suspense>

      {/* Optional Held Drink Prop */}
      {drink && (
        <mesh position={[0.32, 1.02, 0.25]} castShadow>
          <cylinderGeometry args={[0.055, 0.042, 0.15, 12]} />
          <meshStandardMaterial
            color={drink === 'smoothie' ? '#FB7185' : drink === 'macaron' ? '#34D399' : '#F8FAFC'}
            roughness={0.3}
          />
        </mesh>
      )}

      {/* Compact Single-Pill Label (stays behind HUD & modals via zIndexRange) */}
      {!hideLabels && (
        <Html position={[0, 2.08, 0]} center zIndexRange={[5, 0]}>
          <div className="pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap">
            {emojiReaction && (
              <span className="animate-bounce text-xl drop-shadow-md">{emojiReaction}</span>
            )}
            {speechBubble && (
              <span className="max-w-[160px] truncate rounded-xl border border-white/25 bg-slate-900/85 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg backdrop-blur-md">
                {speechBubble}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-md backdrop-blur-md">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: profile.color }}
              />
              {voiceActive ? '🎙️ ' : ''}
              {profile.nickname}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
});
