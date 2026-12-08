import { Suspense, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox, Sparkles, useGLTF } from '@react-three/drei';
import { BackSide, DoubleSide, type Group } from 'three';
import { ClampedOrbitControls } from './ClampedOrbitControls';
import {
  DistinctCafePatron,
  type DistinctPatronPersona
} from './DistinctCafePatron';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import { usePbrTextureSet } from './usePbrMaterialProps';
import type { RemotePlayer } from '../../lib/useTownMultiplayer';
import {
  evaluateCoStudierSchedule,
  type CoStudierActivity,
  type CoStudierWaypointConfig
} from '../../world/studySchedule';

interface StudyCafeInteriorProps {
  profile: AvatarProfile;
  remotePlayers: RemotePlayer[];
  isStudying: boolean;
  hideLabels?: boolean;
}

type DeskVariant = 'window-studio' | 'focus-booth' | 'trestle-oak' | 'steel-walnut' | 'marble-round';
type ChairVariant = 'swivel' | 'oak-four-leg' | 'bistro-metal' | 'walnut-armchair';

interface CoStudierSeed {
  id: string;
  name: string;
  task: string;
  persona: DistinctPatronPersona;
  deskPos: [number, number, number];
  deskVariant: DeskVariant;
  chairVariant: ChairVariant;
  schedule: CoStudierWaypointConfig;
}

const LIVING_COSTUDIERS: CoStudierSeed[] = [
  {
    id: 'npc-minji',
    name: '민지',
    task: '💻 에세이 정리',
    persona: {
      name: '민지',
      preset: 'bun-headphones',
      topColor: '#81C7B0',
      bottomColor: '#3B526B',
      hairColor: '#3B2822',
      skinColor: '#F7D8C6',
      shoeColor: '#FFFDF9',
      heightScale: 0.98
    },
    deskPos: [-3.3, 0, -1.7],
    deskVariant: 'focus-booth',
    chairVariant: 'walnut-armchair',
    schedule: {
      seatPos: [-3.3, -1.0],
      aislePos: [-1.8, -0.3],
      doorPos: [0, 4.4],
      breakPos: [-1.6, 5.8],
      phaseOffset: 0,
      breakLabel: '🌿 초원 바람 쐬는 중'
    }
  },
  {
    id: 'npc-seoyeon',
    name: '서연',
    task: '📖 영어 리딩',
    persona: {
      name: '서연',
      preset: 'bob-cardigan',
      topColor: '#FDE2E8',
      bottomColor: '#7C5840',
      hairColor: '#5B3D32',
      skinColor: '#FCE0CE',
      shoeColor: '#4A3B32',
      heightScale: 0.96
    },
    deskPos: [3.3, 0, -1.7],
    deskVariant: 'trestle-oak',
    chairVariant: 'oak-four-leg',
    schedule: {
      seatPos: [3.3, -1.0],
      aislePos: [2.0, -0.9],
      doorPos: [3.8, -2.1],
      breakPos: [4.6, -2.5],
      phaseOffset: 11,
      breakLabel: '☕ 따뜻한 차 마시는 중'
    }
  },
  {
    id: 'npc-jihoon',
    name: '지훈',
    task: '✍️ 코딩 & 자격증',
    persona: {
      name: '지훈',
      preset: 'boy-hoodie',
      topColor: '#475569',
      bottomColor: '#D6C4A8',
      hairColor: '#1E293B',
      skinColor: '#F3D0BC',
      shoeColor: '#E2E8F0',
      heightScale: 1.04
    },
    deskPos: [-3.3, 0, 1.8],
    deskVariant: 'steel-walnut',
    chairVariant: 'swivel',
    schedule: {
      seatPos: [-3.3, 2.5],
      aislePos: [-1.7, 2.8],
      doorPos: [0, 4.4],
      breakPos: [1.7, 5.8],
      phaseOffset: 22,
      breakLabel: '🌿 잠깐 산책 휴식'
    }
  },
  {
    id: 'npc-yujin',
    name: '유진',
    task: '🎨 디자인 스케치',
    persona: {
      name: '유진',
      preset: 'beret-artist',
      topColor: '#C4B5FD',
      bottomColor: '#334155',
      hairColor: '#6D4C3D',
      skinColor: '#F9DAC8',
      shoeColor: '#4A3B32',
      heightScale: 1.0
    },
    deskPos: [3.3, 0, 1.8],
    deskVariant: 'marble-round',
    chairVariant: 'bistro-metal',
    schedule: {
      seatPos: [3.3, 2.5],
      aislePos: [1.8, 2.2],
      doorPos: [3.8, -0.8],
      breakPos: [4.8, -2.1],
      phaseOffset: 33,
      breakLabel: '🍵 허브티 리필 중'
    }
  }
];

