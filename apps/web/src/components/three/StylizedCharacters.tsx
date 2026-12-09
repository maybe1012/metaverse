import { useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type {
  AccessoryType,
  AvatarPoseMode,
  BackGearType,
  CharacterType,
  OutfitType,
  StudyMicroPhase
} from './PastelAvatar';
import {
  BackWearable,
  HeadWearable,
  OutfitOverlay,
  isHatAccessory,
  type HeadFit,
  type TorsoFit
} from './AvatarWearables';
import { getBodySpec } from '../../world/avatarBody';

type AnimalVariant = 'bunny' | 'bear' | 'cat' | 'puppy' | 'panda' | 'lion';
type BoyVariant = 'boy-hoodie' | 'boy-cardigan' | 'boy-cap';
type GirlVariant = 'girl-dress' | 'girl-sporty' | 'girl-bob';
type HumanVariant = BoyVariant | GirlVariant;

interface StylizedCharacterProps {
  characterType: Exclude<CharacterType, 'girl'>;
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
}

const ANIMAL_TYPES = new Set<CharacterType>([
  'bunny',
  'bear',
  'cat',
  'puppy',
  'panda',
  'lion'
]);

const LION_MANE_ANGLES = Array.from({ length: 10 }, (_, idx) => (idx * Math.PI * 2) / 10);

/** Head measurements used to fit accessories (see HeadFit). Hats on animals are mini hats between the ears. */
const HUMAN_HEAD_FIT: HeadFit = {
  center: [0, 0.03, -0.01],
  top: 0.19,
  side: 0.176,
  front: 0.172,
  eyeY: 0.012,
  eyeZ: 0.158,
  eyeSpread: 0.05,
  ornamentScale: 1.35,
  hatScale: 1.8
};

const ANIMAL_HEAD_FIT: HeadFit = {
  center: [0, 0, 0],
  top: 0.202,
  side: 0.223,
  front: 0.206,
  eyeY: 0.02,
  eyeZ: 0.206,
  eyeSpread: 0.07,
  ornamentScale: 1.3,
  hatScale: 1.05,
  bandZ: 0.085
};

const ANIMAL_HAT_SCALE: Record<AnimalVariant, number> = {
  bunny: 1.0,
  bear: 1.05,
  cat: 0.92,
  puppy: 1.25,
  panda: 1.05,
  lion: 1.05
};

interface HumanBuild {
  torso: [number, number, number];
  armRadius: [number, number];
  legRadius: [number, number];
  legX: number;
  headY: number;
  /** Idle arm splay so hands clear hoodies and skirts. */
  armSplay: number;
}

const BOY_BUILD: HumanBuild = {
  torso: [0.36, 0.42, 0.21],
  armRadius: [0.05, 0.042],
  legRadius: [0.066, 0.054],
  legX: 0.092,
  headY: 0.61,
  armSplay: 0.08
};

const GIRL_BUILD: HumanBuild = {
  torso: [0.31, 0.39, 0.19],
  armRadius: [0.043, 0.036],
  legRadius: [0.056, 0.045],
  legX: 0.08,
  headY: 0.585,
  armSplay: 0.1
};

function smoothWindow(t: number, start: number, end: number, ramp = 0.8): number {
  if (t <= start || t >= end) return 0;
  return Math.min(Math.min(1, (t - start) / ramp), Math.min(1, (end - t) / ramp));
}

function HumanHead({
  variant,
  hairColor,
  skinColor,
  eyeColor,
  shirtColor,
  hatOn
}: {
  variant: HumanVariant;
  hairColor: string;
  skinColor: string;
  eyeColor: string;
  shirtColor: string;
  hatOn: boolean;
}) {
  const isGirl = variant.startsWith('girl');
  const eyeX = isGirl ? 0.052 : 0.05;
  const eyeR = isGirl ? 0.021 : 0.017;
  const hair = <meshStandardMaterial color={hairColor} roughness={0.76} />;

  return (
    <group>
      <mesh castShadow scale={[0.98, 1.03, 0.98]}>
        <sphereGeometry args={[0.162, 22, 22]} />
        <meshStandardMaterial color={skinColor} roughness={0.52} />
      </mesh>
      {/* Eyes facing +Z */}
      {[-eyeX, eyeX].map((ex) => (
        <group key={ex} position={[ex, 0.012, 0.144]}>
          <mesh>
            <sphereGeometry args={[eyeR, 10, 10]} />
            <meshStandardMaterial color={eyeColor} roughness={0.18} />
          </mesh>
          <mesh position={[0.005, 0.006, eyeR * 0.72]}>
            <sphereGeometry args={[eyeR * 0.3, 6, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          {isGirl && (
            <mesh position={[ex < 0 ? -0.008 : 0.008, 0.02, 0.006]} rotation={[0, 0, ex < 0 ? 0.35 : -0.35]}>
              <boxGeometry args={[0.034, 0.007, 0.008]} />
              <meshStandardMaterial color="#4A3B32" roughness={0.6} />
            </mesh>
          )}
        </group>
      ))}
      {isGirl ? (
        <>
          {/* Soft blush + tiny smile */}
          {[-0.092, 0.092].map((bx) => (
            <mesh key={bx} position={[bx, -0.03, 0.128]} scale={[1.2, 0.7, 0.4]}>
              <sphereGeometry args={[0.024, 10, 10]} />
              <meshStandardMaterial color="#FDA4AF" roughness={0.85} transparent opacity={0.6} />
            </mesh>
          ))}
          <mesh position={[0, -0.05, 0.153]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.014, 0.004, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#E2788F" roughness={0.5} />
          </mesh>
        </>
      ) : (
        [-0.05, 0.05].map((bx) => (
          <mesh key={bx} position={[bx, 0.044, 0.145]} rotation={[0, 0, bx < 0 ? 0.08 : -0.08]}>
            <boxGeometry args={[0.036, 0.008, 0.008]} />
            <meshStandardMaterial color={hairColor} roughness={0.75} />
          </mesh>
        ))
      )}
      {/* Top & back hair cap */}
      <mesh position={[0, 0.048, -0.015]} castShadow>
        <sphereGeometry args={[0.172, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        {hair}
      </mesh>

      {variant === 'boy-hoodie' && (
        <>
          {[-0.055, 0, 0.055].map((fx, i) => (
            <mesh
              key={i}
              position={[fx, 0.102, 0.108]}
              rotation={[0.45, fx * 1.3, -fx * 0.7]}
              castShadow
            >
              <capsuleGeometry args={[0.032, 0.072, 6, 10]} />
              {hair}
            </mesh>
          ))}
        </>
      )}

      {variant === 'boy-cardigan' && (
        <>
          <mesh position={[-0.052, 0.105, 0.105]} rotation={[0.42, 0.2, 0.35]} castShadow>
            <capsuleGeometry args={[0.036, 0.08, 6, 10]} />
            {hair}
          </mesh>
          <mesh position={[0.058, 0.105, 0.102]} rotation={[0.42, -0.25, -0.4]} castShadow>
            <capsuleGeometry args={[0.034, 0.076, 6, 10]} />
            {hair}
          </mesh>
        </>
      )}

      {variant === 'boy-cap' && (
        <>
          {/* Short peeking bangs */}
          {[-0.045, 0.045].map((fx, i) => (
            <mesh key={i} position={[fx, 0.082, 0.116]} rotation={[0.5, 0, -fx]}>
              <capsuleGeometry args={[0.024, 0.045, 6, 8]} />
              {hair}
            </mesh>
          ))}
          {/* Baseball cap crown & front curved brim (taken off when another hat is worn) */}
          {!hatOn && (
            <group position={[0, 0.075, 0.01]} rotation={[-0.12, 0, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.178, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
                <meshStandardMaterial color={shirtColor} roughness={0.58} />
              </mesh>
              <mesh position={[0, 0.012, 0.14]} rotation={[0.14, 0, 0]} scale={[1.15, 0.14, 0.95]} castShadow>
                <cylinderGeometry args={[0.135, 0.14, 0.04, 18, 1, false, -Math.PI * 0.45, Math.PI * 0.9]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.48} />
              </mesh>
            </group>
          )}
        </>
      )}

      {isGirl && (
        <>
          {/* Hair that frames the face: an open-front shell reaching the jaw */}
          <mesh position={[0, 0.03, -0.012]} scale={variant === 'girl-bob' ? [1.06, 1, 1.02] : [1, 1, 1]} castShadow>
            <sphereGeometry
              args={[
                0.181,
                24,
                18,
                Math.PI * 0.87,
                Math.PI * 1.26,
                0,
                Math.PI * (variant === 'girl-sporty' ? 0.56 : 0.72)
              ]}
            />
            <meshStandardMaterial color={hairColor} roughness={0.76} side={2} />
          </mesh>
          {/* Fringe */}
          {(variant === 'girl-sporty' ? [-0.07, -0.02, 0.04] : [-0.075, -0.027, 0.027, 0.075]).map((fx, i) => (
            <mesh
              key={i}
              position={[fx, 0.098, 0.118 - Math.abs(fx) * 0.25]}
              rotation={[0.5, fx * 1.6, variant === 'girl-sporty' ? 0.45 : -fx * 1.2]}
              castShadow
            >
              <capsuleGeometry args={[0.03, 0.05, 6, 10]} />
              {hair}
            </mesh>
          ))}
        </>
      )}

      {variant === 'girl-dress' && (
        <>
          {/* Long hair down the back + two front locks */}
          <RoundedBox position={[0, -0.16, -0.115]} args={[0.3, 0.4, 0.1]} radius={0.048} smoothness={4} castShadow>
            {hair}
          </RoundedBox>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.158, -0.15, 0.02]} rotation={[0.05, 0, side * 0.05]} castShadow>
              <capsuleGeometry args={[0.032, 0.2, 6, 10]} />
              {hair}
            </mesh>
          ))}
        </>
      )}

      {variant === 'girl-sporty' && (
        <>
          {/* High ponytail with a scrunchie */}
          <mesh position={[0, 0.12, -0.165]} castShadow>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshStandardMaterial color={shirtColor} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.0, -0.235]} rotation={[-0.38, 0, 0]} scale={[1, 1, 0.8]} castShadow>
            <capsuleGeometry args={[0.052, 0.2, 8, 12]} />
            {hair}
          </mesh>
        </>
      )}
    </group>
  );
}

function AnimalHead({
  variant,
  furColor,
  accentColor,
  eyeColor,
  hatOn,
  earLeftRef,
  earRightRef
}: {
  variant: AnimalVariant;
  hatOn: boolean;
  furColor: string;
  accentColor: string;
  eyeColor: string;
  earLeftRef: React.RefObject<Group>;
  earRightRef: React.RefObject<Group>;
}) {
  const headMainColor = variant === 'panda' ? '#FFFDF9' : furColor;
  const cheekColor = variant === 'lion' ? '#FCA5A5' : '#FDA4AF';
  const lionManeColor = furColor;

  return (
    <group>
      {/* Lion Fluffy Mane Ring behind & around face */}
      {variant === 'lion' && (
        <group position={[0, 0.01, -0.02]}>
          {LION_MANE_ANGLES.map((ang, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(ang) * 0.215, Math.sin(ang) * 0.205, -0.015]}
              castShadow
            >
              <sphereGeometry args={[0.088, 12, 12]} />
              <meshStandardMaterial color={lionManeColor} roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {/* Plump Chibi Animal Head */}
      <mesh castShadow scale={[1.06, 0.96, 0.98]}>
        <sphereGeometry args={[0.21, 24, 24]} />
        <meshStandardMaterial
          color={variant === 'lion' ? accentColor : headMainColor}
          roughness={0.7}
        />
      </mesh>

      {/* Panda Dark Oval Eye Patches */}
      {variant === 'panda' &&
        [-0.072, 0.072].map((px) => (
          <mesh
            key={px}
            position={[px, 0.018, 0.172]}
            rotation={[0, px > 0 ? 0.22 : -0.22, px > 0 ? -0.35 : 0.35]}
            scale={[1.05, 1.35, 0.45]}
          >
            <sphereGeometry args={[0.044, 14, 12]} />
            <meshStandardMaterial color="#1E293B" roughness={0.78} />
          </mesh>
        ))}

      {/* Glossy Eyes with Sparkle */}
      {[-0.07, 0.07].map((ex) => (
        <group key={ex} position={[ex, 0.02, 0.188]}>
          <mesh>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial
              color={variant === 'panda' ? '#0F172A' : eyeColor}
              roughness={0.18}
            />
          </mesh>
          <mesh position={[0.007, 0.008, 0.016]}>
            <sphereGeometry args={[0.0075, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      ))}

      {/* Soft Cheek Blush */}
      {[-0.125, 0.125].map((bx) => (
        <mesh key={bx} position={[bx, -0.032, 0.165]} scale={[1.2, 0.75, 0.5]}>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color={cheekColor} roughness={0.85} transparent opacity={0.55} />
        </mesh>
      ))}

      {/* Muzzle & Cute Nose */}
      <group position={[0, -0.045, 0.178]}>
        {variant !== 'bunny' && variant !== 'cat' && (
          <mesh scale={[1.3, 0.95, 0.85]}>
            <sphereGeometry args={[0.056, 14, 12]} />
            <meshStandardMaterial
              color={variant === 'panda' ? '#FFFDF9' : accentColor}
              roughness={0.72}
            />
          </mesh>
        )}
        <mesh position={[0, 0.022, 0.04]} scale={[1.25, 0.85, 0.9]}>
          <sphereGeometry args={[0.02, 10, 10]} />
          <meshStandardMaterial
            color={variant === 'bunny' || variant === 'cat' ? '#FB7185' : '#1E293B'}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* Cat Whiskers */}
      {variant === 'cat' &&
        [-1, 1].map((side) =>
          [-0.012, 0.012].map((wy, idx) => (
            <mesh
              key={`${side}-${idx}`}
              position={[side * 0.145, -0.035 + wy, 0.165]}
              rotation={[0, side * -0.25, wy * 4]}
            >
              <boxGeometry args={[0.068, 0.005, 0.005]} />
              <meshStandardMaterial color="#475569" roughness={0.5} />
            </mesh>
          ))
        )}

      {/* Animal Ears */}
      {variant === 'bunny' &&
        [-1, 1].map((side) => (
          <group
            key={side}
            ref={side < 0 ? earLeftRef : earRightRef}
            // Long ears part to the sides when a hat sits between them
            position={[side * (hatOn ? 0.142 : 0.095), hatOn ? 0.165 : 0.2, -0.01]}
            rotation={[0.06, 0, side * (hatOn ? -0.5 : -0.16)]}
          >
            <mesh position={[0, 0.11, 0]} scale={[0.76, 1.5, 0.48]} castShadow>
              <capsuleGeometry args={[0.044, 0.12, 8, 12]} />
              <meshStandardMaterial color={headMainColor} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.1, 0.018]} scale={[0.45, 1.25, 0.25]}>
              <capsuleGeometry args={[0.038, 0.1, 6, 10]} />
              <meshStandardMaterial color={accentColor} roughness={0.65} />
            </mesh>
          </group>
        ))}

      {(variant === 'bear' || variant === 'panda' || variant === 'lion') &&
        [-1, 1].map((side) => {
          const earOuter =
            variant === 'panda' ? '#1E293B' : variant === 'lion' ? accentColor : headMainColor;
          const earInner = variant === 'panda' ? '#334155' : accentColor;
          return (
            <group
              key={side}
              ref={side < 0 ? earLeftRef : earRightRef}
              position={[side * 0.155, 0.17, 0.01]}
            >
              <mesh scale={[1, 1, 0.65]} castShadow>
                <sphereGeometry args={[0.062, 14, 14]} />
                <meshStandardMaterial color={earOuter} roughness={0.75} />
              </mesh>
              <mesh position={[0, 0, 0.026]} scale={[0.62, 0.62, 0.45]}>
                <sphereGeometry args={[0.052, 10, 10]} />
                <meshStandardMaterial color={earInner} roughness={0.7} />
              </mesh>
            </group>
          );
        })}

      {variant === 'cat' &&
        [-1, 1].map((side) => (
          <group
            key={side}
            ref={side < 0 ? earLeftRef : earRightRef}
            position={[side * (hatOn ? 0.15 : 0.135), hatOn ? 0.16 : 0.175, 0.01]}
            rotation={[0.05, 0, side * (hatOn ? -0.5 : -0.28)]}
          >
            <mesh castShadow>
              <coneGeometry args={[0.068, 0.125, 4]} />
              <meshStandardMaterial color={headMainColor} roughness={0.72} />
            </mesh>
            <mesh position={[0, -0.008, 0.02]}>
              <coneGeometry args={[0.04, 0.082, 4]} />
              <meshStandardMaterial color={accentColor} roughness={0.65} />
            </mesh>
          </group>
        ))}

      {variant === 'puppy' &&
        [-1, 1].map((side) => (
          <group
            key={side}
            ref={side < 0 ? earLeftRef : earRightRef}
            position={[side * 0.195, 0.08, 0.01]}
            rotation={[0.08, 0, side * -0.45]}
          >
            <mesh position={[0, -0.075, 0]} scale={[0.75, 1.35, 0.52]} castShadow>
              <capsuleGeometry args={[0.048, 0.1, 8, 12]} />
              <meshStandardMaterial color={headMainColor} roughness={0.76} />
            </mesh>
          </group>
        ))}
    </group>
  );
}

export function StylizedCharacterAvatar({
  characterType,
  shirtColor,
  skinColor = '#EED0BE',
  hairColor = '#5B3D32',
  bottomColor = '#3B526B',
  shoeColor = '#5C4033',
  eyeColor = '#3B82F6',
  accessory = 'ribbon',
  backGear = 'none',
  outfit = 'none',
  isMoving,
  isMovingRef,
  poseMode = 'stand',
  seatHeight = 0.45,
  studyPhase = 'auto',
  phaseOffset = 0
}: StylizedCharacterProps) {
  const isAnimal = ANIMAL_TYPES.has(characterType);
  const isPanda = characterType === 'panda';
  const isGirl = characterType.startsWith('girl');
  const body = getBodySpec(characterType);
  const bulk = body.bulk;
  const hatOn = isHatAccessory(accessory);

  const bodyRef = useRef<Group>(null);
  const torsoRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const leftThighRef = useRef<Group>(null);
  const rightThighRef = useRef<Group>(null);
  const leftKneeRef = useRef<Group>(null);
  const rightKneeRef = useRef<Group>(null);
  const leftShoulderRef = useRef<Group>(null);
  const rightShoulderRef = useRef<Group>(null);
  const leftElbowRef = useRef<Group>(null);
  const rightElbowRef = useRef<Group>(null);
  const tailRef = useRef<Group>(null);
  const earLeftRef = useRef<Group>(null);
  const earRightRef = useRef<Group>(null);

  const isSeated = poseMode === 'study-seated' || poseMode === 'lounge-seated';
  // Hip height of the base rig; the whole body is scaled around the hip so soles stay on the floor
  const standingHipY = (isAnimal ? 0.5 : 0.78) * body.scale;
  const armSplay = isAnimal ? 0.08 : characterType === 'girl-dress' ? 0.2 : isGirl ? GIRL_BUILD.armSplay : BOY_BUILD.armSplay;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const moving = !isSeated && (isMovingRef ? isMovingRef.current : isMoving);

    if (bodyRef.current) {
      if (isSeated) {
        bodyRef.current.position.y = seatHeight + (isAnimal ? 0.04 : 0.03);
        bodyRef.current.position.z = isAnimal ? 0.05 : 0.06;
      } else {
        const stepBounce = moving ? Math.abs(Math.sin(t * 7.8)) * 0.025 : Math.sin(t * 2.1 + phaseOffset) * 0.005;
        bodyRef.current.position.y = standingHipY + stepBounce;
        bodyRef.current.position.z = 0;
      }
    }

    if (tailRef.current) {
      const wagSpeed = moving ? 10.5 : 3.2;
      const wagAmp = moving ? 0.35 : 0.14;
      tailRef.current.rotation.y = Math.sin(t * wagSpeed + phaseOffset) * wagAmp;
      tailRef.current.rotation.x = isSeated ? 0.35 : 0;
    }

    if (earLeftRef.current && earRightRef.current && isAnimal) {
      const wiggle = Math.sin(t * (moving ? 8.5 : 2.2) + phaseOffset) * (moving ? 0.09 : 0.03);
      earLeftRef.current.rotation.x = wiggle;
      earRightRef.current.rotation.x = -wiggle;
    }

    if (isSeated) {
      // Raise thighs horizontally forward (-X swings -Y toward +Z) and drop shins straight down
      if (leftThighRef.current && rightThighRef.current) {
        leftThighRef.current.rotation.set(-Math.PI * 0.48, 0, isAnimal ? 0.06 : 0);
        rightThighRef.current.rotation.set(-Math.PI * 0.48, 0, isAnimal ? -0.06 : 0);
      }
      if (leftKneeRef.current && rightKneeRef.current) {
        leftKneeRef.current.rotation.set(Math.PI * 0.48, 0, 0);
        rightKneeRef.current.rotation.set(Math.PI * 0.48, 0, 0);
      }

      if (poseMode === 'lounge-seated') {
        if (torsoRef.current) {
          torsoRef.current.rotation.set(-0.04 + Math.sin(t * 1.4 + phaseOffset) * 0.02, 0, 0);
        }
        if (headRef.current) {
          headRef.current.rotation.set(0.02, Math.sin(t * 0.55 + phaseOffset) * 0.22, 0);
        }
        if (leftShoulderRef.current && leftElbowRef.current) {
          leftShoulderRef.current.rotation.set(-0.42, 0.1, 0.1);
          leftElbowRef.current.rotation.set(-0.52, 0, 0);
        }
        if (rightShoulderRef.current && rightElbowRef.current) {
          rightShoulderRef.current.rotation.set(-0.42, -0.1, -0.1);
          rightElbowRef.current.rotation.set(-0.52, 0, 0);
        }
      } else {
        const cycle = (t + phaseOffset) % 24;
        const writeW = studyPhase === 'sipping' ? 0 : smoothWindow(cycle, 2.5, 13.0, 0.9);
        const daydreamW = studyPhase === 'sipping' ? 0 : smoothWindow(cycle, 13.2, 18.6, 1.0);
        const sipW = studyPhase === 'sipping' ? 1 : smoothWindow(cycle, 18.8, 23.2, 0.9);

        if (torsoRef.current) {
          torsoRef.current.rotation.set(0.15 - daydreamW * 0.1 - sipW * 0.07, 0, 0);
        }
        if (headRef.current) {
          const readNod = Math.sin(t * 1.45 + phaseOffset) * 0.06 * (1 - daydreamW);
          const scan = Math.sin(t * 0.85 + phaseOffset) * 0.34 * daydreamW;
          headRef.current.rotation.set(0.22 - daydreamW * 0.28 - sipW * 0.14, readNod + scan, 0);
        }
        if (leftShoulderRef.current && leftElbowRef.current) {
          leftShoulderRef.current.rotation.set(-1.1, 0.14, 0.08);
          leftElbowRef.current.rotation.set(-0.42, -0.15, 0);
        }
        if (rightShoulderRef.current && rightElbowRef.current) {
          const stroke = writeW * Math.sin(t * 7.4) * 0.06;
          rightShoulderRef.current.rotation.set(-1.1 - sipW * 0.22, -0.14, -0.08);
          rightElbowRef.current.rotation.set(-0.42 + stroke - sipW * 0.7, 0.15, 0);
        }
      }
      return;
    }

    const walkPhase = t * 7.8;
    const legSwing = moving ? Math.sin(walkPhase) * 0.5 : 0;
    const armSwing = moving ? Math.sin(walkPhase) * 0.38 : 0;

    if (leftThighRef.current && rightThighRef.current) {
      leftThighRef.current.rotation.set(legSwing, 0, 0);
      rightThighRef.current.rotation.set(-legSwing, 0, 0);
    }
    if (leftKneeRef.current && rightKneeRef.current) {
      leftKneeRef.current.rotation.set(moving ? Math.max(0, -legSwing) * 0.55 : 0, 0, 0);
      rightKneeRef.current.rotation.set(moving ? Math.max(0, legSwing) * 0.55 : 0, 0, 0);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.set(moving ? 0.05 : 0, 0, 0);
    }
    if (headRef.current) {
      headRef.current.rotation.set(0, Math.sin(t * 0.6 + phaseOffset) * 0.08, 0);
    }
    if (leftShoulderRef.current && leftElbowRef.current) {
      leftShoulderRef.current.rotation.set(-armSwing, 0, armSplay);
      leftElbowRef.current.rotation.set(-0.14, 0, 0);
    }
    if (rightShoulderRef.current && rightElbowRef.current) {
      rightShoulderRef.current.rotation.set(armSwing, 0, -armSplay);
      rightElbowRef.current.rotation.set(-0.14, 0, 0);
    }
  });

  if (isAnimal) {
    const animalVariant = characterType as AnimalVariant;
    const furMain = isPanda ? '#FFFDF9' : hairColor;
    const armOuter = isPanda ? '#1E293B' : shirtColor;
    const legMain = isPanda ? '#1E293B' : hairColor;
    const pawTip = isPanda ? '#1E293B' : skinColor;
    const torsoW = 0.35 * bulk;
    const torsoD = 0.25 * bulk;
    const legX = 0.095 * Math.min(bulk, 1.08);
    const shoulderX = torsoW / 2 + 0.03;
    const torsoFit: TorsoFit = {
      width: torsoW,
      height: 0.34,
      depth: torsoD,
      centerY: 0.17,
      hipY: -0.05,
      ...(isSeated ? { lapEnd: { y: 0.05, z: torsoD / 2 + 0.14 } } : {})
    };
    // Ear head bands would collide with real ears, so animals simply do not wear them
    const headAccessory: AccessoryType =
      accessory === 'bunny-ears' || accessory === 'cat-ears' ? 'none' : accessory;
    const headFit: HeadFit = {
      ...ANIMAL_HEAD_FIT,
      hatScale: ANIMAL_HAT_SCALE[animalVariant],
      // Floppy puppy ears hang at the sides, so bands sit on top of the head like on a person
      ...(animalVariant === 'puppy' ? { bandZ: 0.02 } : {})
    };
    const coversBelly = outfit !== 'none' && outfit !== 'sailor';

    return (
      <group
        ref={bodyRef}
        position={[0, isSeated ? seatHeight + 0.04 : standingHipY, 0]}
        scale={body.scale}
      >
        {/* Plump Pelvis */}
        <RoundedBox position={[0, -0.01, 0]} args={[0.31 * bulk, 0.13, 0.22 * bulk]} radius={0.055} smoothness={4} castShadow>
          <meshStandardMaterial color={isPanda ? '#1E293B' : bottomColor} roughness={0.75} />
        </RoundedBox>

        {/* Short Chibi Animal Legs (sole hits y=0 at hip height 0.50) */}
        {[
          { ref: leftThighRef, kneeRef: leftKneeRef, x: legX },
          { ref: rightThighRef, kneeRef: rightKneeRef, x: -legX }
        ].map((leg, idx) => (
          <group key={idx} ref={leg.ref} position={[leg.x, -0.04, 0]}>
            <mesh position={[0, -0.1, 0]} castShadow>
              <capsuleGeometry args={[0.072 * Math.sqrt(bulk), 0.11, 8, 12]} />
              <meshStandardMaterial color={legMain} roughness={0.74} />
            </mesh>
            <group ref={leg.kneeRef} position={[0, -0.21, 0]}>
              <mesh position={[0, -0.1, 0]} castShadow>
                <capsuleGeometry args={[0.064 * Math.sqrt(bulk), 0.11, 8, 12]} />
                <meshStandardMaterial color={legMain} roughness={0.74} />
              </mesh>
              <mesh position={[0, -0.22, 0.02]} scale={[1, 0.55, 1.35]} castShadow>
                <sphereGeometry args={[0.056, 12, 10]} />
                <meshStandardMaterial color={pawTip} roughness={0.62} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Plump Torso + Tail + Head + Arms */}
        <group ref={torsoRef} position={[0, 0.02, 0]}>
          <RoundedBox position={[0, 0.17, 0]} args={[torsoW, 0.34, torsoD]} radius={0.11} smoothness={4} castShadow>
            <meshStandardMaterial color={shirtColor} roughness={0.72} />
          </RoundedBox>

          {/* Panda shoulder strap or Cozy Belly Patch */}
          {isPanda ? (
            <RoundedBox position={[0, 0.285, 0]} args={[torsoW + 0.01, 0.09, torsoD + 0.005]} radius={0.04} smoothness={3}>
              <meshStandardMaterial color="#1E293B" roughness={0.78} />
            </RoundedBox>
          ) : (
            !coversBelly && (
              <mesh position={[0, 0.16, torsoD / 2 - 0.01]} scale={[0.9, 1.05, 0.35]}>
                <sphereGeometry args={[0.11, 14, 12]} />
                <meshStandardMaterial color={skinColor} roughness={0.75} />
              </mesh>
            )
          )}

          <OutfitOverlay outfit={outfit} torso={torsoFit} accentColor={shirtColor} />

          {/* Animal Tail */}
          <group ref={tailRef} position={[0, 0.07, -(torsoD / 2 + 0.02)]}>
            {characterType === 'cat' || characterType === 'lion' ? (
              <group rotation={[0.45, 0, 0]}>
                <mesh position={[0, 0.08, -0.06]} rotation={[-0.4, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.024, 0.18, 6, 10]} />
                  <meshStandardMaterial
                    color={characterType === 'lion' ? skinColor : furMain}
                    roughness={0.75}
                  />
                </mesh>
                {characterType === 'lion' && (
                  <mesh position={[0, 0.18, -0.11]} castShadow>
                    <sphereGeometry args={[0.048, 10, 10]} />
                    <meshStandardMaterial color={furMain} roughness={0.85} />
                  </mesh>
                )}
              </group>
            ) : characterType === 'puppy' ? (
              <mesh position={[0, 0.06, -0.02]} rotation={[0.65, 0, 0]} castShadow>
                <capsuleGeometry args={[0.032, 0.08, 6, 10]} />
                <meshStandardMaterial color={furMain} roughness={0.75} />
              </mesh>
            ) : (
              <mesh castShadow>
                <sphereGeometry args={[0.062, 12, 12]} />
                <meshStandardMaterial color={isPanda ? '#1E293B' : furMain} roughness={0.8} />
              </mesh>
            )}
          </group>

          {/* Back Gear (wings/backpack), sized down for the small body */}
          <group position={[0, 0.17, -(torsoD / 2 - 0.105)]}>
            <BackWearable backGear={backGear} accentColor={shirtColor} scale={0.92} />
          </group>

          {/* Animal Head + Wearables */}
          <group ref={headRef} position={[0, 0.52, 0]}>
            <AnimalHead
              variant={animalVariant}
              furColor={furMain}
              accentColor={skinColor}
              eyeColor={eyeColor}
              hatOn={hatOn}
              earLeftRef={earLeftRef}
              earRightRef={earRightRef}
            />
            <HeadWearable accessory={headAccessory} accentColor={shirtColor} fit={headFit} />
          </group>

          {/* Cute Short Arms */}
          {[
            { ref: leftShoulderRef, elbowRef: leftElbowRef, x: shoulderX },
            { ref: rightShoulderRef, elbowRef: rightElbowRef, x: -shoulderX }
          ].map((arm, idx) => (
            <group key={idx} ref={arm.ref} position={[arm.x, 0.27, 0]}>
              <mesh position={[0, -0.085, 0]} castShadow>
                <capsuleGeometry args={[0.048, 0.1, 8, 12]} />
                <meshStandardMaterial color={armOuter} roughness={0.75} />
              </mesh>
              <group ref={arm.elbowRef} position={[0, -0.15, 0]}>
                <mesh position={[0, -0.065, 0]}>
                  <sphereGeometry args={[0.048, 10, 10]} />
                  <meshStandardMaterial color={pawTip} roughness={0.65} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    );
  }

  // Stylized human avatars: three boys and three girls sharing one soft-primitive rig
  const variant = characterType as HumanVariant;
  const build = isGirl ? GIRL_BUILD : BOY_BUILD;
  const torsoW = build.torso[0] * bulk;
  const torsoH = build.torso[1];
  const torsoD = build.torso[2] * bulk;
  const torsoY = torsoH / 2;
  const shoulderX = torsoW / 2 + build.armRadius[0] * 0.72;
  const shoulderY = torsoH - 0.05;
  const hasSkirt = variant === 'girl-dress' || variant === 'girl-bob';
  const bareLegs = isGirl;
  const thighColor = bareLegs ? skinColor : bottomColor;
  const pelvisColor = variant === 'girl-dress' ? shirtColor : bottomColor;
  // Skirt silhouettes: [top radius, hem radius, top y, hem y] in hip space
  const skirt =
    variant === 'girl-dress'
      ? { top: 0.15 * bulk, hem: 0.27, topY: 0.05, hemY: -0.3, color: shirtColor }
      : { top: 0.16 * bulk, hem: 0.235, topY: 0.04, hemY: -0.17, color: bottomColor };
  const skirtRadiusAt = (y: number) =>
    skirt.top + ((skirt.topY - y) / (skirt.topY - skirt.hemY)) * (skirt.hem - skirt.top);
  const apronHemY = hasSkirt ? Math.max(skirt.hemY + 0.04, -0.2) : -0.16;
  const torsoFit: TorsoFit = {
    width: torsoW,
    height: torsoH,
    depth: torsoD,
    centerY: torsoY,
    hipY: -0.1,
    ...(isSeated
      ? { lapEnd: { y: 0.045, z: torsoD / 2 + 0.2 } }
      : hasSkirt
        ? { lapEnd: { y: apronHemY - 0.03, z: skirtRadiusAt(apronHemY) + 0.018 } }
        : {})
  };
  const headFit: HeadFit =
    variant === 'boy-cap' && !hatOn
      ? { ...HUMAN_HEAD_FIT, center: [0, 0.05, 0], top: 0.2, side: 0.184 }
      : variant === 'girl-bob'
        ? { ...HUMAN_HEAD_FIT, side: 0.196 }
        : isGirl
          ? { ...HUMAN_HEAD_FIT, side: 0.186 }
          : HUMAN_HEAD_FIT;
  // Short sleeves show skin on the forearm; jackets and hoodies cover the whole arm
  const longSleeves = variant === 'boy-hoodie' || variant === 'boy-cardigan' || variant === 'girl-sporty';
  const upperArmLen = isGirl ? 0.15 : 0.17;
  const foreArmLen = isGirl ? 0.14 : 0.15;
  const elbowY = isGirl ? -0.225 : -0.25;

  return (
    <group
      ref={bodyRef}
      position={[0, isSeated ? seatHeight + 0.03 : standingHipY, 0]}
      scale={body.scale}
    >
      {/* Pelvis */}
      <RoundedBox position={[0, -0.01, 0]} args={[(isGirl ? 0.27 : 0.31) * bulk, 0.13, (isGirl ? 0.18 : 0.2) * bulk]} radius={0.05} smoothness={4} castShadow>
        <meshStandardMaterial color={pelvisColor} roughness={0.75} />
      </RoundedBox>

      {/* Skirt: a soft cone while standing, a lap blanket shape while seated */}
      {hasSkirt &&
        (isSeated ? (
          <RoundedBox
            position={[0, -0.005, skirt.hem * 0.52]}
            args={[skirt.hem * 1.5, 0.15, skirt.hem * 1.25 + 0.1]}
            radius={0.06}
            smoothness={4}
            castShadow
          >
            <meshStandardMaterial color={skirt.color} roughness={0.8} />
          </RoundedBox>
        ) : (
          <group>
            <mesh position={[0, (skirt.topY + skirt.hemY) / 2, 0]} castShadow>
              <cylinderGeometry args={[skirt.top, skirt.hem, skirt.topY - skirt.hemY, 24]} />
              <meshStandardMaterial color={skirt.color} roughness={0.8} />
            </mesh>
            {/* Rounded hem so the skirt does not end in a sharp edge */}
            <mesh position={[0, skirt.hemY, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[skirt.hem - 0.012, 0.014, 8, 28]} />
              <meshStandardMaterial
                color={variant === 'girl-dress' ? bottomColor : '#FFFDF9'}
                roughness={0.7}
              />
            </mesh>
          </group>
        ))}

      {/* Articulated legs (sole hits y=0 at hip height 0.78) */}
      {[
        { ref: leftThighRef, kneeRef: leftKneeRef, x: build.legX },
        { ref: rightThighRef, kneeRef: rightKneeRef, x: -build.legX }
      ].map((leg, idx) => (
        <group key={idx} ref={leg.ref} position={[leg.x, -0.04, 0]}>
          <mesh position={[0, -0.175, 0]} castShadow>
            <capsuleGeometry args={[build.legRadius[0], 0.23, 8, 14]} />
            <meshStandardMaterial color={thighColor} roughness={bareLegs ? 0.55 : 0.74} />
          </mesh>
          {variant === 'girl-sporty' && (
            <mesh position={[0, -0.085, 0]} castShadow>
              <capsuleGeometry args={[build.legRadius[0] + 0.012, 0.09, 8, 14]} />
              <meshStandardMaterial color={bottomColor} roughness={0.74} />
            </mesh>
          )}
          <group ref={leg.kneeRef} position={[0, -0.35, 0]}>
            {/* Slim legs get a slightly longer shin so the knee stays covered */}
            <mesh position={[0, isGirl ? -0.155 : -0.17, 0]} castShadow>
              <capsuleGeometry args={[build.legRadius[1], isGirl ? 0.26 : 0.23, 8, 14]} />
              <meshStandardMaterial color={thighColor} roughness={bareLegs ? 0.55 : 0.74} />
            </mesh>
            {bareLegs && (
              // Socks: ankle socks for the dress and sporty looks, knee socks for the school look
              <mesh position={[0, variant === 'girl-bob' ? -0.2 : -0.27, 0]}>
                <cylinderGeometry
                  args={[
                    build.legRadius[1] + 0.006,
                    build.legRadius[1] + 0.004,
                    variant === 'girl-bob' ? 0.22 : 0.08,
                    14
                  ]}
                />
                <meshStandardMaterial color="#FFFDF9" roughness={0.8} />
              </mesh>
            )}
            <RoundedBox
              position={[0, -0.355, 0.035]}
              args={isGirl ? [0.088, 0.066, 0.158] : [0.1, 0.07, 0.175]}
              radius={0.024}
              smoothness={3}
              castShadow
            >
              <meshStandardMaterial color={shoeColor} roughness={0.48} />
            </RoundedBox>
          </group>
        </group>
      ))}

      {/* Upper Torso */}
      <group ref={torsoRef} position={[0, 0.03, 0]}>
        <RoundedBox position={[0, torsoY, 0]} args={[torsoW, torsoH, torsoD]} radius={0.075} smoothness={4} castShadow>
          <meshStandardMaterial color={shirtColor} roughness={0.76} />
        </RoundedBox>

        {variant === 'boy-hoodie' && (
          <>
            <RoundedBox position={[0, 0.39, -(torsoD / 2 - 0.015)]} rotation={[-0.35, 0, 0]} args={[0.24, 0.12, 0.14]} radius={0.04} smoothness={3}>
              <meshStandardMaterial color={shirtColor} roughness={0.82} />
            </RoundedBox>
            <RoundedBox position={[0, 0.09, torsoD / 2 - 0.01]} args={[0.2, 0.11, 0.04]} radius={0.025} smoothness={3}>
              <meshStandardMaterial color={shirtColor} roughness={0.85} />
            </RoundedBox>
          </>
        )}

        {variant === 'boy-cardigan' && (
          <RoundedBox position={[0, 0.27, torsoD / 2 - 0.017]} args={[0.1, 0.26, 0.04]} radius={0.02} smoothness={3}>
            <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
          </RoundedBox>
        )}

        {variant === 'girl-dress' && (
          <>
            {/* Waist sash + round collar */}
            <RoundedBox position={[0, 0.065, 0]} args={[torsoW * 1.03, 0.05, torsoD * 1.06]} radius={0.02} smoothness={3}>
              <meshStandardMaterial color={bottomColor} roughness={0.7} />
            </RoundedBox>
            <mesh position={[0, torsoH - 0.012, 0.01]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.85, 1]}>
              <torusGeometry args={[0.075, 0.02, 8, 20]} />
              <meshStandardMaterial color="#FFFDF9" roughness={0.7} />
            </mesh>
          </>
        )}

        {variant === 'girl-sporty' && (
          <>
            {/* Zip line + hem band of the track jacket */}
            <mesh position={[0, torsoY + 0.02, torsoD / 2 + 0.002]}>
              <boxGeometry args={[0.014, torsoH * 0.8, 0.006]} />
              <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
            </mesh>
            <RoundedBox position={[0, 0.03, 0]} args={[torsoW * 1.03, 0.05, torsoD * 1.06]} radius={0.02} smoothness={3}>
              <meshStandardMaterial color="#FFFDF9" roughness={0.7} />
            </RoundedBox>
          </>
        )}

        {variant === 'girl-bob' && (
          <>
            {/* School collar + little bow */}
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.05, torsoH - 0.045, torsoD / 2 + 0.004]}
                rotation={[0, 0, side * 0.6]}
              >
                <boxGeometry args={[0.085, 0.05, 0.014]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.7} />
              </mesh>
            ))}
            <mesh position={[0, torsoH - 0.085, torsoD / 2 + 0.014]} scale={[1.5, 1, 0.6]}>
              <sphereGeometry args={[0.02, 10, 10]} />
              <meshStandardMaterial color={bottomColor} roughness={0.5} />
            </mesh>
          </>
        )}

        <OutfitOverlay outfit={outfit} torso={torsoFit} accentColor={shirtColor} />

        {/* Back Gear */}
        <group position={[0, torsoY + 0.03, -(torsoD / 2 - 0.085)]}>
          <BackWearable backGear={backGear} accentColor={shirtColor} scale={1} />
        </group>

        {/* Neck & Head */}
        <mesh position={[0, torsoH + 0.03, 0]}>
          <cylinderGeometry args={[isGirl ? 0.038 : 0.044, isGirl ? 0.044 : 0.05, 0.08, 12]} />
          <meshStandardMaterial color={skinColor} roughness={0.52} />
        </mesh>
        <group ref={headRef} position={[0, build.headY, 0]}>
          <HumanHead
            variant={variant}
            hairColor={hairColor}
            skinColor={skinColor}
            eyeColor={eyeColor}
            shirtColor={shirtColor}
            hatOn={hatOn}
          />
          <HeadWearable accessory={accessory} accentColor={shirtColor} fit={headFit} />
        </group>

        {/* Arms */}
        {[
          { ref: leftShoulderRef, elbowRef: leftElbowRef, x: shoulderX },
          { ref: rightShoulderRef, elbowRef: rightElbowRef, x: -shoulderX }
        ].map((arm, idx) => (
          <group key={idx} ref={arm.ref} position={[arm.x, shoulderY, 0]}>
            <mesh position={[0, -upperArmLen / 2 - 0.04, 0]} castShadow>
              <capsuleGeometry args={[build.armRadius[0], upperArmLen, 8, 12]} />
              <meshStandardMaterial color={shirtColor} roughness={0.75} />
            </mesh>
            <group ref={arm.elbowRef} position={[0, elbowY, 0]}>
              <mesh position={[0, -foreArmLen / 2 - 0.035, 0]} castShadow>
                <capsuleGeometry args={[build.armRadius[1], foreArmLen, 8, 12]} />
                <meshStandardMaterial
                  color={longSleeves ? shirtColor : skinColor}
                  roughness={longSleeves ? 0.75 : 0.55}
                />
              </mesh>
              <mesh position={[0, -foreArmLen - 0.07, 0]}>
                <sphereGeometry args={[isGirl ? 0.035 : 0.04, 10, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.55} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}
