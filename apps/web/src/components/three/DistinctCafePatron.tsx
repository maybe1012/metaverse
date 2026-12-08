import { forwardRef, useRef } from 'react';
import { Html, RoundedBox } from '@react-three/drei';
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
  seatHeight?: number;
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
    <group position={[0, 0.012, 0.162]}>
      {[-0.052, 0.052].map((gx) => (
        <mesh key={gx} position={[gx, 0, 0]}>
          {round ? (
            <torusGeometry args={[0.034, 0.0055, 10, 20]} />
          ) : (
            <torusGeometry args={[0.036, 0.0055, 8, 4]} />
          )}
          <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.008, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.038, 8]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.28} />
      </mesh>
    </group>
  );
}

function PatronHairAndHead({ persona }: { persona: DistinctPatronPersona }) {
  const { preset, hairColor, skinColor } = persona;
  return (
    <group>
      {/* Head */}
      <mesh castShadow scale={[0.96, 1.04, 0.98]}>
        <sphereGeometry args={[0.162, 24, 24]} />
        <meshStandardMaterial color={skinColor} roughness={0.52} />
      </mesh>
      {/* Soft Cheek Blush */}
      {preset !== 'boy-hoodie' &&
        [-0.078, 0.078].map((bx) => (
          <mesh key={bx} position={[bx, -0.025, 0.132]}>
            <sphereGeometry args={[0.024, 10, 10]} />
            <meshStandardMaterial color="#FCA5A5" roughness={0.8} transparent opacity={0.45} />
          </mesh>
        ))}
      {/* Eyes facing +Z */}
      {[-0.05, 0.05].map((ex) => (
        <group key={ex} position={[ex, 0.014, 0.146]}>
          <mesh>
            <sphereGeometry args={[0.016, 10, 10]} />
            <meshStandardMaterial color="#1E293B" roughness={0.18} />
          </mesh>
          <mesh position={[0.005, 0.006, 0.012]}>
            <sphereGeometry args={[0.005, 6, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      ))}

      {preset === 'boy-hoodie' && (
        <>
          <mesh position={[0, 0.048, -0.015]} castShadow>
            <sphereGeometry args={[0.172, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color={hairColor} roughness={0.78} />
          </mesh>
          {/* Textured soft front hair locks */}
          {[-0.06, 0, 0.06].map((fx, i) => (
            <mesh
              key={i}
              position={[fx, 0.105, 0.105]}
              rotation={[0.45, fx * 1.4, -fx * 0.8]}
              castShadow
            >
              <capsuleGeometry args={[0.032, 0.075, 6, 10]} />
              <meshStandardMaterial color={hairColor} roughness={0.78} />
            </mesh>
          ))}
          <Glasses frameColor="#18181B" />
        </>
      )}

      {preset === 'bob-cardigan' && (
        <>
          <mesh position={[0, 0.042, -0.012]} castShadow>
            <sphereGeometry args={[0.178, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          {/* Curved Cheek-Framing Bob Locks */}
          {[-0.135, 0.135].map((hx) => (
            <mesh key={hx} position={[hx, -0.045, -0.02]} rotation={[0.05, 0, hx * -0.45]} castShadow>
              <capsuleGeometry args={[0.052, 0.14, 8, 12]} />
              <meshStandardMaterial color={hairColor} roughness={0.68} />
            </mesh>
          ))}
          <mesh position={[0, -0.04, -0.105]} rotation={[0.14, 0, 0]} castShadow>
            <cylinderGeometry args={[0.155, 0.185, 0.22, 18]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          <mesh position={[0.12, 0.085, 0.115]}>
            <octahedronGeometry args={[0.022, 0]} />
            <meshStandardMaterial color="#FDE68A" emissive="#FBBF24" emissiveIntensity={0.35} />
          </mesh>
        </>
      )}

      {preset === 'bun-headphones' && (
        <>
          <mesh position={[0, 0.04, -0.015]} castShadow>
            <sphereGeometry args={[0.174, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color={hairColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.205, -0.05]} castShadow>
            <sphereGeometry args={[0.082, 16, 16]} />
            <meshStandardMaterial color={hairColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.165, 0]}>
            <torusGeometry args={[0.174, 0.016, 10, 26, Math.PI]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.32} metalness={0.2} />
          </mesh>
          {[-0.176, 0.176].map((cx) => (
            <mesh key={cx} position={[cx, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.05, 0.05, 0.038, 16]} />
              <meshStandardMaterial color="#6EE7B7" roughness={0.38} />
            </mesh>
          ))}
        </>
      )}

      {preset === 'beret-artist' && (
        <>
          <mesh position={[0, 0.04, -0.015]} castShadow>
            <sphereGeometry args={[0.175, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color={hairColor} roughness={0.68} />
          </mesh>
          {/* Flowing Curved Back Hair Waves */}
          {[-0.09, 0, 0.09].map((wx) => (
            <mesh key={wx} position={[wx, -0.09, -0.105]} rotation={[0.12, 0, wx * 0.4]} castShadow>
              <capsuleGeometry args={[0.065, 0.22, 8, 12]} />
              <meshStandardMaterial color={hairColor} roughness={0.68} />
            </mesh>
          ))}
          {/* Sculpted Wool Beret */}
          <group position={[-0.03, 0.15, -0.02]} rotation={[0.1, 0, 0.22]}>
            <mesh scale={[1.1, 0.42, 1.1]} castShadow>
              <sphereGeometry args={[0.165, 20, 14]} />
              <meshStandardMaterial color="#7C5840" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.075, 0]}>
              <cylinderGeometry args={[0.01, 0.012, 0.03, 8]} />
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
      seatHeight = 0.48,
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
        bodyRef.current.position.y = isSeated
          ? seatHeight
          : 0.86 + (moving ? Math.abs(Math.sin(t * 7.5)) * 0.024 : 0);
      }

      if (isSeated) {
        const cycle = (t + phaseOffset) % 24;
        const writeW = studyPhase === 'sipping' ? 0 : smoothWindow(cycle, 2.5, 13.0, 0.9);
        const daydreamW = studyPhase === 'sipping' ? 0 : smoothWindow(cycle, 13.2, 18.6, 1.0);
        const sipW = studyPhase === 'sipping' ? 1 : smoothWindow(cycle, 18.8, 23.2, 0.9);

        if (leftThighRef.current && rightThighRef.current) {
          leftThighRef.current.rotation.set(-Math.PI * 0.47, 0, 0);
          rightThighRef.current.rotation.set(-Math.PI * 0.47, 0, 0);
        }
        if (leftKneeRef.current && rightKneeRef.current) {
          leftKneeRef.current.rotation.set(Math.PI * 0.47, 0, 0);
          rightKneeRef.current.rotation.set(Math.PI * 0.47, 0, 0);
        }

        if (torsoRef.current) {
          torsoRef.current.rotation.set(0.16 - daydreamW * 0.12 - sipW * 0.08, 0, 0);
        }

        if (headRef.current) {
          const readNod = Math.sin(t * 1.45 + phaseOffset) * 0.06 * (1 - daydreamW);
          const meadowScan = Math.sin(t * 0.85 + phaseOffset) * 0.36 * daydreamW;
          headRef.current.rotation.set(
            0.24 - daydreamW * 0.32 - sipW * 0.16,
            readNod + meadowScan,
            daydreamW * 0.08
          );
        }

        if (leftShoulderRef.current && leftElbowRef.current) {
          leftShoulderRef.current.rotation.set(-1.14, 0.14, 0.08);
          leftElbowRef.current.rotation.set(-0.44, -0.18, 0);
        }

        if (rightShoulderRef.current && rightElbowRef.current) {
          const stroke = writeW * Math.sin(t * 7.4) * 0.06;
          const reach = writeW * Math.cos(t * 4.1) * 0.04;
          rightShoulderRef.current.rotation.set(-1.14 - reach - sipW * 0.25, -0.14, -0.08);
          rightElbowRef.current.rotation.set(-0.44 + stroke - sipW * 0.72, 0.18, 0);
        }
      } else {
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

    const legColor = persona.preset === 'bob-cardigan' ? persona.skinColor : persona.bottomColor;

    return (
      <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
        <group ref={bodyRef} position={[0, isSeated ? 0.48 : 0.86, 0]} scale={scale}>
          {/* Sculpted Pelvis / Skirt */}
          <RoundedBox position={[0, -0.01, 0]} args={[0.31, 0.14, 0.2]} radius={0.05} smoothness={4} castShadow>
            <meshStandardMaterial color={persona.bottomColor} roughness={0.75} />
          </RoundedBox>

          {persona.preset === 'bob-cardigan' && (
            <mesh position={[0, -0.12, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.24, 0.24, 20]} />
              <meshStandardMaterial color={persona.bottomColor} roughness={0.78} />
            </mesh>
          )}

          {/* Left & Right Articulated Legs */}
          {[
            { ref: leftThighRef, kneeRef: leftKneeRef, x: 0.092 },
            { ref: rightThighRef, kneeRef: rightKneeRef, x: -0.092 }
          ].map((leg, idx) => (
            <group key={idx} ref={leg.ref} position={[leg.x, -0.05, 0]}>
              <mesh position={[0, -0.19, 0]} castShadow>
                <capsuleGeometry args={[0.066, 0.26, 8, 14]} />
                <meshStandardMaterial color={legColor} roughness={0.72} />
              </mesh>
              <group ref={leg.kneeRef} position={[0, -0.39, 0]}>
                <mesh position={[0, -0.19, 0]} castShadow>
                  <capsuleGeometry args={[0.054, 0.26, 8, 14]} />
                  <meshStandardMaterial color={legColor} roughness={0.72} />
                </mesh>
                {/* Rounded Sneaker */}
                <RoundedBox
                  position={[0, -0.4, 0.035]}
                  args={[0.1, 0.075, 0.175]}
                  radius={0.025}
                  smoothness={3}
                  castShadow
                >
                  <meshStandardMaterial color={persona.shoeColor} roughness={0.5} />
                </RoundedBox>
              </group>
            </group>
          ))}

          {/* Sculpted Rounded Upper Torso */}
          <group ref={torsoRef} position={[0, 0.03, 0]}>
            <RoundedBox
              position={[0, 0.22, 0]}
              args={[persona.preset === 'boy-hoodie' ? 0.37 : 0.32, 0.43, 0.21]}
              radius={0.075}
              smoothness={4}
              castShadow
            >
              <meshStandardMaterial color={persona.topColor} roughness={0.78} />
            </RoundedBox>

            {persona.preset === 'boy-hoodie' && (
              <RoundedBox
                position={[0, 0.41, -0.09]}
                rotation={[-0.35, 0, 0]}
                args={[0.24, 0.12, 0.14]}
                radius={0.04}
                smoothness={3}
              >
                <meshStandardMaterial color={persona.topColor} roughness={0.82} />
              </RoundedBox>
            )}
            {persona.preset === 'bob-cardigan' && (
              <RoundedBox position={[0, 0.41, 0.06]} args={[0.13, 0.07, 0.08]} radius={0.02} smoothness={3}>
                <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
              </RoundedBox>
            )}

            {/* Neck & Distinct Head */}
            <mesh position={[0, 0.46, 0]}>
              <cylinderGeometry args={[0.044, 0.05, 0.08, 12]} />
              <meshStandardMaterial color={persona.skinColor} roughness={0.52} />
            </mesh>
            <group ref={headRef} position={[0, 0.62, 0]}>
              <PatronHairAndHead persona={persona} />
            </group>

            {/* Left Arm */}
            <group ref={leftShoulderRef} position={[0.215, 0.39, 0]}>
              <mesh position={[0, -0.13, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.18, 8, 12]} />
                <meshStandardMaterial color={persona.topColor} roughness={0.75} />
              </mesh>
              <group ref={leftElbowRef} position={[0, -0.26, 0]}>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <capsuleGeometry args={[0.042, 0.16, 8, 12]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, -0.24, 0]}>
                  <sphereGeometry args={[0.04, 10, 10]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
              </group>
            </group>

            {/* Right Arm + Porcelain Mug */}
            <group ref={rightShoulderRef} position={[-0.215, 0.39, 0]}>
              <mesh position={[0, -0.13, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.18, 8, 12]} />
                <meshStandardMaterial color={persona.topColor} roughness={0.75} />
              </mesh>
              <group ref={rightElbowRef} position={[0, -0.26, 0]}>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <capsuleGeometry args={[0.042, 0.16, 8, 12]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, -0.24, 0]}>
                  <sphereGeometry args={[0.04, 10, 10]} />
                  <meshStandardMaterial color={persona.skinColor} roughness={0.55} />
                </mesh>
                {holdingCup && (
                  <mesh position={[0, -0.25, 0.06]} castShadow>
                    <cylinderGeometry args={[0.042, 0.034, 0.095, 14]} />
                    <meshStandardMaterial color="#FFFDF9" roughness={0.3} />
                  </mesh>
                )}
              </group>
            </group>
          </group>
        </group>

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