const MEADOW_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MEADOW_SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float up = clamp(d.y, 0.0, 1.0);
    vec3 horizon = vec3(0.84, 0.95, 0.99);
    vec3 midSky = vec3(0.44, 0.78, 0.96);
    vec3 zenith = vec3(0.20, 0.54, 0.88);
    vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.34, up));
    col = mix(col, zenith, smoothstep(0.34, 0.95, up));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function ClonedStudyProp({
  url,
  position,
  rotation = [0, 0, 0],
  scale = 1
}: {
  url: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  const { scene } = useGLTF(url);
  const cloned = useMemo(() => {
    const c = scene.clone();
    c.traverse((obj) => {
      if ('castShadow' in obj) obj.castShadow = true;
      if ('receiveShadow' in obj) obj.receiveShadow = true;
    });
    return c;
  }, [scene]);
  return <primitive object={cloned} position={position} rotation={rotation} scale={scale} />;
}

/**
 * High-craft 360-degree sunlit meadow, organic tree canopies, wildflowers, and outdoor timber terrace.
 */
function Meadow360World() {
  const hills = useMemo(
    () => [
      { pos: [-26, -1.2, -32] as [number, number, number], sx: 24, sy: 5.5, sz: 18, col: '#5CC975' },
      { pos: [28, -1.2, -30] as [number, number, number], sx: 24, sy: 6.2, sz: 20, col: '#4EBE6A' },
      { pos: [-34, -1.2, 16] as [number, number, number], sx: 22, sy: 5.2, sz: 22, col: '#63CE7D' },
      { pos: [34, -1.2, 18] as [number, number, number], sx: 22, sy: 5.6, sz: 20, col: '#4EBE6A' },
      { pos: [0, -1.5, -42] as [number, number, number], sx: 32, sy: 7.2, sz: 18, col: '#43AD5E' },
      { pos: [0, -1.4, 40] as [number, number, number], sx: 30, sy: 6.2, sz: 18, col: '#58C472' }
    ],
    []
  );

  const trees = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2 + 0.14;
        const r = 15.2 + (i % 3) * 5.2;
        return {
          x: Math.cos(angle) * r,
          z: Math.sin(angle) * r,
          scale: 0.85 + (i % 3) * 0.25,
          shade: i % 2 === 0 ? '#2E8B57' : '#3CA368'
        };
      }),
    []
  );

  const wildflowers = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const r = 11.2 + (i % 4) * 1.4;
        return {
          x: Math.cos(a) * r,
          z: Math.sin(a) * r,
          color: ['#FEF08A', '#FBCFE8', '#FFFFFF', '#BAE6FD'][i % 4]!
        };
      }),
    []
  );

  const clouds = useMemo(
    () => [
      [-28, 22, -45] as [number, number, number],
      [26, 25, -40] as [number, number, number],
      [-42, 20, 24] as [number, number, number],
      [40, 24, 28] as [number, number, number]
    ],
    []
  );

  return (
    <group>
      <mesh>
        <sphereGeometry args={[140, 32, 24]} />
        <shaderMaterial
          side={BackSide}
          depthWrite={false}
          vertexShader={MEADOW_SKY_VERT}
          fragmentShader={MEADOW_SKY_FRAG}
        />
      </mesh>

      <mesh position={[35, 34, -55]}>
        <sphereGeometry args={[4.2, 20, 20]} />
        <meshBasicMaterial color="#FFFBEB" />
      </mesh>

      {clouds.map(([cx, cy, cz], idx) => (
        <group key={idx} position={[cx, cy, cz]}>
          <mesh>
            <sphereGeometry args={[3.2, 16, 14]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} />
          </mesh>
          <mesh position={[2.6, -0.4, 0]}>
            <sphereGeometry args={[2.3, 16, 14]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} />
          </mesh>
          <mesh position={[-2.5, -0.5, 0.3]}>
            <sphereGeometry args={[2.1, 16, 14]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} />
          </mesh>
        </group>
      ))}

      {/* Seamless Sunlit Green Meadow Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <circleGeometry args={[135, 64]} />
        <meshStandardMaterial color="#68CF7D" roughness={0.92} />
      </mesh>

      {hills.map((h, idx) => (
        <mesh key={idx} position={h.pos} scale={[h.sx, h.sy, h.sz]} receiveShadow>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color={h.col} roughness={0.9} />
        </mesh>
      ))}

      {/* Soft Organic Canopy Meadow Trees (no jagged faceted blocks) */}
      {trees.map((t, idx) => (
        <group key={idx} position={[t.x, -0.05, t.z]} scale={t.scale}>
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.24, 2.3, 12]} />
            <meshStandardMaterial color="#6D4C3D" roughness={0.86} />
          </mesh>
          <mesh position={[0, 2.85, 0]} castShadow>
            <sphereGeometry args={[1.25, 18, 16]} />
            <meshStandardMaterial color={t.shade} roughness={0.82} />
          </mesh>
          <mesh position={[-0.75, 2.45, 0.45]} castShadow>
            <sphereGeometry args={[0.85, 16, 14]} />
            <meshStandardMaterial color="#47B575" roughness={0.82} />
          </mesh>
          <mesh position={[0.7, 2.55, -0.35]} castShadow>
            <sphereGeometry args={[0.9, 16, 14]} />
            <meshStandardMaterial color="#34A867" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Meadow Wildflower Patches */}
      {wildflowers.map((f, idx) => (
        <mesh key={idx} position={[f.x, 0.04, f.z]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshStandardMaterial color={f.color} roughness={0.6} />
        </mesh>
      ))}

      {/* Exterior Wooden Meadow Veranda Deck */}
      <RoundedBox position={[0, -0.03, 0.8]} args={[17.6, 0.08, 15.2]} radius={0.03} receiveShadow>
        <meshStandardMaterial color="#D6AD84" roughness={0.72} />
      </RoundedBox>

      <Sparkles count={35} scale={[22, 5, 22]} position={[0, 2.5, 0]} size={1.4} speed={0.2} color="#FEF9C3" />
    </group>
  );
}

