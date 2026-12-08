import { Suspense, forwardRef, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import {
  AnimationClip,
  Matrix4,
  Quaternion,
  Vector3,
  type Group,
  type Mesh,
  type SkinnedMesh
} from 'three';
import { clone, retargetClip, type RetargetClipOptions } from 'three/examples/jsm/utils/SkeletonUtils.js';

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

interface ExtendedRetargetOptions extends RetargetClipOptions {
  preserveBonePositions?: boolean;
  localOffsets?: Record<string, Matrix4>;
}

function findFirstSkinnedMesh(root: Group): SkinnedMesh | null {
  let found: SkinnedMesh | null = null;
  root.traverse((obj) => {
    if (!found && (obj as SkinnedMesh).isSkinnedMesh) {
      found = obj as SkinnedMesh;
    }
  });
  return found;
}

function buildRetargetedClips(
  targetRoot: Group,
  sourceRoot: Group,
  sourceAnimations: AnimationClip[]
): AnimationClip[] {
  const targetClone = clone(targetRoot) as Group;
  const sourceClone = clone(sourceRoot) as Group;
  targetClone.updateMatrixWorld(true);
  sourceClone.updateMatrixWorld(true);

  const targetSkinned = findFirstSkinnedMesh(targetClone);
  const sourceSkinned = findFirstSkinnedMesh(sourceClone);
  if (!targetSkinned || !sourceSkinned) return [];

  targetSkinned.skeleton.pose();
  sourceSkinned.skeleton.pose();
  targetClone.updateMatrixWorld(true);
  sourceClone.updateMatrixWorld(true);

  // Align each bone's local rest axes in world space so Mixamo rigs with differing bind orientations match 1:1
  const localOffsets: Record<string, Matrix4> = {};
  const qTarget = new Quaternion();
  const qSource = new Quaternion();
  for (const tBone of targetSkinned.skeleton.bones) {
    const sBone = sourceSkinned.skeleton.bones.find((b) => b.name === tBone.name);
    if (!sBone) continue;
    tBone.getWorldQuaternion(qTarget);
    sBone.getWorldQuaternion(qSource);
    const offsetQ = qSource.clone().invert().multiply(qTarget);
    localOffsets[tBone.name] = new Matrix4().makeRotationFromQuaternion(offsetQ);
  }

  const options: ExtendedRetargetOptions = {
    hip: 'mixamorigHips',
    preserveBoneMatrix: false,
    preserveBonePositions: true,
    useTargetMatrix: true,
    hipInfluence: new Vector3(0, 0, 0),
    hipPosition: new Vector3(),
    localOffsets,
    getBoneName: (bone) => bone.name
  };

  const clips: AnimationClip[] = [];
  for (const clip of sourceAnimations) {
    if (clip.name !== 'idle' && clip.name !== 'walk') continue;
    const retargeted = retargetClip(targetSkinned, sourceSkinned, clip, options);
    retargeted.name = clip.name;
    retargeted.tracks = retargeted.tracks
      .filter((t) => !t.name.endsWith('.position'))
      .map((t) => {
        t.name = t.name.replace(/^\.bones\[([^\]]+)\]/, '$1');
        return t;
      });
    clips.push(retargeted);
  }
  return clips;
}

function HumanoidMichelle({
  isMoving,
  isMovingRef
}: {
  isMoving: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
}) {
  const modelRef = useRef<Group>(null);
  const { scene } = useGLTF('/assets/models/Michelle.glb');
  const { scene: xbotScene, animations: xbotAnimations } = useGLTF('/assets/models/Xbot.glb');

  const clonedScene = useMemo(() => {
    const cloned = clone(scene) as Group;
    cloned.traverse((obj) => {
      if ((obj as Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return cloned;
  }, [scene]);

  const retargetedClips = useMemo(
    () => buildRetargetedClips(scene as Group, xbotScene as Group, xbotAnimations),
    [scene, xbotScene, xbotAnimations]
  );

  const { actions } = useAnimations(retargetedClips, modelRef);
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
      <primitive object={clonedScene} scale={1.08} />
    </group>
  );
}

useGLTF.preload('/assets/models/Michelle.glb');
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
        <HumanoidMichelle isMoving={isMoving} isMovingRef={isMovingRef} />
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
