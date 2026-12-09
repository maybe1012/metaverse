import { Suspense, forwardRef, useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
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
import { StylizedCharacterAvatar } from './StylizedCharacters';
import { BackWearable, HeadWearable, OutfitOverlay, type TorsoFit } from './AvatarWearables';
import { getDrinkHeight, getLabelHeight } from '../../world/avatarBody';

export type CharacterType =
  | 'girl'
  | 'girl-dress'
  | 'girl-sporty'
  | 'girl-bob'
  | 'boy-hoodie'
  | 'boy-cardigan'
  | 'boy-cap'
  | 'bunny'
  | 'bear'
  | 'cat'
  | 'puppy'
  | 'panda'
  | 'lion';

export type AccessoryType =
  | 'none'
  | 'ribbon'
  | 'flower-clip'
  | 'pearl-band'
  | 'bunny-ears'
  | 'cat-ears'
  | 'star-pin'
  | 'headphones'
  | 'beret'
  | 'glasses'
  | 'chef-hat'
  | 'army-cap'
  | 'explorer-hat';

export type BackGearType = 'none' | 'backpack' | 'wings';
/** Concept outfit layered over the plain top (apron, vest, collar...). */
export type OutfitType = 'none' | 'chef' | 'painter' | 'military' | 'sailor' | 'overalls';
export type AvatarPoseMode = 'stand' | 'study-seated' | 'lounge-seated';
export type StudyMicroPhase = 'auto' | 'reading' | 'writing' | 'daydream' | 'sipping';

export interface AvatarProfile {
  characterType?: CharacterType;
  nickname: string;
  loginId?: string;
  bio?: string;
  color: string;
  skinColor?: string;
  accessory: AccessoryType;
  hairColor?: string;
  bottomColor?: string;
  shoeColor?: string;
  eyeColor?: string;
  auraColor?: string;
  backGear?: BackGearType;
  outfit?: OutfitType;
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
  seatHeight?: number;
  studyPhase?: StudyMicroPhase;
  phaseOffset?: number;
  hideAuraRing?: boolean;
  /** Makes the avatar clickable (used for other players: opens their profile card). */
  onSelect?: () => void;
}

const HVGIRL_MODEL_PATH = '/assets/models/HVGirl.glb';
// Native skinned height of HVGirl.glb is ~23.41 units (minY ~= -0.027); scale to ~1.73m and seat soles at y = 0.
const HVGIRL_SCALE = 0.074;
const HVGIRL_GROUND_OFFSET_Y = 0.002;
const SEATED_FORWARD_Z = 0.08;
// Head & Spine2 bones carry cumulative 0.00074 world scale; multiplying attachments by 1351.35 restores meter scale.
const BONE_TO_METER_SCALE = 1 / (0.01 * HVGIRL_SCALE);

// Chest box of the classic girl in her Spine2 bone space (metres), used to drape concept outfits
const CLASSIC_TORSO: TorsoFit = { width: 0.24, height: 0.4, depth: 0.235, centerY: -0.04, hipY: -0.21 };
const CLASSIC_TORSO_SEATED: TorsoFit = { ...CLASSIC_TORSO, lapEnd: { y: -0.24, z: 0.3 } };
// Her chest sits a little in front of the bone, so the outfit box is centred slightly forward
const CLASSIC_TORSO_OFFSET_Z = 0.018 * BONE_TO_METER_SCALE;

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

export { HeadWearable, BackWearable } from './AvatarWearables';

function HumanoidGirlAvatar({
  shirtColor,
  skinColor,
  hairColor,
  bottomColor,
  shoeColor,
  eyeColor,
  accessory = 'ribbon',
  backGear = 'none',
  outfit = 'none',
  isMoving,
  isMovingRef,
  poseMode = 'stand',
  seatHeight = 0.45,
  studyPhase = 'auto',
  phaseOffset = 0
}: {
  shirtColor: string;
  skinColor?: string;
  hairColor?: string;
  bottomColor?: string;
  shoeColor?: string;
  eyeColor?: string;
  accessory?: AccessoryType;
  backGear?: BackGearType;
  outfit?: OutfitType;
  isMoving: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
  poseMode?: AvatarPoseMode;
  seatHeight?: number;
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
      const normalized = obj.name.replace(/:/g, '');
      if (normalized.startsWith('mixamorig')) {
        map[normalized] = obj;
      }
    });
    return map;
  }, [clonedScene]);

  useEffect(() => {
    const shirtTint = new Color(shirtColor);
    const skinTint = new Color(skinColor ?? '#EED0BE');
    const hairTint = hairColor ? new Color(hairColor) : null;
    const bottomTint = bottomColor ? new Color(bottomColor) : null;
    const shoeTint = shoeColor ? new Color(shoeColor) : null;
    const eyeTint = eyeColor ? new Color(eyeColor) : null;

    clonedScene.traverse((obj) => {
      if (!(obj as Mesh).isMesh) return;
      const mesh = obj as Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || !('color' in mat)) continue;
        const m = mat as MeshStandardMaterial;
        if (m.name === 'T-shirt') {
          m.color.copy(shirtTint);
        } else if (m.name === 'skin') {
          m.color.copy(skinTint);
        } else if (m.name === 'hair' && hairTint) {
          m.color.copy(hairTint);
        } else if (m.name === 'short' && bottomTint) {
          m.color.copy(bottomTint);
        } else if (m.name === 'brown' && shoeTint) {
          m.color.copy(shoeTint);
        } else if (m.name === 'iris' && eyeTint) {
          m.color.copy(eyeTint);
        } else if (m.name === 'iris dark' && eyeTint) {
          m.color.copy(eyeTint).multiplyScalar(0.55);
        }
      }
    });
  }, [clonedScene, shirtColor, skinColor, hairColor, bottomColor, shoeColor, eyeColor]);

  const { actions } = useAnimations(animations, modelRef);
  const prevMovingRef = useRef<boolean>(false);

  useEffect(() => {
    prevMovingRef.current = false;
    const idleAction = actions.Idle;
    if (idleAction) {
      idleAction.enabled = true;
      idleAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    }
    return () => {
      idleAction?.stop();
      actions.Walking?.stop();
    };
  }, [actions]);

  useFrame(({ clock }) => {
    const isSeatedPose = poseMode === 'study-seated' || poseMode === 'lounge-seated';
    const moving = isSeatedPose ? false : isMovingRef ? isMovingRef.current : isMoving;

    if (prevMovingRef.current !== moving) {
      const idle = actions.Idle;
      const walk = actions.Walking;
      if (idle && walk) {
        prevMovingRef.current = moving;
        if (moving) {
          walk.enabled = true;
          walk.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
          idle.crossFadeTo(walk, 0.16, false);
        } else {
          idle.enabled = true;
          idle.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
          walk.crossFadeTo(idle, 0.16, false);
        }
      }
    }

    if (!isSeatedPose || !modelRef.current) return;

    // Raise thighs horizontal (~87 deg) and drop shins cleanly vertical (~85 deg) so calves & shoes clear chair fronts
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap.mixamorigLeftUpLeg, modelRef.current, -1, 0, 0, 1.52);
    rotateBoneAvatarAxis(boneMap.mixamorigRightUpLeg, modelRef.current, -1, 0, 0, 1.52);
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap.mixamorigLeftLeg, modelRef.current, -1, 0, 0, -1.48);
    rotateBoneAvatarAxis(boneMap.mixamorigRightLeg, modelRef.current, -1, 0, 0, -1.48);

    const t = clock.getElapsedTime();

    if (poseMode === 'lounge-seated') {
      const gentleLookY = Math.sin((t + phaseOffset) * 0.55) * 0.22;
      const gentleBreath = Math.sin((t + phaseOffset) * 1.4) * 0.025;
      rotateBoneAvatarAxis(boneMap.mixamorigSpine, modelRef.current, 1, 0, 0, -0.04 + gentleBreath);
      _qDelta.setFromEuler(_euler.set(0.02, gentleLookY, 0));
      boneMap.mixamorigHead?.quaternion.multiply(_qDelta);

      modelRef.current.updateWorldMatrix(true, true);
      rotateBoneAvatarAxis(boneMap.mixamorigLeftArm, modelRef.current, -1, -0.25, 0, 0.72);
      rotateBoneAvatarAxis(boneMap.mixamorigRightArm, modelRef.current, -1, 0.25, 0, 0.72);
      modelRef.current.updateWorldMatrix(true, true);
      rotateBoneAvatarAxis(boneMap.mixamorigLeftForeArm, modelRef.current, -1, -0.4, 0, 0.75);
      rotateBoneAvatarAxis(boneMap.mixamorigRightForeArm, modelRef.current, -1, 0.4, 0, 0.75);
      return;
    }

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

    const spineForward = 0.14 - daydreamW * 0.11 - sipW * 0.08;
    rotateBoneAvatarAxis(boneMap.mixamorigSpine, modelRef.current, 1, 0, 0, spineForward);

    const readScanY = Math.sin(t * 1.55) * 0.08 * (1 - daydreamW);
    const daydreamLookY = Math.sin((t + phaseOffset) * 0.85) * 0.42 * daydreamW;
    const headPitch = 0.28 - daydreamW * 0.34 - sipW * 0.22;
    const headTiltZ = daydreamW * 0.1;
    _qDelta.setFromEuler(_euler.set(headPitch, readScanY + daydreamLookY, headTiltZ));
    boneMap.mixamorigHead?.quaternion.multiply(_qDelta);

    modelRef.current.updateWorldMatrix(true, true);

    rotateBoneAvatarAxis(boneMap.mixamorigLeftArm, modelRef.current, -1, -0.35, 0, 1.48);
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap.mixamorigLeftForeArm, modelRef.current, -1, -0.5, 0, 0.38);

    const writeWave = writeW * Math.sin(t * 7.8) * 0.07;
    const writeAdvance = writeW * Math.cos(t * 4.2) * 0.045;
    const rightUpperPitch = 1.48 + writeAdvance + sipW * 0.18 - daydreamW * 0.28;
    const rightForePitch = 0.38 + writeWave + sipW * 0.85 - daydreamW * 0.18;

    rotateBoneAvatarAxis(
      boneMap.mixamorigRightArm,
      modelRef.current,
      -1,
      0.35 - sipW * 0.12,
      0,
      rightUpperPitch
    );
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(
      boneMap.mixamorigRightForeArm,
      modelRef.current,
      -1,
      0.5,
      0,
      rightForePitch
    );
  });

  const headBone = boneMap.mixamorigHead;
  const spine2Bone = boneMap.mixamorigSpine2;
  const isSeatedPose = poseMode === 'study-seated' || poseMode === 'lounge-seated';
  const seatedDropY = Math.max(-0.46, Math.min(-0.22, seatHeight - 0.87));

  return (
    <group
      ref={modelRef}
      position={[0, isSeatedPose ? seatedDropY : 0, isSeatedPose ? SEATED_FORWARD_Z : 0]}
    >
      <primitive
        object={clonedScene}
        scale={HVGIRL_SCALE}
        position={[0, HVGIRL_GROUND_OFFSET_Y, 0]}
      />
      {headBone &&
        createPortal(
          <HeadWearable accessory={accessory} accentColor={shirtColor} scale={BONE_TO_METER_SCALE} />,
          headBone
        )}
      {spine2Bone &&
        createPortal(
          <>
            <BackWearable backGear={backGear} accentColor={shirtColor} scale={BONE_TO_METER_SCALE} />
            <group position={[0, 0, CLASSIC_TORSO_OFFSET_Z]}>
              <OutfitOverlay
                outfit={outfit}
                torso={isSeatedPose ? CLASSIC_TORSO_SEATED : CLASSIC_TORSO}
                accentColor={shirtColor}
                scale={BONE_TO_METER_SCALE}
              />
            </group>
          </>,
          spine2Bone
        )}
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
    seatHeight = 0.45,
    studyPhase = 'auto',
    phaseOffset = 0,
    hideAuraRing = false,
    onSelect
  },
  forwardedRef
) {
  const isSeated = poseMode === 'study-seated' || poseMode === 'lounge-seated';
  const auraColor = profile.auraColor || profile.color;
  const charType: CharacterType = profile.characterType ?? 'girl';
  const labelY = getLabelHeight(charType, isSeated);

  return (
    <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
      {onSelect && (
        // Generous invisible hit area so small or far-away avatars are easy to tap
        <mesh
          position={[0, labelY * 0.42, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
        >
          <capsuleGeometry args={[0.36, labelY * 0.5, 4, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {!hideAuraRing && !isSeated && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
            <ringGeometry args={[0.35, 0.41, 32]} />
            <meshStandardMaterial
              color={auraColor}
              emissive={auraColor}
              emissiveIntensity={1.05}
              transparent
              opacity={0.72}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
            <circleGeometry args={[0.35, 24]} />
            <meshBasicMaterial color="#090D1A" transparent opacity={0.25} />
          </mesh>
        </>
      )}

      {charType === 'girl' ? (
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
            skinColor={profile.skinColor}
            hairColor={hairColor ?? profile.hairColor}
            bottomColor={profile.bottomColor}
            shoeColor={profile.shoeColor}
            eyeColor={profile.eyeColor}
            accessory={profile.accessory}
            backGear={profile.backGear ?? 'none'}
            outfit={profile.outfit ?? 'none'}
            isMoving={isMoving}
            isMovingRef={isMovingRef}
            poseMode={poseMode}
            seatHeight={seatHeight}
            studyPhase={studyPhase}
            phaseOffset={phaseOffset}
          />
        </Suspense>
      ) : (
        <StylizedCharacterAvatar
          characterType={charType}
          shirtColor={profile.color}
          skinColor={profile.skinColor}
          hairColor={hairColor ?? profile.hairColor}
          bottomColor={profile.bottomColor}
          shoeColor={profile.shoeColor}
          eyeColor={profile.eyeColor}
          accessory={profile.accessory}
          backGear={profile.backGear ?? 'none'}
          outfit={profile.outfit ?? 'none'}
          isMoving={isMoving}
          isMovingRef={isMovingRef}
          poseMode={poseMode}
          seatHeight={seatHeight}
          studyPhase={studyPhase}
          phaseOffset={phaseOffset}
        />
      )}

      {drink && (
        <mesh position={[0.32, getDrinkHeight(charType, isSeated), 0.25]} castShadow>
          <cylinderGeometry args={[0.055, 0.042, 0.15, 12]} />
          <meshStandardMaterial
            color={drink === 'smoothie' ? '#FB7185' : drink === 'macaron' ? '#34D399' : '#F8FAFC'}
            roughness={0.3}
          />
        </mesh>
      )}

      {!hideLabels && (
        <Html position={[0, labelY, 0]} center zIndexRange={[5, 0]}>
          <div className="pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap select-none">
            {emojiReaction && (
              <span className="animate-bounce text-xl drop-shadow-md">{emojiReaction}</span>
            )}
            {speechBubble && (
              <span className="max-w-[170px] truncate rounded-2xl border border-white/90 bg-white/92 px-3 py-1 text-[11px] font-semibold text-[#3A2D28] shadow-lg backdrop-blur-md">
                {speechBubble}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/85 bg-white/88 px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-[#3A2D28] shadow-md backdrop-blur-md">
              <span
                className="h-2 w-2 rounded-full ring-1 ring-black/10"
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