/**
 * Tactile 4-legged / 5-star studio chairs resting solidly at y = 0 (never floating).
 */
function DetailedCafeChair({ variant }: { variant: ChairVariant }) {
  if (variant === 'swivel') {
    const legAngles = [0, 1.256, 2.513, 3.769, 5.026];
    return (
      <group position={[0, 0, 0.72]}>
        {/* 5-star Chrome Pedestal Base grounded at y = 0 */}
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.04, 0.36, 14]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
        </mesh>
        {legAngles.map((ang, idx) => (
          <group key={idx} rotation={[0, ang, 0]}>
            <mesh position={[0, 0.055, 0.14]} rotation={[-0.18, 0, 0]} castShadow>
              <boxGeometry args={[0.038, 0.032, 0.28]} />
              <meshStandardMaterial color="#64748B" metalness={0.82} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.025, 0.26]} castShadow>
              <cylinderGeometry args={[0.024, 0.024, 0.04, 10]} />
              <meshStandardMaterial color="#1E293B" roughness={0.6} />
            </mesh>
          </group>
        ))}
        {/* Cushioned Studio Seat & Curved Backrest */}
        <RoundedBox position={[0, 0.43, 0]} args={[0.52, 0.075, 0.48]} radius={0.035} smoothness={4} castShadow>
          <meshStandardMaterial color="#475569" roughness={0.68} />
        </RoundedBox>
        <mesh position={[0, 0.62, 0.23]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.32, 10]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.25} />
        </mesh>
        <RoundedBox position={[0, 0.78, 0.22]} args={[0.48, 0.34, 0.065]} radius={0.03} smoothness={4} castShadow>
          <meshStandardMaterial color="#64748B" roughness={0.68} />
        </RoundedBox>
      </group>
    );
  }

  const isMetal = variant === 'bistro-metal';
  const frameColor = isMetal ? '#1E293B' : variant === 'walnut-armchair' ? '#5C4033' : '#9C7552';
  const cushionColor =
    variant === 'bistro-metal' ? '#FCE7F3' : variant === 'walnut-armchair' ? '#3F6E5D' : '#E7E5E4';

  const legs: [number, number, number, number][] = [
    [-0.21, 0.21, -0.1, 0.1],
    [0.21, 0.21, 0.1, 0.1],
    [-0.21, -0.21, -0.1, -0.1],
    [0.21, -0.21, 0.1, -0.1]
  ];

  return (
    <group position={[0, 0, 0.72]}>
      {/* 4 Tapered Grounded Chair Legs touching y = 0 */}
      {legs.map(([lx, lz, sx, sz], idx) => (
        <mesh
          key={idx}
          position={[lx * 0.94, 0.215, lz * 0.94]}
          rotation={[sz * 0.45, 0, -sx * 0.45]}
          castShadow
        >
          <cylinderGeometry args={[0.022, 0.015, 0.44, 10]} />
          <meshStandardMaterial color={frameColor} roughness={0.45} metalness={isMetal ? 0.8 : 0.1} />
        </mesh>
      ))}
      {/* Sculpted Wood/Fabric Seat Pad */}
      <RoundedBox position={[0, 0.435, 0]} args={[0.5, 0.065, 0.48]} radius={0.03} smoothness={4} castShadow>
        <meshStandardMaterial color={cushionColor} roughness={0.65} />
      </RoundedBox>
      {/* Backrest Supports */}
      {[-0.19, 0.19].map((bx) => (
        <mesh key={bx} position={[bx, 0.63, 0.21]} rotation={[-0.08, 0, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.4, 10]} />
          <meshStandardMaterial color={frameColor} roughness={0.45} metalness={isMetal ? 0.8 : 0.1} />
        </mesh>
      ))}
      {/* Contoured Backrest */}
      <RoundedBox position={[0, 0.8, 0.22]} args={[0.48, 0.28, 0.06]} radius={0.028} smoothness={4} castShadow>
        <meshStandardMaterial color={variant === 'walnut-armchair' ? cushionColor : frameColor} roughness={0.55} />
      </RoundedBox>
      {/* Optional Armrests on Walnut Armchair */}
      {variant === 'walnut-armchair' &&
        [-0.24, 0.24].map((ax) => (
          <group key={ax}>
            <mesh position={[ax, 0.54, -0.05]} castShadow>
              <cylinderGeometry args={[0.015, 0.015, 0.2, 8]} />
              <meshStandardMaterial color={frameColor} roughness={0.5} />
            </mesh>
            <RoundedBox position={[ax, 0.64, 0.06]} args={[0.045, 0.035, 0.36]} radius={0.015} smoothness={3} castShadow>
              <meshStandardMaterial color={frameColor} roughness={0.5} />
            </RoundedBox>
          </group>
        ))}
    </group>
  );
}

