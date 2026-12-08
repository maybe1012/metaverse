import { Suspense, forwardRef, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import {
  Color,
  Euler,
  Quaternion,
  Vector3,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D
} from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type AccessoryType = 'ribbon' | 'cat-ears' | 'star-pin';
export type AvatarPoseMode = 'stand' | 'study-seated';
export type StudyMicroPhase = 'auto' | 'reading' | 'writing' | 'daydream' | 'sipping';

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
  hairColor?: string;
  poseMode?: AvatarPoseMode;
  studyPhase?: StudyMicroPhase;
  phaseOffset?: number;
  hideAuraRing?: boolean;
}

const HVGIRL_MODEL_PATH = '/assets/models/HVGirl.glb';
// Native skinned height of HVGirl.glb is ~23.41 units (minY ~= -0.027); scale to ~1.73m and seat soles at y = 0.
const HVGIRL_SCALE = 0.074;
const HVGIRL_GROUND_OFFSET_Y = 0.002;
const SEATED_HIP_DROP_Y = -0.38;

// Reusable scratch math objects so 60fps seated study overlays do zero GC allocations
const _euler = new Euler();
const _qDelta = new Quaternion();
const _qBoneWorld = new Quaternion();
const _qRootWorld = new Quaternion();
const _vWorldAxis = new Vector3();
const _vLocalAxis = new Vector3();

function smoothWindow(t: number, start: number, end: number, ramp = 0.8): number {
  if (t <= start || t >= end) return 0;
  const fadeIn = Math.min(1, (t - start) / ramp);
  const fadeOut = Math.min(1, (end - t) / ramp);
  return Math.min(fadeIn, fadeOut);
}

/**
 * Rotates a Mixamo bone around an axis expressed in the avatar root's coordinate space
 * (e.g. (-1, 0, 0) pitches arms forward toward +Z regardless of shoulder rest obliquity).
 */
function rotateBoneAvatarAxis(
  bone: Object3D | undefined,
  avatarRoot: Object3D,
  ax: number,
  ay: number,
  az: number,
  angleRad: number
) {
  if (!bone || Math.abs(angleRad) < 0.0005) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(_qBoneWorld);
  avatarRoot.getWorldQuaternion(_qRootWorld);

  _vWorldAxis.set(ax, ay, az).normalize().applyQuaternion(_qRootWorld);
  _vLocalAxis.copy(_vWorldAxis).applyQuaternion(_qBoneWorld.invert()).normalize();
  _qDelta.setFromAxisAngle(_vLocalAxis, angleRad);
  bone.quaternion.multiply(_qDelta);
}

