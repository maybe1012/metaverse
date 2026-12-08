import { Suspense, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles, useGLTF } from '@react-three/drei';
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

interface CoStudierSeed {
  id: string;
  name: string;
  task: string;
  persona: DistinctPatronPersona;
  deskPos: [number, number, number];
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
    deskPos: [-3.2, 0, -1.6],
    schedule: {
      seatPos: [-3.2, -0.9],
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
    deskPos: [3.2, 0, -1.6],
    schedule: {
      seatPos: [3.2, -0.9],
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
    deskPos: [-3.2, 0, 1.8],
    schedule: {
      seatPos: [-3.2, 2.5],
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
    deskPos: [3.2, 0, 1.8],
    schedule: {
      seatPos: [3.2, 2.5],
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
    vec3 midSky = vec3(0.45, 0.78, 0.96);
    vec3 zenith = vec3(0.22, 0.56, 0.89);
    vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.35, up));
    col = mix(col, zenith, smoothstep(0.35, 0.95, up));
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
 * 360-degree sunlit green meadow hills, stylized trees, sky clouds, and outdoor wooden terrace.
 */
function Meadow360World() {
  const hills = useMemo(
    () => [
      { pos: [-26, -1.2, -32] as [number, number, number], sx: 22, sy: 6, sz: 18, col: '#5CC975' },
      { pos: [28, -1.2, -30] as [number, number, number], sx: 24, sy: 6.5, sz: 20, col: '#4EBE6A' },
      { pos: [-34, -1.2, 16] as [number, number, number], sx: 22, sy: 5.5, sz: 22, col: '#63CE7D' },
      { pos: [34, -1.2, 18] as [number, number, number], sx: 22, sy: 5.8, sz: 20, col: '#4EBE6A' },
      { pos: [0, -1.5, -42] as [number, number, number], sx: 30, sy: 7.5, sz: 18, col: '#43AD5E' },
      { pos: [0, -1.4, 40] as [number, number, number], sx: 28, sy: 6.5, sz: 18, col: '#58C472' }
    ],
    []
  );

  const trees = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2 + 0.14;
        const r = 15 + (i % 3) * 5.5;
        return {
          x: Math.cos(angle) * r,
          z: Math.sin(angle) * r,
          scale: 0.85 + (i % 3) * 0.25,
          shade: i % 2 === 0 ? '#2E8B57' : '#3CA368'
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
      {/* Sunny Sky Dome */}
      <mesh>
        <sphereGeometry args={[140, 32, 24]} />
        <shaderMaterial
          side={BackSide}
          depthWrite={false}
          vertexShader={MEADOW_SKY_VERT}
          fragmentShader={MEADOW_SKY_FRAG}
        />
      </mesh>

      {/* Warm Sunlight Glow */}
      <mesh position={[35, 34, -55]}>
        <sphereGeometry args={[4.2, 20, 20]} />
        <meshBasicMaterial color="#FFFBEB" />
      </mesh>

      {/* Fluffy White Sky Clouds */}
      {clouds.map(([cx, cy, cz], idx) => (
        <group key={idx} position={[cx, cy, cz]}>
          <mesh>
            <sphereGeometry args={[3.2, 12, 12]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} />
          </mesh>
          <mesh position={[2.6, -0.4, 0]}>
            <sphereGeometry args={[2.3, 12, 12]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} />
          </mesh>
          <mesh position={[-2.5, -0.5, 0.3]}>
            <sphereGeometry args={[2.1, 12, 12]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.92} />
          </mesh>
        </group>
      ))}

      {/* Endless Sunlit Green Meadow Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <circleGeometry args={[135, 64]} />
        <meshStandardMaterial color="#68CF7D" roughness={0.92} />
      </mesh>

      {/* Rolling 360 Green Hills */}
      {hills.map((h, idx) => (
        <mesh key={idx} position={h.pos} scale={[h.sx, h.sy, h.sz]} receiveShadow>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={h.col} roughness={0.9} />
        </mesh>
      ))}

      {/* Encircling Lush Meadow Trees */}
      {trees.map((t, idx) => (
        <group key={idx} position={[t.x, -0.05, t.z]} scale={t.scale}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.26, 2.2, 8]} />
            <meshStandardMaterial color="#6D4C3D" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.8, 0]} castShadow>
            <dodecahedronGeometry args={[1.35, 1]} />
            <meshStandardMaterial color={t.shade} roughness={0.82} />
          </mesh>
          <mesh position={[-0.7, 2.3, 0.5]} castShadow>
            <dodecahedronGeometry args={[0.92, 1]} />
            <meshStandardMaterial color="#47B575" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Exterior Wooden Meadow Veranda Terrace */}
      <mesh position={[0, -0.02, 0.8]} receiveShadow>
        <boxGeometry args={[17.4, 0.06, 15.2]} />
        <meshStandardMaterial color="#D6AD84" roughness={0.74} />
      </mesh>

      <Sparkles count={35} scale={[22, 5, 22]} position={[0, 2.5, 0]} size={1.4} speed={0.2} color="#FEF9C3" />
    </group>
  );
}

function StudyDeskStation({
  position,
  hasLampOn = true
}: {
  position: [number, number, number];
  hasLampOn?: boolean;
}) {
  const woodTex = usePbrTextureSet('wood', 2, 1);

  return (
    <group position={position}>
      {/* Desk Top */}
      <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.85, 0.07, 0.96]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#C9A27E"
          roughness={0.5}
        />
      </mesh>
      {/* Low Privacy Partition */}
      <mesh position={[0, 0.96, -0.45]} castShadow>
        <boxGeometry args={[1.85, 0.34, 0.05]} />
        <meshStandardMaterial color="#4D7C6B" roughness={0.75} />
      </mesh>
      {/* Desk Legs */}
      {[-0.82, 0.82].map((lx) => (
        <mesh key={lx} position={[lx, 0.38, 0]} castShadow>
          <boxGeometry args={[0.07, 0.76, 0.82]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {/* Chair */}
      <mesh position={[0, 0.44, 0.72]} castShadow>
        <boxGeometry args={[0.54, 0.08, 0.5]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.76, 0.95]} castShadow>
        <boxGeometry args={[0.52, 0.56, 0.07]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      {/* Warm Brass Study Lamp */}
      <group position={[-0.65, 0.8, -0.22]}>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.025, 0.08, 0.36, 10]} />
          <meshStandardMaterial color="#D97706" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0.06, 0.36, 0.04]} rotation={[0.3, 0, -0.2]}>
          <coneGeometry args={[0.14, 0.14, 14]} />
          <meshStandardMaterial
            color="#FEF3C7"
            emissive={hasLampOn ? '#FBBF24' : '#000000'}
            emissiveIntensity={hasLampOn ? 1.35 : 0}
          />
        </mesh>
      </group>
      {/* Warm Tea/Coffee Mug */}
      <mesh position={[0.52, 0.86, 0.18]} castShadow>
        <cylinderGeometry args={[0.055, 0.045, 0.12, 12]} />
        <meshStandardMaterial color="#FFFDF9" roughness={0.35} />
      </mesh>
      {/* Open Study Textbook & Note-Taking Notebook */}
      <group position={[0.08, 0.805, 0.24]} rotation={[0, -0.06, 0]}>
        <mesh position={[-0.14, 0, 0]} rotation={[0, 0, 0.06]}>
          <boxGeometry args={[0.24, 0.022, 0.32]} />
          <meshStandardMaterial color="#FFFDF8" roughness={0.8} />
        </mesh>
        <mesh position={[0.12, 0, 0]} rotation={[0, 0, -0.06]}>
          <boxGeometry args={[0.24, 0.022, 0.32]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.8} />
        </mesh>
        <mesh position={[0.16, 0.018, 0.04]} rotation={[Math.PI / 2, 0, 0.4]}>
          <cylinderGeometry args={[0.008, 0.008, 0.16, 8]} />
          <meshStandardMaterial color="#FB7185" roughness={0.4} />
        </mesh>
      </group>
      {/* Laptop */}
      <Suspense fallback={null}>
        <ClonedStudyProp
          url="/assets/models/laptop/classic_laptop_1k.gltf"
          position={[-0.22, 0.8, -0.14]}
          rotation={[0, Math.PI + 0.12, 0]}
          scale={0.56}
        />
      </Suspense>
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
 * 360-degree glass conservatory study pavilion overlooking the green meadow on all sides.
 */
function StudyConservatoryArchitecture() {
  const woodTex = usePbrTextureSet('wood', 6, 5);

  const glassWallPanels = useMemo(
    () => [
      { pos: [0, 2.2, -5.0] as [number, number, number], args: [13.8, 3.6, 0.06] as [number, number, number] },
      { pos: [-7.0, 2.2, 0] as [number, number, number], args: [0.06, 3.6, 10.0] as [number, number, number] },
      { pos: [7.0, 2.2, 0] as [number, number, number], args: [0.06, 3.6, 10.0] as [number, number, number] },
      // South glass flanking open doorway [-1.6 .. 1.6]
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

      {/* Low Timber Window Sill Skirting (keeps 360 meadow view open even while seated!) */}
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

      {/* 360 Panoramic Floor-to-Ceiling Glass Walls */}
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

      {/* Timber Frame Columns */}
      {pillars.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 2.2, pz]} castShadow>
          <boxGeometry args={[0.16, 4.4, 0.16]} />
          <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
        </mesh>
      ))}

