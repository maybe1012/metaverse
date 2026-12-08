import { forwardRef, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';

export type PatronStylePreset = 'boy-hoodie' | 'bob-cardigan' | 'bun-headphones' | 'beret-artist';

export interface DistinctPatronPersona {
  name: string;
  preset: PatronStylePreset;
  topColor: string;
  bottomColor: string;
  hairColor: string;
  skinColor: string;
  shoeColor: string;
  heightScale?: number;
}

interface DistinctCafePatronProps {
  persona: DistinctPatronPersona;
  position?: [number, number, number];
  rotationY?: number;
  isMovingRef?: React.MutableRefObject<boolean>;
  poseMode: 'stand' | 'study-seated';
  studyPhase: 'auto' | 'sipping';
  phaseOffset?: number;
  speechBubble?: string;
  labelText: string;
  holdingCup?: boolean;
  hideLabels?: boolean;
}

function smoothWindow(t: number, start: number, end: number, ramp = 0.8): number {
  if (t <= start || t >= end) return 0;
  return Math.min(Math.min(1, (t - start) / ramp), Math.min(1, (end - t) / ramp));
}

function Glasses({ frameColor = '#1E293B', round = false }: { frameColor?: string; round?: boolean }) {
  return (
    <group position={[0, 0.01, 0.165]}>
      {[-0.055, 0.055].map((gx) => (
        <mesh key={gx} position={[gx, 0, 0]}>
          {round ? (
            <torusGeometry args={[0.036, 0.006, 8, 18]} />
          ) : (
            <boxGeometry args={[0.078, 0.048, 0.012]} />
          )}
          <meshStandardMaterial color={frameColor} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.006, 0]}>
        <boxGeometry args={[0.036, 0.008, 0.01]} />
        <meshStandardMaterial color={frameColor} metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

function PatronHairAndHead({ persona }: { persona: DistinctPatronPersona }) {
  const { preset, hairColor, skinColor } = persona;
  return (
    <group>
      {/* Head */}
      <mesh castShadow>
        <sphereGeometry args={[0.165, 20, 20]} />
        <meshStandardMaterial color={skinColor} roughness={0.55} />
      </mesh>
      {/* Subtle Eyes facing +Z */}
      {[-0.052, 0.052].map((ex) => (
        <mesh key={ex} position={[ex, 0.015, 0.148]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <meshStandardMaterial color="#1E293B" roughness={0.2} />
        </mesh>
      ))}

      {preset === 'boy-hoodie' && (
        <>
          {/* Short Textured Crop Hair */}
          <mesh position={[0, 0.045, -0.015]} castShadow>
            <sphereGeometry args={[0.172, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color={hairColor} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.095, 0.085]} rotation={[0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.2, 0.065, 0.11]} />
            <meshStandardMaterial color={hairColor} roughness={0.75} />
          </mesh>
          <Glasses frameColor="#18181B" />
        </>
      )}

      {preset === 'bob-cardigan' && (
        <>
          {/* Chin-length Bob Cut */}
          <mesh position={[0, 0.04, -0.01]} castShadow>
            <sphereGeometry args={[0.178, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          {[-0.135, 0.135].map((hx) => (
            <mesh key={hx} position={[hx, -0.035, -0.02]} castShadow>
              <boxGeometry args={[0.065, 0.22, 0.17]} />
              <meshStandardMaterial color={hairColor} roughness={0.68} />
            </mesh>
          ))}
          <mesh position={[0, -0.045, -0.12]} castShadow>
            <boxGeometry args={[0.26, 0.22, 0.08]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          {/* Side Star Pin */}
          <mesh position={[0.12, 0.09, 0.11]}>
            <octahedronGeometry args={[0.024, 0]} />
            <meshStandardMaterial color="#FDE68A" emissive="#FBBF24" emissiveIntensity={0.4} />
          </mesh>
        </>
      )}

      {preset === 'bun-headphones' && (
        <>
          {/* Tied Hair + High Messy Top Bun */}
          <mesh position={[0, 0.04, -0.015]} castShadow>
            <sphereGeometry args={[0.174, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color={hairColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.2, -0.045]} castShadow>
            <sphereGeometry args={[0.082, 14, 14]} />
            <meshStandardMaterial color={hairColor} roughness={0.72} />
          </mesh>
          {/* Cozy Over-Ear Headphones */}
          <mesh position={[0, 0.165, 0]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.172, 0.016, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.35} />
          </mesh>
          {[-0.175, 0.175].map((cx) => (
            <mesh key={cx} position={[cx, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.048, 0.048, 0.036, 14]} />
              <meshStandardMaterial color="#6EE7B7" roughness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {preset === 'beret-artist' && (
        <>
          {/* Long Wavy Hair + Artist Beret + Round Glasses */}
          <mesh position={[0, 0.04, -0.015]} castShadow>
            <sphereGeometry args={[0.175, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          <mesh position={[0, -0.1, -0.1]} castShadow>
            <boxGeometry args={[0.31, 0.34, 0.12]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          <group position={[-0.03, 0.155, -0.02]} rotation={[0.1, 0, 0.22]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.165, 0.145, 0.065, 18]} />
              <meshStandardMaterial color="#7C5840" roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.03, 8]} />
              <meshStandardMaterial color="#5C4033" />
            </mesh>
          </group>
          <Glasses frameColor="#D97706" round />
        </>
      )}
    </group>
  );
}

/**
 * Distinct, sculpted study-cafe NPC patron with articulated seated studying, writing,
 * daydreaming, tea-sipping, and standing/walking limb animation.
 */
export const DistinctCafePatron = forwardRef<Group, DistinctCafePatronProps>(
  function DistinctCafePatron(
    {
      persona,
      position = [0, 0, 0],
      rotationY = 0,
      isMovingRef,
      poseMode,
      studyPhase,
      phaseOffset = 0,
      speechBubble,
      labelText,
      holdingCup = false,
      hideLabels = false
    },
    forwardedRef
  ) {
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

    const scale = persona.heightScale ?? 1;
    const isSeated = poseMode === 'study-seated';

    useFrame(({ clock }) => {
      const t = clock.getElapsedTime();
      const moving = !isSeated && Boolean(isMovingRef?.current);

      if (bodyRef.current) {
        bodyRef.current.position.y = isSeated ? 0.47 : moving ? Math.abs(Math.sin(t * 7.5)) * 0.025 : 0.86;
        if (!isSeated) {
          bodyRef.current.position.y = 0.86 + (moving ? Math.abs(Math.sin(t * 7.5)) * 0.025 : 0);
        }
      }

      if (isSeated) {
        const cycle = (t + phaseOffset) % 24;
        const writeW =
          studyPhase === 'sipping' ? 0 : smoothWindow(cycle, 2.5, 13.0, 0.9);
        const daydreamW =
          studyPhase === 'sipping' ? 0 : smoothWindow(cycle, 13.2, 18.6, 1.0);
        const sipW =
          studyPhase === 'sipping' ? 1 : smoothWindow(cycle, 18.8, 23.2, 0.9);

        // Seated legs cleanly forward + knees straight down
        if (leftThighRef.current && rightThighRef.current) {
          leftThighRef.current.rotation.set(-Math.PI * 0.47, 0, 0);
          rightThighRef.current.rotation.set(-Math.PI * 0.47, 0, 0);
        }
        if (leftKneeRef.current && rightKneeRef.current) {
          leftKneeRef.current.rotation.set(Math.PI * 0.47, 0, 0);
          rightKneeRef.current.rotation.set(Math.PI * 0.47, 0, 0);
        }

        // Torso gentle forward reading lean
        if (torsoRef.current) {
          torsoRef.current.rotation.set(0.18 - daydreamW * 0.14 - sipW * 0.1, 0, 0);
        }

        // Head reading / daydream scanning / sipping tilt
        if (headRef.current) {
          const readNod = Math.sin(t * 1.45 + phaseOffset) * 0.06 * (1 - daydreamW);
          const meadowScan = Math.sin(t * 0.85 + phaseOffset) * 0.36 * daydreamW;
          headRef.current.rotation.set(
            0.24 - daydreamW * 0.32 - sipW * 0.16,
            readNod + meadowScan,
            daydreamW * 0.08
          );
        }

        // Left arm resting on book over desk
        if (leftShoulderRef.current && leftElbowRef.current) {
          leftShoulderRef.current.rotation.set(-1.12, 0.14, 0.08);
          leftElbowRef.current.rotation.set(-0.46, -0.18, 0);
        }

        // Right arm writing strokes OR lifting cup to sip
        if (rightShoulderRef.current && rightElbowRef.current) {
          const stroke = writeW * Math.sin(t * 7.4) * 0.06;
          const reach = writeW * Math.cos(t * 4.1) * 0.04;
          rightShoulderRef.current.rotation.set(-1.12 - reach - sipW * 0.25, -0.14, -0.08);
          rightElbowRef.current.rotation.set(-0.46 + stroke - sipW * 0.72, 0.18, 0);
        }
      } else {
        // Standing / Walking cycle
        const walkPhase = t * 7.5;
        const legSwing = moving ? Math.sin(walkPhase) * 0.48 : 0;
        const armSwing = moving ? Math.sin(walkPhase) * 0.36 : 0;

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
          leftShoulderRef.current.rotation.set(-armSwing, 0, 0.08);
          leftElbowRef.current.rotation.set(-0.15, 0, 0);
        }
        if (rightShoulderRef.current && rightElbowRef.current) {
          const cupHold = holdingCup ? -0.75 : armSwing;
          rightShoulderRef.current.rotation.set(cupHold, 0, -0.08);
          rightElbowRef.current.rotation.set(holdingCup ? -0.75 : -0.15, 0, 0);
        }
      }
    });

    return (
      <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
        <group ref={bodyRef} position={[0, isSeated ? 0.47 : 0.86, 0]} scale={scale}>
          {/* Pelvis / Skirt or Slacks Hips */}
          <mesh position={[0, -0.02, 0]} castShadow>
            <boxGeometry args={[0.31, 0.14, 0.2]} />
            <meshStandardMaterial color={persona.bottomColor} roughness={0.75} />
          </mesh>

          {persona.preset === 'bob-cardigan' && (
            <mesh position={[0, -0.12, 0]} castShadow>
              <cylinderGeometry args={[0.17, 0.24, 0.24, 16]} />
              <meshStandardMaterial color={persona.bottomColor} roughness={0.78} />
            </mesh>
          )}

          {/* Left Leg */}
          <group ref={leftThighRef} position={[0.095, -0.05, 0]}>
            <mesh position={[0, -0.19, 0]} castShadow>
              <capsuleGeometry args={[0.068, 0.26, 6, 12]} />
              <meshStandardMaterial
                color={persona.preset === 'bob-cardigan' ? persona.skinColor : persona.bottomColor}
                roughness={0.72}
              />
            </mesh>
            <group ref={leftKneeRef} position={[0, -0.39, 0]}>
              <mesh position={[0, -0.19, 0]} castShadow>
                <capsuleGeometry args={[0.056, 0.26, 6, 12]} />
                <meshStandardMaterial
                  color={persona.preset === 'bob-cardigan' ? persona.skinColor : persona.bottomColor}
                  roughness={0.72}
                />
              </mesh>
              <mesh position={[0, -0.4, 0.04]} castShadow>
                <boxGeometry args={[0.1, 0.08, 0.18]} />
                <meshStandardMaterial color={persona.shoeColor} roughness={0.55} />
              </mesh>
            </group>
          </group>

          {/* Right Leg */}
          <group ref={rightThighRef} position={[-0.095, -0.05, 0]}>
            <mesh position={[0, -0.19, 0]} castShadow>
              <capsuleGeometry args={[0.068, 0.26, 6, 12]} />
              <meshStandardMaterial
                color={persona.preset === 'bob-cardigan' ? persona.skinColor : persona.bottomColor}
                roughness={0.72}
              />
            </mesh>
            <group ref={rightKneeRef} position={[0, -0.39, 0]}>
              <mesh position={[0, -0.19, 0]} castShadow>
                <capsuleGeometry args={[0.056, 0.26, 6, 12]} />
                <meshStandardMaterial
                  color={persona.preset === 'bob-cardigan' ? persona.skinColor : persona.bottomColor}
                  roughness={0.72}
                />
              </mesh>
              <mesh position={[0, -0.4, 0.04]} castShadow>
                <boxGeometry args={[0.1, 0.08, 0.18]} />
                <meshStandardMaterial color={persona.shoeColor} roughness={0.55} />
              </mesh>
            </group>
          </group>

          {/* Articulated Upper Torso */}
          <group ref={torsoRef} position={[0, 0.03, 0]}>
            <mesh position={[0, 0.22, 0]} castShadow>
              <boxGeometry
                args={[persona.preset === 'boy-hoodie' ? 0.38 : 0.33, 0.44, 0.21]}
              />
              <meshStandardMaterial color={persona.topColor} roughness={0.76} />
            </mesh>
            {persona.preset === 'boy-hoodie' && (
              <mesh position={[0, 0.42, -0.1]} rotation={[-0.35, 0, 0]}>
                <boxGeometry args={[0.24, 0.12, 0.14]} />
                <meshStandardMaterial color={persona.topColor} roughness={0.8} />
              </mesh>
            )}
            {persona.preset === 'bob-cardigan' && (
              <mesh position={[0, 0.42, 0.07]}>
                <boxGeometry args={[0.14, 0.08, 0.08]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
              </mesh>
            )}

            {/* Neck & Distinct Head */}
            <mesh position={[0, 0.46, 0]}>
              <cylinderGeometry args={[0.045, 0.05, 0.08, 10]} />
              <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
            </mesh>
            <group ref={headRef} position={[0, 0.62, 0]}>
              <PatronHairAndHead persona={persona} />
            </group>

            {/* Left Arm */}
            <group ref={leftShoulderRef} position={[0.22, 0.39, 0]}>
              <mesh position={[0, -0.13, 0]} castShadow>
                <capsuleGeometry args={[0.052, 0.18, 6, 10]} />
                <meshStandardMaterial color={persona.topColor} roughness={0.75} />
              </mesh>
              <group ref={leftElbowRef} position={[0, -0.26, 0]}>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <capsuleGeometry args={[0.044, 0.16, 6, 10]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, -0.24, 0]}>
                  <sphereGeometry args={[0.042, 10, 10]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
              </group>
            </group>

            {/* Right Arm + Cup when sipping/holding */}
            <group ref={rightShoulderRef} position={[-0.22, 0.39, 0]}>
              <mesh position={[0, -0.13, 0]} castShadow>
                <capsuleGeometry args={[0.052, 0.18, 6, 10]} />
                <meshStandardMaterial color={persona.topColor} roughness={0.75} />
              </mesh>
              <group ref={rightElbowRef} position={[0, -0.26, 0]}>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <capsuleGeometry args={[0.044, 0.16, 6, 10]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, -0.24, 0]}>
                  <sphereGeometry args={[0.042, 10, 10]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
                {holdingCup && (
                  <mesh position={[0, -0.25, 0.06]} castShadow>
                    <cylinderGeometry args={[0.042, 0.035, 0.1, 12]} />
                    <meshStandardMaterial color="#FFFDF9" roughness={0.3} />
                  </mesh>
                )}
              </group>
            </group>
          </group>
        </group>

        {/* Compact Label */}
        {!hideLabels && (
          <Html position={[0, isSeated ? 1.52 : 1.98, 0]} center zIndexRange={[5, 0]}>
            <div className="pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap">
              {speechBubble && (
                <span className="rounded-xl border border-white/25 bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-medium text-white shadow backdrop-blur-md">
                  {speechBubble}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-white shadow backdrop-blur-md">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: persona.topColor }}
                />
                {labelText}
              </span>
            </div>
          </Html>
        )}
      </group>
    );
  }
);