function HumanoidGirlAvatar({
  shirtColor,
  hairColor,
  isMoving,
  isMovingRef,
  poseMode = 'stand',
  studyPhase = 'auto',
  phaseOffset = 0
}: {
  shirtColor: string;
  hairColor?: string;
  isMoving: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
  poseMode?: AvatarPoseMode;
  studyPhase?: StudyMicroPhase;
  phaseOffset?: number;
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
      // Clone materials per avatar instance so T-shirt & hair tinting never leak between players.
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    });
    return cloned;
  }, [scene]);

  const boneMap = useMemo(() => {
    const map: Record<string, Object3D> = {};
    clonedScene.traverse((obj) => {
      if (obj.name.startsWith('mixamorig:')) {
        map[obj.name] = obj;
      }
    });
    return map;
  }, [clonedScene]);

  useEffect(() => {
    const shirtTint = new Color(shirtColor);
    const hairTint = hairColor ? new Color(hairColor) : null;
    clonedScene.traverse((obj) => {
      if (!(obj as Mesh).isMesh) return;
      const mesh = obj as Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || !('color' in mat)) continue;
        if (mat.name === 'T-shirt') {
          (mat as MeshStandardMaterial).color.copy(shirtTint);
        } else if (mat.name === 'hair' && hairTint) {
          (mat as MeshStandardMaterial).color.copy(hairTint);
        }
      }
    });
  }, [clonedScene, shirtColor, hairColor]);

  const { actions } = useAnimations(animations, modelRef);
  const prevMovingRef = useRef<boolean>(false);

  useEffect(() => {
    prevMovingRef.current = false;
    const idleAction = actions.Idle;
    if (idleAction) {
      idleAction.reset().setEffectiveWeight(1).play();
    }
    return () => {
      idleAction?.fadeOut(0.15);
      actions.Walking?.fadeOut(0.15);
    };
  }, [actions]);

  useFrame(({ clock }) => {
    const moving = poseMode === 'study-seated' ? false : isMovingRef ? isMovingRef.current : isMoving;

    if (prevMovingRef.current !== moving) {
      const idle = actions.Idle;
      const walk = actions.Walking;
      if (idle && walk) {
        prevMovingRef.current = moving;
        if (moving) {
          idle.fadeOut(0.18);
          walk.reset().fadeIn(0.18).play();
        } else {
          walk.fadeOut(0.18);
          idle.reset().fadeIn(0.18).play();
        }
      }
    }

    if (poseMode !== 'study-seated' || !modelRef.current) return;

    // 1. Seated thighs & knees using clean avatar-space forward (+Z) / downward (-Y) pitch
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap['mixamorig:LeftUpLeg'], modelRef.current, -1, 0, 0, 1.32);
    rotateBoneAvatarAxis(boneMap['mixamorig:RightUpLeg'], modelRef.current, -1, 0, 0, 1.32);
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap['mixamorig:LeftLeg'], modelRef.current, -1, 0, 0, -1.28);
    rotateBoneAvatarAxis(boneMap['mixamorig:RightLeg'], modelRef.current, -1, 0, 0, -1.28);

    // 2. Smooth 24-second realistic study behavior cycle: Reading/Writing -> Daydream -> Sipping Tea
    const t = clock.getElapsedTime();
    const cycle = (t + phaseOffset) % 24;

    let writeW = 0;
    let daydreamW = 0;
    let sipW = 0;

    if (studyPhase === 'writing') {
      writeW = 1;
    } else if (studyPhase === 'daydream') {
      daydreamW = 1;
    } else if (studyPhase === 'sipping') {
      sipW = 1;
    } else if (studyPhase === 'reading') {
      writeW = 0.15;
    } else {
      writeW = smoothWindow(cycle, 3.0, 12.8, 1.0);
      daydreamW = smoothWindow(cycle, 13.0, 18.4, 1.1);
      sipW = smoothWindow(cycle, 18.6, 23.2, 0.9);
    }

    // Torso lean: leans slightly toward book while studying, straightens during daydream/tea
    const spineForward = 0.14 - daydreamW * 0.11 - sipW * 0.08;
    rotateBoneAvatarAxis(boneMap['mixamorig:Spine'], modelRef.current, 1, 0, 0, spineForward);

    // Head motion: look down reading/writing, look up & scan out toward meadow while daydreaming
    const readScanY = Math.sin(t * 1.55) * 0.08 * (1 - daydreamW);
    const daydreamLookY = Math.sin((t + phaseOffset) * 0.85) * 0.42 * daydreamW;
    const headPitch = 0.28 - daydreamW * 0.34 - sipW * 0.22;
    const headTiltZ = daydreamW * 0.1;
    _qDelta.setFromEuler(_euler.set(headPitch, readScanY + daydreamLookY, headTiltZ));
    boneMap['mixamorig:Head']?.quaternion.multiply(_qDelta);

    modelRef.current.updateWorldMatrix(true, true);

    // Left arm reaches smoothly forward-and-up so hand rests cleanly ON TOP of the desk/book
    rotateBoneAvatarAxis(boneMap['mixamorig:LeftArm'], modelRef.current, -1, -0.35, 0, 1.48);
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap['mixamorig:LeftForeArm'], modelRef.current, -1, -0.5, 0, 0.38);

    // Right arm writes small strokes on notebook OR raises warm mug during sipping window
    const writeWave = writeW * Math.sin(t * 7.8) * 0.07;
    const writeAdvance = writeW * Math.cos(t * 4.2) * 0.045;
    const rightUpperPitch = 1.48 + writeAdvance + sipW * 0.18 - daydreamW * 0.28;
    const rightForePitch = 0.38 + writeWave + sipW * 0.85 - daydreamW * 0.18;

    rotateBoneAvatarAxis(
      boneMap['mixamorig:RightArm'],
      modelRef.current,
      -1,
      0.35 - sipW * 0.12,
      0,
      rightUpperPitch
    );
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(
      boneMap['mixamorig:RightForeArm'],
      modelRef.current,
      -1,
      0.5,
      0,
      rightForePitch
    );
  });

  return (
    <group ref={modelRef} position={[0, poseMode === 'study-seated' ? SEATED_HIP_DROP_Y : 0, 0]}>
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
    hideLabels = false,
    hairColor,
    poseMode = 'stand',
    studyPhase = 'auto',
    phaseOffset = 0,
    hideAuraRing = false
  },
  forwardedRef
) {
  const isSeated = poseMode === 'study-seated';

  return (
    <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Personal Color Aura Ring under feet */}
      {!hideAuraRing && !isSeated && (
        <>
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
        </>
      )}

      <Suspense
        fallback={
          <mesh position={[0, isSeated ? 0.65 : 0.9, 0]} castShadow>
            <capsuleGeometry args={[0.22, 0.7, 8, 12]} />
            <meshStandardMaterial color={profile.color} roughness={0.4} />
          </mesh>
        }
      >
        <HumanoidGirlAvatar
          shirtColor={profile.color}
          hairColor={hairColor}
          isMoving={isMoving}
          isMovingRef={isMovingRef}
          poseMode={poseMode}
          studyPhase={studyPhase}
          phaseOffset={phaseOffset}
        />
      </Suspense>

      {/* Optional Held Drink Prop */}
      {drink && (
        <mesh position={[0.32, isSeated ? 0.78 : 1.02, 0.25]} castShadow>
          <cylinderGeometry args={[0.055, 0.042, 0.15, 12]} />
          <meshStandardMaterial
            color={drink === 'smoothie' ? '#FB7185' : drink === 'macaron' ? '#34D399' : '#F8FAFC'}
            roughness={0.3}
          />
        </mesh>
      )}

      {/* Compact Single-Pill Label (stays behind HUD & modals via zIndexRange) */}
      {!hideLabels && (
        <Html position={[0, isSeated ? 1.65 : 2.08, 0]} center zIndexRange={[5, 0]}>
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