      {/* Upper Glass Roof Rim Frame & Rafters */}
      <mesh position={[0, 4.25, -5.0]}>
        <boxGeometry args={[14.2, 0.25, 0.24]} />
        <meshStandardMaterial color="#5C4033" roughness={0.65} />
      </mesh>
      <mesh position={[0, 4.25, 5.0]}>
        <boxGeometry args={[14.2, 0.25, 0.24]} />
        <meshStandardMaterial color="#5C4033" roughness={0.65} />
      </mesh>
      {[-3.2, 0, 3.2].map((lx) => (
        <group key={lx} position={[lx, 4.0, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.7, 8]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.18, 14, 14]} />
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
        position={[12, 18, 10]}
        intensity={1.55}
        color="#FFFDF5"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <pointLight position={[0, 3.5, 0]} intensity={1.1} distance={15} color="#FEF3C7" />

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

      {/* 6 Study Desks: 2 center + 4 surrounding */}
      <StudyDeskStation position={[0, 0, -1.6]} />
      <StudyDeskStation position={[0, 0, 1.8]} hasLampOn={isStudying} />
      {LIVING_COSTUDIERS.map((seed) => (
        <group key={seed.id}>
          <StudyDeskStation position={seed.deskPos} />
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
          position={[idx === 0 ? 0 : -1.5, 0, -0.9]}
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