function PorcelainMug({
  position,
  color = '#FFFDF9'
}: {
  position: [number, number, number];
  color?: string;
}) {
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.05, 0.042, 0.11, 16]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
      <mesh position={[0.048, 0.005, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.028, 0.008, 8, 16, Math.PI]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
      {/* Warm Coffee Surface inside */}
      <mesh position={[0, 0.046, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.042, 14]} />
        <meshStandardMaterial color="#6F4E37" roughness={0.25} />
      </mesh>
    </group>
  );
}

function PottedDeskPlant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.055, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.055, 0.11, 14]} />
        <meshStandardMaterial color="#E07A5F" roughness={0.75} />
      </mesh>
      {[0, 1.4, 2.8, 4.2, 5.4].map((ang, i) => (
        <mesh
          key={i}
          position={[Math.cos(ang) * 0.04, 0.14 + (i % 2) * 0.03, Math.sin(ang) * 0.04]}
          rotation={[0.45 * Math.sin(ang), ang, 0.45 * Math.cos(ang)]}
        >
          <sphereGeometry args={[0.048, 10, 10]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#4ADE80' : '#22C55E'} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function ArticulatedBrassLamp({
  position,
  hasLampOn = true,
  shadeColor = '#FEF3C7'
}: {
  position: [number, number, number];
  hasLampOn?: boolean;
  shadeColor?: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.015, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.095, 0.03, 16]} />
        <meshStandardMaterial color="#D97706" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[-0.02, 0.18, -0.02]} rotation={[0.18, 0, -0.14]} castShadow>
        <cylinderGeometry args={[0.014, 0.018, 0.34, 10]} />
        <meshStandardMaterial color="#D97706" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0.04, 0.35, 0.05]} rotation={[0.35, 0, -0.2]} castShadow>
        <coneGeometry args={[0.12, 0.12, 18]} />
        <meshStandardMaterial
          color={shadeColor}
          emissive={hasLampOn ? '#FBBF24' : '#000000'}
          emissiveIntensity={hasLampOn ? 1.25 : 0}
        />
      </mesh>
    </group>
  );
}

/**
 * Rich, varied study-cafe seating & desk stations: focus booth, white marble cafe table,
 * Scandinavian trestle desk, walnut steel desk, and central oak studio desk.
 * All laptops face +Z cleanly toward the seated person!
 */
