import { Suspense, forwardRef, useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Html, RoundedBox, useAnimations, useGLTF } from '@react-three/drei';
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

export type AccessoryType =
  | 'none'
  | 'ribbon'
  | 'cat-ears'
  | 'star-pin'
  | 'headphones'
  | 'beret'
  | 'glasses';

export type BackGearType = 'none' | 'backpack' | 'wings';
export type AvatarPoseMode = 'stand' | 'study-seated';
export type StudyMicroPhase = 'auto' | 'reading' | 'writing' | 'daydream' | 'sipping';

export interface AvatarProfile {
  nickname: string;
  color: string;
  accessory: AccessoryType;
  hairColor?: string;
  bottomColor?: string;
  shoeColor?: string;
  eyeColor?: string;
  backGear?: BackGearType;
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
// Head & Spine2 bones carry cumulative 0.00074 world scale; multiplying attachments by 1351.35 restores meter scale.
const BONE_TO_METER_SCALE = 1 / (0.01 * HVGIRL_SCALE);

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

function HeadWearable({
  accessory,
  accentColor
}: {
  accessory: AccessoryType;
  accentColor: string;
}) {
  if (accessory === 'none') return null;

  return (
    <group scale={BONE_TO_METER_SCALE}>
      {accessory === 'ribbon' && (
        <group position={[0.088, 0.315, 0.045]} rotation={[0.15, 0.25, -0.38]}>
          <mesh position={[-0.036, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <coneGeometry args={[0.032, 0.065, 10]} />
            <meshStandardMaterial color={accentColor} roughness={0.4} />
          </mesh>
          <mesh position={[0.036, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
            <coneGeometry args={[0.032, 0.065, 10]} />
            <meshStandardMaterial color={accentColor} roughness={0.4} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.3} />
          </mesh>
        </group>
      )}

      {accessory === 'cat-ears' && (
        <group position={[0, 0.375, 0.068]} rotation={[-0.08, 0, 0]}>
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[0.092, 0.009, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#1E293B" roughness={0.35} />
          </mesh>
          {[-0.058, 0.058].map((ex, i) => (
            <group key={i} position={[ex, 0.09, 0]} rotation={[0.05, 0, ex < 0 ? 0.24 : -0.24]}>
              <mesh castShadow>
                <coneGeometry args={[0.036, 0.078, 4]} />
                <meshStandardMaterial color="#1E293B" roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.005, 0.014]}>
                <coneGeometry args={[0.021, 0.05, 4]} />
                <meshStandardMaterial color={accentColor} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {accessory === 'star-pin' && (
        <group position={[0.088, 0.245, 0.105]} rotation={[0.1, 0.4, -0.35]}>
          <mesh>
            <octahedronGeometry args={[0.02, 0]} />
            <meshStandardMaterial color="#FDE68A" emissive="#FBBF24" emissiveIntensity={0.85} metalness={0.5} roughness={0.2} />
          </mesh>
        </group>
      )}

      {accessory === 'headphones' && (
        <group position={[0, 0.175, 0.052]}>
          <mesh position={[0, 0.11, 0]}>
            <torusGeometry args={[0.098, 0.012, 10, 26, Math.PI]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.3} metalness={0.25} />
          </mesh>
          {[-0.096, 0.096].map((cx) => (
            <mesh key={cx} position={[cx, 0.01, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.03, 16]} />
              <meshStandardMaterial color={accentColor} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {accessory === 'beret' && (
        <group position={[-0.012, 0.39, 0.065]} rotation={[-0.12, 0, 0.22]}>
          <mesh scale={[1.15, 0.42, 1.15]} castShadow>
            <sphereGeometry args={[0.128, 22, 14]} />
            <meshStandardMaterial color={accentColor} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.056, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.025, 8]} />
            <meshStandardMaterial color="#4A3B32" roughness={0.7} />
          </mesh>
        </group>
      )}

      {accessory === 'glasses' && (
        <group position={[0.005, 0.155, 0.135]} rotation={[-0.12, 0, 0]}>
          {[-0.038, 0.038].map((gx) => (
            <mesh key={gx} position={[gx, 0, 0]}>
              <torusGeometry args={[0.026, 0.0042, 8, 20]} />
              <meshStandardMaterial color="#B45309" metalness={0.75} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, 0.006, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.028, 8]} />
            <meshStandardMaterial color="#B45309" metalness={0.75} roughness={0.2} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function BackWearable({
  backGear,
  accentColor
}: {
  backGear: BackGearType;
  accentColor: string;
}) {
  if (backGear === 'none') return null;

  return (
    <group scale={BONE_TO_METER_SCALE}>
      {backGear === 'backpack' && (
        <group position={[0, 0.02, -0.118]} rotation={[-0.06, 0, 0]}>
          <RoundedBox args={[0.2, 0.24, 0.1]} radius={0.035} smoothness={4} castShadow>
            <meshStandardMaterial color={accentColor} roughness={0.62} />
          </RoundedBox>
          <RoundedBox position={[0, -0.05, -0.045]} args={[0.15, 0.11, 0.04]} radius={0.02} smoothness={3}>
            <meshStandardMaterial color="#FFFDF9" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0.145, 0]}>
            <torusGeometry args={[0.028, 0.007, 8, 14, Math.PI]} />
            <meshStandardMaterial color="#FDE68A" roughness={0.4} />
          </mesh>
        </group>
      )}

      {backGear === 'wings' && (
        <group position={[0, 0.17, -0.115]}>
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[side * 0.07, 0.03, 0]}
              rotation={[0.12, side * -0.45, side * 0.25]}
            >
              <mesh scale={[0.9, 1.5, 0.18]}>
                <sphereGeometry args={[0.14, 14, 12]} />
                <meshPhysicalMaterial
                  color="#F8FAFC"
                  emissive={accentColor}
                  emissiveIntensity={0.45}
                  roughness={0.15}
                  transparent
                  opacity={0.78}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

function HumanoidGirlAvatar({
  shirtColor,
  hairColor,
  bottomColor,
  shoeColor,
  eyeColor,
  accessory = 'ribbon',
  backGear = 'none',
  isMoving,
  isMovingRef,
  poseMode = 'stand',
  studyPhase = 'auto',
  phaseOffset = 0
}: {
  shirtColor: string;
  hairColor?: string;
  bottomColor?: string;
  shoeColor?: string;
  eyeColor?: string;
  accessory?: AccessoryType;
  backGear?: BackGearType;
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
          m.color.set('#EED0BE');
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
  }, [clonedScene, shirtColor, hairColor, bottomColor, shoeColor, eyeColor]);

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
    const moving = poseMode === 'study-seated' ? false : isMovingRef ? isMovingRef.current : isMoving;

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

    if (poseMode !== 'study-seated' || !modelRef.current) return;

    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap.mixamorigLeftUpLeg, modelRef.current, -1, 0, 0, 1.32);
    rotateBoneAvatarAxis(boneMap.mixamorigRightUpLeg, modelRef.current, -1, 0, 0, 1.32);
    modelRef.current.updateWorldMatrix(true, true);
    rotateBoneAvatarAxis(boneMap.mixamorigLeftLeg, modelRef.current, -1, 0, 0, -1.28);
    rotateBoneAvatarAxis(boneMap.mixamorigRightLeg, modelRef.current, -1, 0, 0, -1.28);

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

  return (
    <group ref={modelRef} position={[0, poseMode === 'study-seated' ? SEATED_HIP_DROP_Y : 0, 0]}>
      <primitive
        object={clonedScene}
        scale={HVGIRL_SCALE}
        position={[0, HVGIRL_GROUND_OFFSET_Y, 0]}
      />
      {headBone &&
        createPortal(
          <HeadWearable accessory={accessory} accentColor={shirtColor} />,
          headBone
        )}
      {spine2Bone &&
        createPortal(
          <BackWearable backGear={backGear} accentColor={shirtColor} />,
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
    studyPhase = 'auto',
    phaseOffset = 0,
    hideAuraRing = false
  },
  forwardedRef
) {
  const isSeated = poseMode === 'study-seated';

  return (
    <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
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
          hairColor={hairColor ?? profile.hairColor}
          bottomColor={profile.bottomColor}
          shoeColor={profile.shoeColor}
          eyeColor={profile.eyeColor}
          accessory={profile.accessory}
          backGear={profile.backGear ?? 'none'}
          isMoving={isMoving}
          isMovingRef={isMovingRef}
          poseMode={poseMode}
          studyPhase={studyPhase}
          phaseOffset={phaseOffset}
        />
      </Suspense>

      {drink && (
        <mesh position={[0.32, isSeated ? 0.78 : 1.02, 0.25]} castShadow>
          <cylinderGeometry args={[0.055, 0.042, 0.15, 12]} />
          <meshStandardMaterial
            color={drink === 'smoothie' ? '#FB7185' : drink === 'macaron' ? '#34D399' : '#F8FAFC'}
            roughness={0.3}
          />
        </mesh>
      )}

      {!hideLabels && (
        <Html position={[0, isSeated ? 1.68 : 2.1, 0]} center zIndexRange={[5, 0]}>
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
