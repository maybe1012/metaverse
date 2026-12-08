import { Suspense, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, RoundedBox, useGLTF } from '@react-three/drei';
import { DoubleSide, type Group } from 'three';
import { ClampedOrbitControls } from './ClampedOrbitControls';
import {
  DistinctCafePatron,
  type DistinctPatronPersona
} from './DistinctCafePatron';
import { IndoorPlayerRig, type IndoorTarget } from './IndoorPlayerRig';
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
  selfId: string;
  remotePlayers: RemotePlayer[];
  bubbles: Record<string, string>;
  emojis: Record<string, string>;
  drink: string;
  voiceActive: boolean;
  isStudying: boolean;
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  keysPressed: React.MutableRefObject<Set<string>>;
  hideLabels?: boolean;
}

interface CoStudierSeed {
  id: string;
  name: string;
  task: string;
  persona: DistinctPatronPersona;
  seatHeight: number;
  schedule: CoStudierWaypointConfig;
}

const MODEL_URLS = {
  woodenTable01: '/assets/models/wooden_table_01/WoodenTable_01_1k.gltf',
  woodenTable02: '/assets/models/wooden_table_02/WoodenTable_02_1k.gltf',
  roundTable: '/assets/models/coffee_table_round/coffee_table_round_01_1k.gltf',
  greenChair: '/assets/models/green_chair/GreenChair_01_1k.gltf',
  armchair: '/assets/models/armchair/ArmChair_01_1k.gltf',
  barChair: '/assets/models/bar_chair/bar_chair_round_01_1k.gltf',
  sofa: '/assets/models/sofa/Sofa_01_1k.gltf',
  coffeeCart: '/assets/models/coffee_cart/CoffeeCart_01_1k.gltf',
  shelf: '/assets/models/shelf_01/Shelf_01_1k.gltf',
  deskLamp: '/assets/models/desk_lamp/desk_lamp_arm_01_1k.gltf',
  hangingLamp: '/assets/models/hanging_lamp/hanging_industrial_lamp_1k.gltf',
  pottedPlant: '/assets/models/potted_plant/potted_plant_02_1k.gltf',
  lantern: '/assets/models/lantern/Lantern_01_1k.gltf',
  laptop: '/assets/models/laptop/classic_laptop_1k.gltf'
} as const;

// Communal diagonal table center at [2.25, 0, 1.25], rotated -0.24 rad (~-14 deg)
const COMMUNAL_ANGLE = -0.24;
const PLAYER_SEAT: [number, number] = [1.85, 2.02];
const MINJI_SEAT: [number, number] = [2.68, 0.48];
const PLAYER_YAW = Math.atan2(2.25 - PLAYER_SEAT[0], 1.25 - PLAYER_SEAT[1]);
const MINJI_YAW = Math.atan2(2.25 - MINJI_SEAT[0], 1.25 - MINJI_SEAT[1]);

// Cozy coffee lounge corner center [-2.4, 0, 1.4], Yujin in armchair at [-1.25, 2.05]
const YUJIN_SEAT: [number, number] = [-1.25, 2.05];
const YUJIN_YAW = Math.atan2(-2.4 - YUJIN_SEAT[0], 1.4 - YUJIN_SEAT[1]);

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
    seatHeight: 0.46,
    schedule: {
      seatPos: MINJI_SEAT,
      seatRotY: MINJI_YAW,
      aislePos: [3.65, 0.25],
      doorPos: [0.4, 4.35],
      breakPos: [-0.8, 5.85],
      phaseOffset: 0,
      breakLabel: '🌿 초원 테라스 산책'
    }
  },
  {
    id: 'npc-seoyeon',
    name: '서연',
    task: '📖 창가 독서',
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
    seatHeight: 0.64,
    schedule: {
      seatPos: [1.35, -3.55],
      seatRotY: Math.PI,
      aislePos: [1.65, -2.5],
      doorPos: [3.6, -2.0],
      breakPos: [4.25, -1.6],
      phaseOffset: 11,
      breakLabel: '☕ 에스프레소 주문 중'
    }
  },
  {
    id: 'npc-jihoon',
    name: '지훈',
    task: '✍️ 코딩 집중',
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
    seatHeight: 0.46,
    schedule: {
      seatPos: [-3.5, -1.0],
      seatRotY: Math.PI,
      aislePos: [-2.1, -0.6],
      doorPos: [0, 4.35],
      breakPos: [1.65, 5.85],
      phaseOffset: 22,
      breakLabel: '🌿 바람 쐬는 중'
    }
  },
  {
    id: 'npc-yujin',
    name: '유진',
    task: '🎨 드로잉',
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
    seatHeight: 0.46,
    schedule: {
      seatPos: YUJIN_SEAT,
      seatRotY: YUJIN_YAW,
      aislePos: [-0.45, 2.3],
      doorPos: [3.5, -1.2],
      breakPos: [4.35, -1.4],
      phaseOffset: 33,
      breakLabel: '🍵 허브티 한 잔'
    }
  }
];