function StudyDeskStation({
  position,
  deskVariant = 'window-studio',
  chairVariant = 'swivel',
  hasLampOn = true
}: {
  position: [number, number, number];
  deskVariant?: DeskVariant;
  chairVariant?: ChairVariant;
  hasLampOn?: boolean;
}) {
  const woodTex = usePbrTextureSet('wood', 2, 1);

  return (
    <group position={position}>
      {/* Grounded 4-legged / Pedestal Chair */}
      <DetailedCafeChair variant={chairVariant} />

      {deskVariant === 'marble-round' ? (
        <>
          {/* White Carrara Marble Round Bistro Table + Brass Pedestal Base */}
          <mesh position={[0, 0.72, -0.14]} castShadow receiveShadow>
            <cylinderGeometry args={[0.66, 0.66, 0.045, 36]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.22} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.36, -0.14]} castShadow>
            <cylinderGeometry args={[0.045, 0.065, 0.7, 16]} />
            <meshStandardMaterial color="#D97706" metalness={0.85} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.02, -0.14]} receiveShadow castShadow>
            <cylinderGeometry args={[0.26, 0.32, 0.04, 24]} />
            <meshStandardMaterial color="#B45309" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Sketchbook, Pastel Pencil Cup & Potted Succulent */}
          <RoundedBox position={[0.04, 0.755, 0.06]} rotation={[0, -0.1, 0]} args={[0.34, 0.024, 0.26]} radius={0.008}>
            <meshStandardMaterial color="#FFFDF8" roughness={0.7} />
          </RoundedBox>
          <PottedDeskPlant position={[-0.32, 0.74, -0.3]} />
          <PorcelainMug position={[0.34, 0.8, -0.12]} color="#FDE68A" />
        </>
      ) : (
        <>
          {/* Desktop Surface (top at y = 0.75m) */}
          <RoundedBox position={[0, 0.72, 0]} args={[1.85, 0.06, 0.96]} radius={0.025} smoothness={4} castShadow receiveShadow>
            <meshStandardMaterial
              map={woodTex.map}
              normalMap={woodTex.normalMap}
              roughnessMap={woodTex.roughnessMap}
              color={
                deskVariant === 'steel-walnut'
                  ? '#8D6242'
                  : deskVariant === 'trestle-oak'
                    ? '#DEC09C'
                    : '#C9A27E'
              }
              roughness={0.48}
            />
          </RoundedBox>

          {/* Desk Legs by Variant */}
          {deskVariant === 'trestle-oak' ? (
            [-0.78, 0.78].map((lx) => (
              <group key={lx} position={[lx, 0, 0]}>
                <mesh position={[0, 0.35, -0.22]} rotation={[0.24, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.026, 0.02, 0.72, 10]} />
                  <meshStandardMaterial color="#B89068" roughness={0.55} />
                </mesh>
                <mesh position={[0, 0.35, 0.22]} rotation={[-0.24, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.026, 0.02, 0.72, 10]} />
                  <meshStandardMaterial color="#B89068" roughness={0.55} />
                </mesh>
              </group>
            ))
          ) : deskVariant === 'steel-walnut' ? (
            [-0.82, 0.82].map((lx) => (
              <group key={lx} position={[lx, 0, 0]}>
                <mesh position={[0, 0.35, -0.36]} castShadow>
                  <boxGeometry args={[0.045, 0.7, 0.045]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.35, 0.36]} castShadow>
                  <boxGeometry args={[0.045, 0.7, 0.045]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.02, 0]} castShadow>
                  <boxGeometry args={[0.045, 0.035, 0.76]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.25} />
                </mesh>
              </group>
            ))
          ) : (
            [
              [-0.82, -0.36],
              [0.82, -0.36],
              [-0.82, 0.36],
              [0.82, 0.36]
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.35, lz]} castShadow>
                <cylinderGeometry args={[0.032, 0.022, 0.7, 12]} />
                <meshStandardMaterial color="#5C4033" roughness={0.55} />
              </mesh>
            ))
          )}

          {/* Wrap-around Acoustic Focus Booth Wings for 1-person booth */}
          {deskVariant === 'focus-booth' && (
            <group>
              <RoundedBox position={[0, 0.96, -0.46]} args={[1.88, 0.46, 0.05]} radius={0.02} castShadow>
                <meshStandardMaterial color="#3F6E5D" roughness={0.78} />
              </RoundedBox>
              {[-0.91, 0.91].map((wx) => (
                <RoundedBox key={wx} position={[wx, 0.96, -0.14]} args={[0.05, 0.46, 0.68]} radius={0.02} castShadow>
                  <meshStandardMaterial color="#3F6E5D" roughness={0.78} />
                </RoundedBox>
              ))}
              {/* Vertical Hardcover Study Books Stack */}
              {[
                { x: -0.68, col: '#9BE3C8', h: 0.24 },
                { x: -0.63, col: '#FDE68A', h: 0.21 },
                { x: -0.58, col: '#FCA5A5', h: 0.25 }
              ].map((b, bi) => (
                <mesh key={bi} position={[b.x, 0.75 + b.h / 2, -0.26]} castShadow>
                  <boxGeometry args={[0.04, b.h, 0.18]} />
                  <meshStandardMaterial color={b.col} roughness={0.65} />
                </mesh>
              ))}
            </group>
          )}

          {/* Lamp & Cup */}
          {deskVariant !== 'trestle-oak' && (
            <ArticulatedBrassLamp
              position={[-0.68, 0.75, -0.24]}
              hasLampOn={hasLampOn}
              shadeColor={deskVariant === 'steel-walnut' ? '#E2E8F0' : '#FEF3C7'}
            />
          )}
          {deskVariant === 'trestle-oak' && <PottedDeskPlant position={[-0.68, 0.75, -0.22]} />}
          <PorcelainMug position={[0.56, 0.805, 0.16]} />

          {/* Open Textbook + Pen on Desk Surface */}
          <group position={[0.08, 0.765, 0.24]} rotation={[0, -0.05, 0]}>
            <mesh position={[-0.13, 0, 0]} rotation={[0, 0, 0.05]} castShadow>
              <boxGeometry args={[0.23, 0.022, 0.3]} />
              <meshStandardMaterial color="#FFFDF8" roughness={0.8} />
            </mesh>
            <mesh position={[0.12, 0, 0]} rotation={[0, 0, -0.05]} castShadow>
              <boxGeometry args={[0.23, 0.022, 0.3]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.8} />
            </mesh>
            <mesh position={[0.16, 0.018, 0.04]} rotation={[Math.PI / 2, 0, 0.4]}>
              <cylinderGeometry args={[0.008, 0.008, 0.16, 8]} />
              <meshStandardMaterial color="#FB7185" roughness={0.4} />
            </mesh>
          </group>

          {/* Forward-Facing Laptop (screen faces +Z cleanly toward student!) */}
          {deskVariant !== 'trestle-oak' && (
            <Suspense fallback={null}>
              <ClonedStudyProp
                url="/assets/models/laptop/classic_laptop_1k.gltf"
                position={[-0.22, 0.75, -0.1]}
                rotation={[0, 0.14, 0]}
                scale={0.72}
              />
            </Suspense>
          )}
        </>
      )}
    </group>
  );
}

