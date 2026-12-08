import { Suspense, forwardRef, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import { MeshStandardMaterial, type Group, type Mesh } from 'three';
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
}

function HumanoidXbot({
  color,
  isMoving,
  isMovingRef
}: {
  color: string;
  isMoving: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
}) {
  const modelRef = useRef<Group>(null);
  const { scene, animations } = useGLTF('/assets/models/Xbot.glb');

  const clonedScene = useMemo(() => {
    const cloned = clone(scene);
    cloned.traverse((obj) => {
      if ((obj as Mesh).isMesh) {
        const mesh = obj as Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material instanceof MeshStandardMaterial) {
          const mat = mesh.material.clone();
          if (mat.name.includes('Beta_HighLimbs')) {
            mat.color.set(color);
            mat.roughness = 0.35;
            mat.metalness = 0.25;
          } else {
            mat.color.set('#1E293B');
            mat.roughness = 0.4;
            mat.metalness = 0.75;
          }
          mesh.material = mat;
        }
      }
    });
    return cloned;
  }, [scene, color]);

  const { actions } = useAnimations(animations, modelRef);
  const prevMovingRef = useRef<boolean | null>(null);

  useEffect(() => {
    const idleAction = actions.idle;
    if (idleAction) {
      idleAction.reset().fadeIn(0.2).play();
    }
    return () => {
      idleAction?.fadeOut(0.15);
      actions.walk?.fadeOut(0.15);
    };
  }, [actions]);

  useFrame(() => {
    const moving = isMovingRef ? isMovingRef.current : isMoving;
    if (prevMovingRef.current === moving) return;
    prevMovingRef.current = moving;

    const idle = actions.idle;
    const walk = actions.walk;
    if (!idle || !walk) return;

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
      <primitive object={clonedScene} scale={1.0} />
    </group>
  );
}

useGLTF.preload('/assets/models/Xbot.glb');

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
    voiceActive
  },
  forwardedRef
) {
  return (
    <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Soft contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.48, 24]} />
        <meshBasicMaterial color="#090D1A" transparent opacity={0.35} />
      </mesh>

      <Suspense
        fallback={
          <mesh position={[0, 0.9, 0]} castShadow>
            <capsuleGeometry args={[0.25, 0.9, 8, 12]} />
            <meshStandardMaterial color={profile.color} roughness={0.4} />
          </mesh>
        }
      >
        <HumanoidXbot
          color={profile.color}
          isMoving={isMoving}
          isMovingRef={isMovingRef}
        />
      </Suspense>

      {/* Optional Held Drink Badge / Prop */}
      {drink && (
        <mesh position={[0.35, 1.05, 0.28]} castShadow>
          <cylinderGeometry args={[0.06, 0.045, 0.16, 12]} />
          <meshStandardMaterial
            color={drink === 'smoothie' ? '#FB7185' : drink === 'macaron' ? '#34D399' : '#F8FAFC'}
            roughness={0.3}
          />
        </mesh>
      )}

      {/* Optional Head Accessory Crest */}
      {profile.accessory === 'star-pin' && (
        <mesh position={[0.14, 1.84, 0.1]} rotation={[0.2, 0.3, 0.4]}>
          <octahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={1.4} />
        </mesh>
      )}

      {/* Floating Nickname, Speech Bubble, Emoji & Status Pill */}
      <Html position={[0, 2.25, 0]} center>
        <div className="pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap">
          {emojiReaction && (
            <span className="animate-bounce text-2xl drop-shadow-md">{emojiReaction}</span>
          )}
          {speechBubble && (
            <span className="max-w-[180px] truncate rounded-2xl border border-white/40 bg-slate-900/90 px-3 py-1 text-xs font-semibold text-white shadow-lg backdrop-blur-md">
              {speechBubble}
            </span>
          )}
          {profile.statusBadge && (
            <span className="rounded-full border border-sky-400/40 bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200 shadow-sm backdrop-blur-sm">
              {profile.statusBadge}
            </span>
          )}
          <span className="rounded-full border border-white/60 bg-white/95 px-3 py-0.5 text-[11px] font-extrabold text-slate-900 shadow-md">
            {voiceActive ? '🎙️ ' : ''}
            {profile.nickname}
          </span>
        </div>
      </Html>
    </group>
  );
});