function ClonedGltfAsset({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1
}: {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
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

function CoffeeCupProp({
  position,
  color = '#FFFDF9'
}: {
  position: [number, number, number];
  color?: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <cylinderGeometry args={[0.072, 0.052, 0.012, 18]} />
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.058, 0]} castShadow>
        <cylinderGeometry args={[0.048, 0.038, 0.095, 18]} />
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
      <mesh position={[0.046, 0.06, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.025, 0.007, 8, 14, Math.PI]} />
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.098, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.04, 14]} />
        <meshStandardMaterial color="#5C3A21" roughness={0.2} />
      </mesh>
    </group>
  );
}

function OpenStudyNotebook({
  position,
  rotationY = 0
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[-0.12, 0, 0]} rotation={[0, 0, 0.04]} castShadow>
        <boxGeometry args={[0.22, 0.018, 0.28]} />
        <meshStandardMaterial color="#FFFDF7" roughness={0.82} />
      </mesh>
      <mesh position={[0.11, 0, 0]} rotation={[0, 0, -0.04]} castShadow>
        <boxGeometry args={[0.22, 0.018, 0.28]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.82} />
      </mesh>
      <mesh position={[0.15, 0.016, 0.04]} rotation={[Math.PI / 2, 0, 0.35]}>
        <cylinderGeometry args={[0.007, 0.007, 0.15, 8]} />
        <meshStandardMaterial color="#FB7185" roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * Populated wooden Shelf_01 with colorful books & pottery accents.
 */
function PopulatedBookshelf({
  position,
  rotationY = 0
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const shelves = [0.42, 0.88, 1.34, 1.76];
  const palette = ['#FDE68A', '#9BE3C8', '#FCA5A5', '#BAE6FD', '#C4B5FD', '#FDBA74'];
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <ClonedGltfAsset url={MODEL_URLS.shelf} />
      {shelves.map((sy, si) => (
        <group key={si} position={[-0.3, sy, 0.13]}>
          {Array.from({ length: 7 }, (_, bi) => (
            <mesh key={bi} position={[bi * 0.075, 0.11, 0]} castShadow>
              <boxGeometry args={[0.048, 0.21 - ((bi + si) % 3) * 0.025, 0.16]} />
              <meshStandardMaterial color={palette[(bi + si) % palette.length]!} roughness={0.68} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function HangingPendant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <ClonedGltfAsset url={MODEL_URLS.hangingLamp} />
      <mesh position={[0, -1.24, 0]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color="#FFF7E2" emissive="#FDBA74" emissiveIntensity={1.9} />
      </mesh>
      <pointLight position={[0, -1.38, 0]} intensity={1.7} distance={7.5} decay={1.6} color="#FFD9A0" />
    </group>
  );
}

/**
 * Photoreal 360-degree sunlit glass conservatory over oak floors + exterior meadow veranda deck
 * opening straight onto the Clarens Midday green hill HDRI panorama.
 */
function MeadowConservatoryArchitecture({
  onWalkFloor
}: {
  onWalkFloor: (x: number, z: number) => void;
}) {
  const woodTex = usePbrTextureSet('wood', 7, 5);
  const concreteTex = usePbrTextureSet('concrete', 3, 2);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onWalkFloor(e.point.x, e.point.z);
  };

  const glassWallPanels = useMemo(
    () => [
      // Panoramic North Wall looking out onto green meadow hills
      { pos: [0, 2.25, -4.9] as [number, number, number], args: [13.4, 3.7, 0.05] as [number, number, number] },
      // Panoramic West & East glass walls
      { pos: [-6.8, 2.25, 0] as [number, number, number], args: [0.05, 3.7, 9.8] as [number, number, number] },
      { pos: [6.8, 2.25, 0] as [number, number, number], args: [0.05, 3.7, 9.8] as [number, number, number] },
      // South glass flanking veranda open doorway [-1.6 .. 1.6]
      { pos: [-4.2, 2.25, 4.9] as [number, number, number], args: [5.2, 3.7, 0.05] as [number, number, number] },
      { pos: [4.2, 2.25, 4.9] as [number, number, number], args: [5.2, 3.7, 0.05] as [number, number, number] }
    ],
    []
  );

  const timberPillars = useMemo<[number, number][]>(
    () => [
      [-6.8, -4.9],
      [-3.4, -4.9],
      [0, -4.9],
      [3.4, -4.9],
      [6.8, -4.9],
      [-6.8, 0],
      [6.8, 0]
    ],
    []
  );

  return (
    <group>
      {/* Natural Stone/Timber Ground Apron & Extended Sunlit Veranda overlooking HDRI hills */}
      <RoundedBox
        position={[0, -0.04, 0.9]}
        args={[17.8, 0.09, 15.2]}
        radius={0.03}
        receiveShadow
        onClick={handleFloorClick}
      >
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#B78C65"
          roughness={0.72}
        />
      </RoundedBox>

      {/* Low Exterior Terrace Glass Balustrade */}
      <mesh position={[0, 0.45, 8.4]}>
        <boxGeometry args={[17.6, 0.85, 0.05]} />
        <meshPhysicalMaterial color="#E0F2FE" roughness={0.06} transparent opacity={0.18} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.89, 8.4]}>
        <boxGeometry args={[17.6, 0.05, 0.09]} />
        <meshStandardMaterial color="#5C4033" roughness={0.5} />
      </mesh>

      {/* Warm Rich Indoor Oak Flooring */}
      <mesh
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={handleFloorClick}
      >
        <planeGeometry args={[13.6, 9.8]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#C99C72"
          roughness={0.52}
        />
      </mesh>

      {/* Cozy Lounge Textured Linen Rug under Sofa/Coffee Table */}
      <mesh position={[-2.4, 0.018, 1.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.25, 48]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          color="#EFE6D8"
          roughness={0.95}
        />
      </mesh>

      {/* Warm Plaster Acoustic Accent Wall behind Espresso Bar (East Corner) */}
      <mesh position={[6.72, 2.15, -2.2]} receiveShadow>
        <boxGeometry args={[0.16, 4.3, 4.8]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          color="#E5DDD0"
          roughness={0.86}
        />
      </mesh>

      {/* Low Timber Window Sill Skirting */}
      <mesh position={[0, 0.16, -4.9]} receiveShadow>
        <boxGeometry args={[13.8, 0.32, 0.18]} />
        <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
      </mesh>
      <mesh position={[-6.8, 0.16, 0]} receiveShadow>
        <boxGeometry args={[0.18, 0.32, 9.9]} />
        <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
      </mesh>
      <mesh position={[-4.2, 0.16, 4.9]} receiveShadow>
        <boxGeometry args={[5.3, 0.32, 0.18]} />
        <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
      </mesh>
      <mesh position={[4.2, 0.16, 4.9]} receiveShadow>
        <boxGeometry args={[5.3, 0.32, 0.18]} />
        <meshStandardMaterial color="#6D4C3D" roughness={0.62} />
      </mesh>

      {/* Architectural Panoramic Glass Walls */}
      {glassWallPanels.map((panel, idx) => (
        <mesh key={idx} position={panel.pos}>
          <boxGeometry args={panel.args} />
          <meshPhysicalMaterial
            color="#F0F9FF"
            roughness={0.05}
            metalness={0.05}
            transparent
            opacity={0.12}
            reflectivity={0.85}
            side={DoubleSide}
          />
        </mesh>
      ))}

      {/* Dark Timber Frame Columns & Ceiling Rafters */}
      {timberPillars.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 2.15, pz]} castShadow>
          <boxGeometry args={[0.15, 4.3, 0.15]} />
          <meshStandardMaterial color="#4A3528" roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 4.25, -4.9]}>
        <boxGeometry args={[13.9, 0.2, 0.22]} />
        <meshStandardMaterial color="#4A3528" roughness={0.58} />
      </mesh>
      <mesh position={[0, 4.25, 4.9]}>
        <boxGeometry args={[13.9, 0.2, 0.22]} />
        <meshStandardMaterial color="#4A3528" roughness={0.58} />
      </mesh>
      {[-3.4, 0, 3.4].map((rx) => (
        <mesh key={rx} position={[rx, 4.28, 0]}>
          <boxGeometry args={[0.12, 0.16, 10.0]} />
          <meshStandardMaterial color="#4A3528" roughness={0.58} />
        </mesh>
      ))}

      {/* Warm Cafe Hanging Pendants */}
      <HangingPendant position={[2.25, 4.18, 1.25]} />
      <HangingPendant position={[0, 4.18, -3.9]} />
      <HangingPendant position={[-2.4, 4.18, 1.4]} />
      <HangingPendant position={[5.1, 4.18, -1.6]} />
    </group>
  );
}

/**
 * Autonomous Living Co-Studier with a distinct sculpted persona & Polyhaven chair height calibration.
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
      rotationY={seed.schedule.seatRotY ?? Math.PI}
      isMovingRef={isMovingRef}
      poseMode={poseMode}
      seatHeight={seed.seatHeight}
      studyPhase={studyPhase}
      phaseOffset={seed.schedule.phaseOffset}
      speechBubble={displayBubble}
      labelText={activity === 'studying' ? `${seed.name} · ${seed.task}` : seed.name}
      holdingCup={activity === 'sipping' || activity === 'break'}
      hideLabels={hideLabels}
    />
  );
}

export function StudyCafeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  isStudying,
  joystickRef,
  keysPressed,
  hideLabels
}: StudyCafeInteriorProps) {
  const onlineStudiers = remotePlayers.filter((p) => p.statusBadge.includes('열공'));
  const [walkTarget, setWalkTarget] = useState<IndoorTarget | null>(null);
  const seqRef = useRef(0);

  const moveTo = (x: number, z: number, seatRotY?: number, seatElevationY?: number) => {
    seqRef.current += 1;
    setWalkTarget({ x, z, seatRotY, seatElevationY, seq: seqRef.current });
  };

  return (
    <>
      <hemisphereLight args={['#E0F2FE', '#927B64', 0.52]} />
      {/* Warm golden-afternoon sunbeams slanting diagonally through north-east meadow windows */}
      <directionalLight
        position={[11, 10, -10]}
        intensity={1.95}
        color="#FFE4B8"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={36}
      />

      <ClampedOrbitControls
        initialCameraPosition={[0.4, 3.85, 6.2]}
        initialTarget={[0.2, 1.0, -0.2]}
        minDistance={3.0}
        maxDistance={13.5}
        minPolarAngle={0.22}
        maxPolarAngle={Math.PI * 0.43}
        minCameraY={1.3}
        targetMinY={0.7}
        targetMaxY={2.0}
        targetXZLimit={4.6}
      />

      <Suspense fallback={null}>
        <MeadowConservatoryArchitecture onWalkFloor={(x, z) => moveTo(x, z)} />
      </Suspense>

      <ContactShadows
        position={[0, 0.014, 0]}
        opacity={0.34}
        scale={16}
        blur={2.1}
        far={2.4}
        resolution={256}
        frames={1}
      />

      {/* Photoreal Polyhaven Cafe Zones */}
      <Suspense fallback={null}>
        {/* Zone A: Panoramic Meadow Window Bar Counter (z = -4.25) */}
        <group position={[0, 0, -4.25]}>
          <RoundedBox position={[0, 0.92, 0]} args={[5.4, 0.065, 0.62]} radius={0.025} castShadow receiveShadow>
            <meshStandardMaterial color="#B58963" roughness={0.46} />
          </RoundedBox>
          {[-2.4, 0, 2.4].map((bx) => (
            <mesh key={bx} position={[bx, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.028, 0.9, 10]} />
              <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
          <ClonedGltfAsset url={MODEL_URLS.laptop} position={[1.35, 0.952, -0.05]} rotation={[0, 0, 0]} scale={0.72} />
          <OpenStudyNotebook position={[0.0, 0.96, 0.08]} />
          <CoffeeCupProp position={[1.75, 0.952, 0.05]} />
          <ClonedGltfAsset url={MODEL_URLS.deskLamp} position={[-1.4, 0.95, -0.15]} scale={0.52} />
          <ClonedGltfAsset url={MODEL_URLS.pottedPlant} position={[-2.15, 1.01, -0.05]} scale={0.5} />
        </group>
        {[-1.35, 0, 1.35].map((bx) => (
          <group
            key={bx}
            onClick={(e) => {
              e.stopPropagation();
              if (bx !== 1.35) moveTo(bx, -3.55, Math.PI, 0.18);
            }}
          >
            <ClonedGltfAsset
              url={MODEL_URLS.barChair}
              position={[bx, 0, -3.55]}
              rotation={[0, Math.PI, 0]}
              scale={0.96}
            />
          </group>
        ))}

        {/* Zone B: Diagonal Communal Oak Study Table ([2.25, 0, 1.25], -14 deg) */}
        <group position={[2.25, 0, 1.25]} rotation={[0, COMMUNAL_ANGLE, 0]}>
          <ClonedGltfAsset url={MODEL_URLS.woodenTable01} scale={[1.22, 1.38, 1.36]} />
          {/* Player side (+Z local -> facing player) */}
          <ClonedGltfAsset url={MODEL_URLS.laptop} position={[-0.45, 0.76, 0.14]} rotation={[0, 0.08, 0]} scale={0.72} />
          <OpenStudyNotebook position={[0.06, 0.77, 0.24]} />
          <CoffeeCupProp position={[0.48, 0.76, 0.18]} />
          <ClonedGltfAsset url={MODEL_URLS.deskLamp} position={[-0.85, 0.76, 0]} rotation={[0, 0.5, 0]} scale={0.55} />
          {/* Minji opposite side (-Z local -> facing Minji) */}
          <ClonedGltfAsset url={MODEL_URLS.laptop} position={[0.18, 0.76, -0.16]} rotation={[0, Math.PI, 0]} scale={0.68} />
          <CoffeeCupProp position={[-0.28, 0.76, -0.18]} color="#A7F3D0" />
        </group>
        <group
          onClick={(e) => {
            e.stopPropagation();
            moveTo(PLAYER_SEAT[0], PLAYER_SEAT[1], PLAYER_YAW, 0);
          }}
        >
          <ClonedGltfAsset
            url={MODEL_URLS.greenChair}
            position={[PLAYER_SEAT[0], 0, PLAYER_SEAT[1]]}
            rotation={[0, PLAYER_YAW, 0]}
            scale={0.94}
          />
        </group>
        <ClonedGltfAsset
          url={MODEL_URLS.greenChair}
          position={[MINJI_SEAT[0], 0, MINJI_SEAT[1]]}
          rotation={[0, MINJI_YAW, 0]}
          scale={0.94}
        />

        {/* Zone C: Left Cozy Lounge Sofa + Round Oak Coffee Table + Armchair Reading Corner */}
        <ClonedGltfAsset url={MODEL_URLS.roundTable} position={[-2.4, 0, 1.4]} scale={0.86} />
        <ClonedGltfAsset url={MODEL_URLS.lantern} position={[-2.25, 0.42, 1.35]} scale={0.72} />
        <CoffeeCupProp position={[-2.62, 0.42, 1.5]} color="#FDE68A" />
        <OpenStudyNotebook position={[-2.15, 0.43, 1.65]} rotationY={-0.35} />
        <group
          onClick={(e) => {
            e.stopPropagation();
            moveTo(-3.4, 1.55, Math.PI * 0.46, 0);
          }}
        >
          <ClonedGltfAsset
            url={MODEL_URLS.sofa}
            position={[-3.55, 0, 1.55]}
            rotation={[0, Math.PI * 0.46, 0]}
            scale={0.95}
          />
        </group>
        <ClonedGltfAsset
          url={MODEL_URLS.armchair}
          position={[YUJIN_SEAT[0], 0, YUJIN_SEAT[1]]}
          rotation={[0, YUJIN_YAW, 0]}
          scale={0.88}
        />

        {/* Zone D: West Window Round Cafe Desk (Jihoon) */}
        <ClonedGltfAsset url={MODEL_URLS.roundTable} position={[-3.5, 0, -1.85]} scale={[0.76, 1.5, 0.76]} />
        <ClonedGltfAsset url={MODEL_URLS.laptop} position={[-3.5, 0.735, -1.9]} rotation={[0, 0.08, 0]} scale={0.72} />
        <CoffeeCupProp position={[-3.12, 0.735, -1.78]} />
        <ClonedGltfAsset url={MODEL_URLS.deskLamp} position={[-3.82, 0.735, -2.05]} rotation={[0, 0.4, 0]} scale={0.5} />
        <ClonedGltfAsset url={MODEL_URLS.greenChair} position={[-3.5, 0, -1.0]} rotation={[0, Math.PI, 0]} scale={0.94} />

        {/* East Espresso Bar & Bookcase Gallery Wall */}
        <ClonedGltfAsset
          url={MODEL_URLS.coffeeCart}
          position={[5.35, 0, -1.65]}
          rotation={[0, -Math.PI * 0.48, 0]}
          scale={0.8}
        />
        <PopulatedBookshelf position={[5.6, 0, -4.65]} rotationY={0} />
        <PopulatedBookshelf position={[4.55, 0, -4.65]} rotationY={0} />
        <PopulatedBookshelf position={[-6.45, 0, -0.3]} rotationY={Math.PI / 2} />

        {/* Fresh Indoor Potted Plants around Window Corners */}
        <ClonedGltfAsset url={MODEL_URLS.pottedPlant} position={[-6.1, 0.1, -4.2]} scale={0.95} />
        <ClonedGltfAsset url={MODEL_URLS.pottedPlant} position={[6.0, 0.1, 4.1]} scale={0.9} />
        <ClonedGltfAsset url={MODEL_URLS.pottedPlant} position={[-5.9, 0.1, 4.1]} scale={0.85} />
      </Suspense>

      {/* 4 Living Distinct Study Cafe Patrons */}
      {LIVING_COSTUDIERS.map((seed) => (
        <LivingCoStudier key={seed.id} seed={seed} hideLabels={hideLabels} />
      ))}

      {/* Local User Avatar: starts seated studying, freely stands up & walks or sits anywhere */}
      <IndoorPlayerRig
        profile={{
          ...profile,
          statusBadge: isStudying ? '📚 열공 중' : '📚 스터디카페'
        }}
        initialPos={PLAYER_SEAT}
        initialRotY={PLAYER_YAW}
        initialSeated
        bounds={{ minX: -6.0, maxX: 6.0, minZ: -3.9, maxZ: 7.4 }}
        walkTarget={walkTarget}
        joystickRef={joystickRef}
        keysPressed={keysPressed}
        isModalOpen={Boolean(hideLabels)}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideAuraRing
      />

      {/* Online Friends studying together at the Bar Counter */}
      {onlineStudiers.slice(0, 2).map((friend, idx) => (
        <PastelAvatar
          key={friend.id}
          profile={{
            nickname: friend.nickname,
            color: friend.avatarColor,
            accessory: friend.accessory,
            hairColor: friend.hairColor,
            bottomColor: friend.bottomColor,
            shoeColor: friend.shoeColor,
            eyeColor: friend.eyeColor,
            backGear: friend.backGear,
            statusBadge: friend.statusBadge
          }}
          position={[idx === 0 ? -1.35 : 0, 0.18, -3.55]}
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