/**
 * Autonomous Living Co-Studier with a unique sculpted persona:
 * studies at desk -> sips tea -> walks out to coffee cart or green meadow veranda -> returns to study.
 */
function LivingCoStudier({
  seed,
  hideLabels
}: {
  seed: CoStudierSeed;
  hideLabels?: boolean;
}) {
  const wrapperRef = useRef<Group>(null);
  const isMovingRef = useRef(false);
  const [activity, setActivity] = useState<CoStudierActivity>('studying');
  const [statusLabel, setStatusLabel] = useState<string | undefined>(undefined);
  const [studyPhase, setStudyPhase] = useState<'auto' | 'sipping'>('auto');
  const [poseMode, setPoseMode] = useState<'stand' | 'study-seated'>('study-seated');

  useFrame(({ clock }) => {
    const sample = evaluateCoStudierSchedule(clock.getElapsedTime(), seed.schedule);

    if (wrapperRef.current) {
      wrapperRef.current.position.set(sample.x, 0, sample.z);
      wrapperRef.current.rotation.y = sample.rotationY;
    }
    isMovingRef.current = sample.isMoving;

    if (sample.activity !== activity) {
      setActivity(sample.activity);
      setStatusLabel(sample.statusText);
      setStudyPhase(sample.studyPhase);
      setPoseMode(sample.poseMode);
    } else if (sample.poseMode !== poseMode) {
      setPoseMode(sample.poseMode);
    }
  });

  const displayBubble = activity === 'studying' ? undefined : statusLabel;

  return (
    <DistinctCafePatron
      ref={wrapperRef}
      persona={seed.persona}
      position={[seed.schedule.seatPos[0], 0, seed.schedule.seatPos[1]]}
      rotationY={Math.PI}
      isMovingRef={isMovingRef}
      poseMode={poseMode}
      studyPhase={studyPhase}
      phaseOffset={seed.schedule.phaseOffset}
      speechBubble={displayBubble}
      labelText={activity === 'studying' ? `${seed.name} · ${seed.task}` : seed.name}
      holdingCup={activity === 'sipping' || activity === 'break'}
      hideLabels={hideLabels}
    />
  );
}

/**
 * 360-degree panoramic glass conservatory with indoor woven rug, planters, rafters, and meadow veranda.
 */
function StudyConservatoryArchitecture() {
  const woodTex = usePbrTextureSet('wood', 6, 5);

  const glassWallPanels = useMemo(
    () => [
      { pos: [0, 2.2, -5.0] as [number, number, number], args: [13.8, 3.6, 0.06] as [number, number, number] },
      { pos: [-7.0, 2.2, 0] as [number, number, number], args: [0.06, 3.6, 10.0] as [number, number, number] },
      { pos: [7.0, 2.2, 0] as [number, number, number], args: [0.06, 3.6, 10.0] as [number, number, number] },
      { pos: [-4.3, 2.2, 5.0] as [number, number, number], args: [5.4, 3.6, 0.06] as [number, number, number] },
      { pos: [4.3, 2.2, 5.0] as [number, number, number], args: [5.4, 3.6, 0.06] as [number, number, number] }
    ],
    []
  );

  const pillars = useMemo<[number, number][]>(
    () => [
      [-7.0, -5.0],
      [-3.5, -5.0],
      [0, -5.0],
      [3.5, -5.0],
      [7.0, -5.0],
      [-7.0, 0],
      [7.0, 0],
      [-7.0, 5.0],
      [-1.6, 5.0],
      [1.6, 5.0],
      [7.0, 5.0]
    ],
    []
  );

  return (
    <group>
      {/* Warm Honey-Oak Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#C99F76"
          roughness={0.58}
        />
      </mesh>

      {/* Cozy Woven Cream Center Rug */}
      <mesh position={[0, 0.008, 0.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[3.4, 48]} />
        <meshStandardMaterial color="#F5EFE6" roughness={0.92} />
      </mesh>

      {/* Low Timber Window Sill Skirting */}
      <mesh position={[0, 0.2, -5.0]} receiveShadow>
        <boxGeometry args={[14.1, 0.4, 0.22]} />
        <meshStandardMaterial color="#7C5840" roughness={0.68} />
      </mesh>
      <mesh position={[-7.0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[0.22, 0.4, 10.1]} />
        <meshStandardMaterial color="#7C5840" roughness={0.68} />
      </mesh>
      <mesh position={[7.0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[0.22, 0.4, 10.1]} />
        <meshStandardMaterial color="#7C5840" roughness={0.68} />
      </mesh>
      <mesh position={[-4.3, 0.2, 5.0]} receiveShadow>
        <boxGeometry args={[5.5, 0.4, 0.22]} />
        <meshStandardMaterial color="#7C5840" roughness={0.68} />
      </mesh>
      <mesh position={[4.3, 0.2, 5.0]} receiveShadow>
        <boxGeometry args={[5.5, 0.4, 0.22]} />
        <meshStandardMaterial color="#7C5840" roughness={0.68} />
      </mesh>

      {/* 360 Panoramic Glass Curtain Walls */}
      {glassWallPanels.map((panel, idx) => (
        <mesh key={idx} position={panel.pos}>
          <boxGeometry args={panel.args} />
          <meshPhysicalMaterial
            color="#E0F2FE"
            roughness={0.05}
            metalness={0.05}
            transparent
            opacity={0.14}
            side={DoubleSide}
          />
        </mesh>
      ))}

      {/* Timber Frame Columns & Overhead Ceiling Rafters */}
      {pillars.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 2.2, pz]} castShadow>
          <boxGeometry args={[0.16, 4.4, 0.16]} />
          <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
        </mesh>
      ))}
      <mesh position={[0, 4.25, -5.0]}>
        <boxGeometry args={[14.2, 0.25, 0.24]} />
        <meshStandardMaterial color="#5C4033" roughness={0.65} />
      </mesh>
      <mesh position={[0, 4.25, 5.0]}>
        <boxGeometry args={[14.2, 0.25, 0.24]} />
        <meshStandardMaterial color="#5C4033" roughness={0.65} />
      </mesh>
      {[-3.5, 0, 3.5].map((rx) => (
        <mesh key={rx} position={[rx, 4.3, 0]}>
          <boxGeometry args={[0.14, 0.18, 10.2]} />
          <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
        </mesh>
      ))}

      {/* Indoor Corner Potted Plants */}
      {[
        [-6.1, 0, -4.1] as [number, number, number],
        [6.1, 0, 4.1] as [number, number, number]
      ].map(([px, , pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.18, 0.48, 16]} />
            <meshStandardMaterial color="#E07A5F" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.8, 0]} castShadow>
            <sphereGeometry args={[0.38, 14, 14]} />
            <meshStandardMaterial color="#2E8B57" roughness={0.75} />
          </mesh>
          <mesh position={[-0.2, 0.65, 0.15]} castShadow>
            <sphereGeometry args={[0.24, 12, 12]} />
            <meshStandardMaterial color="#3CA368" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {[-3.2, 0, 3.2].map((lx) => (
        <group key={lx} position={[lx, 4.0, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.7, 8]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.18, 16, 16]} />
            <meshStandardMaterial color="#FFFBEB" emissive="#FDE68A" emissiveIntensity={1.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function StudyCafeInterior({
  profile,
  remotePlayers,
  isStudying,
  hideLabels
}: StudyCafeInteriorProps) {
  const onlineStudiers = remotePlayers.filter((p) => p.statusBadge.includes('열공'));

  return (
    <>
      <Meadow360World />

      <hemisphereLight args={['#E0F2FE', '#68CF7D', 0.95]} />
      <directionalLight
        position={[9, 16, 8]}
        intensity={1.55}
        color="#FFFDF5"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
      <pointLight position={[0, 3.5, 0]} intensity={1.05} distance={15} color="#FEF3C7" />

      <ClampedOrbitControls
        initialCameraPosition={[0, 4.2, 7.6]}
        initialTarget={[0, 1.0, 0.6]}
        minDistance={3.0}
        maxDistance={13.5}
        minPolarAngle={0.22}
        maxPolarAngle={Math.PI * 0.43}
        minCameraY={1.3}
        targetMinY={0.7}
        targetMaxY={2.0}
        targetXZLimit={4.5}
      />

      <Suspense fallback={null}>
        <StudyConservatoryArchitecture />
      </Suspense>

      <ContactShadows position={[0, 0.004, 0]} opacity={0.32} scale={16} blur={2.0} far={2.5} resolution={512} />

      {/* Center Shared Desks + Varied Surroundings */}
      <StudyDeskStation position={[0, 0, -1.7]} deskVariant="trestle-oak" chairVariant="oak-four-leg" />
      <StudyDeskStation
        position={[0, 0, 1.8]}
        deskVariant="window-studio"
        chairVariant="swivel"
        hasLampOn={isStudying}
      />
      {LIVING_COSTUDIERS.map((seed) => (
        <group key={seed.id}>
          <StudyDeskStation
            position={seed.deskPos}
            deskVariant={seed.deskVariant}
            chairVariant={seed.chairVariant}
          />
          <LivingCoStudier seed={seed} hideLabels={hideLabels} />
        </group>
      ))}

      {/* Coffee & Herbal Tea Counter + Cozy Corner Lounge */}
      <Suspense fallback={null}>
        <ClonedStudyProp
          url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
          position={[5.2, 0, -3.3]}
          rotation={[0, -Math.PI * 0.35, 0]}
          scale={0.74}
        />
        <ClonedStudyProp
          url="/assets/models/sofa/Sofa_01_1k.gltf"
          position={[-5.2, 0, 3.2]}
          rotation={[0, Math.PI * 0.35, 0]}
          scale={0.85}
        />
      </Suspense>

      {/* Local User Avatar Seated Studying, Note-Taking, Daydreaming & Sipping Tea */}
      <PastelAvatar
        profile={{
          ...profile,
          statusBadge: isStudying ? '📚 열공 중' : '📚 스터디카페'
        }}
        position={[0, 0, 2.5]}
        rotationY={Math.PI}
        poseMode="study-seated"
        studyPhase="auto"
        isMoving={false}
        hideAuraRing
        hideLabels={hideLabels}
      />

      {/* Online Friends also seated studying */}
      {onlineStudiers.slice(0, 2).map((friend, idx) => (
        <PastelAvatar
          key={friend.id}
          profile={{
            nickname: friend.nickname,
            color: friend.avatarColor,
            accessory: friend.accessory,
            statusBadge: friend.statusBadge
          }}
          position={[idx === 0 ? 0 : -1.5, 0, -1.0]}
          rotationY={Math.PI}
          poseMode="study-seated"
          studyPhase="auto"
          phaseOffset={7 + idx * 9}
          isMoving={false}
          hideAuraRing
          hideLabels={hideLabels}
        />
      ))}
    </>
  );
}
