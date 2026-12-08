import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Stars, useGLTF } from '@react-three/drei';
import type { Group } from 'three';
import { ClampedOrbitControls } from './ClampedOrbitControls';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import { usePbrTextureSet } from './usePbrMaterialProps';
import type { RemotePlayer } from '../../lib/useTownMultiplayer';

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
  shirtColor: string;
  hairColor: string;
  position: [number, number, number];
  rotationY: number;
}

const AMBIENT_COSTUDIERS: CoStudierSeed[] = [
  {
    id: 'npc-minji',
    name: '민지',
    task: '💻 코딩 집중',
    shirtColor: '#81C7B0',
    hairColor: '#3E2E28',
    position: [-3.2, 0, -1.6],
    rotationY: Math.PI
  },
  {
    id: 'npc-seoyeon',
    name: '서연',
    task: '📖 영어 리딩',
    shirtColor: '#F4A6B8',
    hairColor: '#5B4036',
    position: [3.2, 0, -1.6],
    rotationY: Math.PI
  },
  {
    id: 'npc-jihoon',
    name: '지훈',
    task: '✍️ 자격증 정리',
    shirtColor: '#93B4E8',
    hairColor: '#27272A',
    position: [-3.2, 0, 1.8],
    rotationY: Math.PI
  },
  {
    id: 'npc-yujin',
    name: '유진',
    task: '🎧 에세이 작성',
    shirtColor: '#C4B5FD',
    hairColor: '#4A372F',
    position: [3.2, 0, 1.8],
    rotationY: Math.PI
  }
];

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
        <boxGeometry args={[1.8, 0.07, 0.95]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#C9A27E"
          roughness={0.5}
        />
      </mesh>
      {/* Privacy Partition */}
      <mesh position={[0, 1.02, -0.44]} castShadow>
        <boxGeometry args={[1.8, 0.48, 0.06]} />
        <meshStandardMaterial color="#3F5E52" roughness={0.75} />
      </mesh>
      {/* Desk Legs */}
      {[-0.82, 0.82].map((lx) => (
        <mesh key={lx} position={[lx, 0.38, 0]} castShadow>
          <boxGeometry args={[0.07, 0.76, 0.82]} />
          <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
      {/* Chair */}
      <mesh position={[0, 0.44, 0.72]} castShadow>
        <boxGeometry args={[0.52, 0.08, 0.5]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.76, 0.94]} castShadow>
        <boxGeometry args={[0.5, 0.56, 0.07]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      {/* Warm Brass Study Lamp */}
      <group position={[-0.62, 0.8, -0.24]}>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.025, 0.08, 0.36, 10]} />
          <meshStandardMaterial color="#D97706" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0.06, 0.36, 0.04]} rotation={[0.3, 0, -0.2]}>
          <coneGeometry args={[0.14, 0.14, 14]} />
          <meshStandardMaterial
            color="#FEF3C7"
            emissive={hasLampOn ? '#FBBF24' : '#000000'}
            emissiveIntensity={hasLampOn ? 1.5 : 0}
          />
        </mesh>
      </group>
      {/* Coffee Mug & Notebook */}
      <mesh position={[0.58, 0.86, 0.08]} castShadow>
        <cylinderGeometry args={[0.06, 0.05, 0.12, 12]} />
        <meshStandardMaterial color="#FFFDF9" roughness={0.35} />
      </mesh>
      <mesh position={[0.38, 0.81, -0.05]} rotation={[0, 0.15, 0]}>
        <boxGeometry args={[0.26, 0.03, 0.34]} />
        <meshStandardMaterial color="#A7F3D0" roughness={0.7} />
      </mesh>
      {/* Laptop */}
      <Suspense fallback={null}>
        <ClonedStudyProp
          url="/assets/models/laptop/classic_laptop_1k.gltf"
          position={[-0.08, 0.8, -0.06]}
          rotation={[0, Math.PI, 0]}
          scale={0.58}
        />
      </Suspense>
    </group>
  );
}

function SeatedCoStudier({
  seed,
  hideLabels
}: {
  seed: CoStudierSeed;
  hideLabels?: boolean;
}) {
  const upperRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!upperRef.current) return;
    const t = clock.getElapsedTime();
    // Subtle breathing & typing focus nod
    upperRef.current.rotation.x = 0.12 + Math.sin(t * 1.4 + seed.position[0]) * 0.035;
  });

  return (
    <group position={[seed.position[0], 0, seed.position[2] + 0.68]} rotation={[0, seed.rotationY, 0]}>
      {/* Seated Lower Legs */}
      <mesh position={[-0.12, 0.24, 0.2]} castShadow>
        <capsuleGeometry args={[0.075, 0.3, 6, 10]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>
      <mesh position={[0.12, 0.24, 0.2]} castShadow>
        <capsuleGeometry args={[0.075, 0.3, 6, 10]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>

      <group ref={upperRef} position={[0, 0.52, 0]}>
        {/* Cozy Knit Torso */}
        <mesh position={[0, 0.28, 0]} castShadow>
          <capsuleGeometry args={[0.19, 0.28, 8, 12]} />
          <meshStandardMaterial color={seed.shirtColor} roughness={0.75} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 0.65, 0.02]} castShadow>
          <sphereGeometry args={[0.17, 16, 16]} />
          <meshStandardMaterial color="#F7D5C4" roughness={0.55} />
        </mesh>
        {/* Hair */}
        <mesh position={[0, 0.7, -0.02]} castShadow>
          <sphereGeometry args={[0.185, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color={seed.hairColor} roughness={0.65} />
        </mesh>
        {/* Arms reaching toward laptop */}
        <mesh position={[-0.22, 0.24, 0.16]} rotation={[1.05, 0, 0.15]} castShadow>
          <capsuleGeometry args={[0.055, 0.24, 6, 10]} />
          <meshStandardMaterial color={seed.shirtColor} roughness={0.75} />
        </mesh>
        <mesh position={[0.22, 0.24, 0.16]} rotation={[1.05, 0, -0.15]} castShadow>
          <capsuleGeometry args={[0.055, 0.24, 6, 10]} />
          <meshStandardMaterial color={seed.shirtColor} roughness={0.75} />
        </mesh>
      </group>

      {!hideLabels && (
        <Html position={[0, 1.48, 0]} center zIndexRange={[4, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-emerald-300/30 bg-slate-950/75 px-2 py-0.5 text-[10px] font-medium text-emerald-100 shadow-sm backdrop-blur-sm">
            {seed.name} · {seed.task}
          </div>
        </Html>
      )}
    </group>
  );
}

function StudyRoomArchitecture() {
  const woodTex = usePbrTextureSet('wood', 6, 5);
  const concreteTex = usePbrTextureSet('concrete', 4, 2);

  return (
    <group>
      {/* Warm Walnut Study Cafe Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 11]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#BA8E68"
          roughness={0.62}
        />
      </mesh>

      {/* Left & Right Cozy Sage-Concrete Walls */}
      <mesh position={[-7, 2.3, 0]} receiveShadow>
        <boxGeometry args={[0.3, 4.6, 11]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          color="#334155"
          roughness={0.85}
        />
      </mesh>
      <mesh position={[7, 2.3, 0]} receiveShadow>
        <boxGeometry args={[0.3, 4.6, 11]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          color="#334155"
          roughness={0.85}
        />
      </mesh>

      {/* Panoramic Night-City Window Wall (North) */}
      <mesh position={[0, 0.55, -5.4]} receiveShadow>
        <boxGeometry args={[14, 1.1, 0.3]} />
        <meshStandardMaterial color="#1E293B" roughness={0.75} />
      </mesh>
      <mesh position={[0, 4.2, -5.4]}>
        <boxGeometry args={[14, 0.8, 0.3]} />
        <meshStandardMaterial color="#1E293B" roughness={0.75} />
      </mesh>
      {[-4.5, -1.5, 1.5, 4.5].map((mx) => (
        <mesh key={mx} position={[mx, 2.4, -5.4]}>
          <boxGeometry args={[0.14, 3.0, 0.24]} />
          <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 2.4, -5.42]}>
        <planeGeometry args={[13.6, 2.8]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          transparent
          opacity={0.18}
          reflectivity={0.9}
        />
      </mesh>

      {/* Warm Ceiling Pendant Lights */}
      {[-3.2, 0, 3.2].map((lx) => (
        <group key={lx} position={[lx, 4.0, 0]}>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.8, 8]} />
            <meshStandardMaterial color="#0F172A" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.2, 14, 14]} />
            <meshStandardMaterial color="#FFF7E2" emissive="#FCD34D" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* Back Bookshelf Wall */}
      <group position={[-6.55, 1.5, -2.5]}>
        <mesh castShadow>
          <boxGeometry args={[0.45, 2.8, 3.4]} />
          <meshStandardMaterial color="#5C4033" roughness={0.7} />
        </mesh>
        {[-0.8, 0, 0.8].map((sy, idx) => (
          <mesh key={idx} position={[0.1, sy, 0]}>
            <boxGeometry args={[0.3, 0.35, 2.9]} />
            <meshStandardMaterial
              color={idx === 0 ? '#9BE3C8' : idx === 1 ? '#FDE68A' : '#FCA5A5'}
              roughness={0.7}
            />
          </mesh>
        ))}
      </group>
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
      <color attach="background" args={['#0B1026']} />
      <Stars radius={65} depth={30} count={1400} factor={3.2} saturation={0.3} fade />

      <hemisphereLight args={['#FDE68A', '#1E293B', 0.85]} />
      <directionalLight
        position={[4, 9, 6]}
        intensity={1.1}
        color="#FFF5E0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[0, 3.6, 0]} intensity={1.6} distance={16} color="#FDE68A" />

      <ClampedOrbitControls
        initialCameraPosition={[0, 4.4, 7.8]}
        initialTarget={[0, 1.0, 0.4]}
        minDistance={3.2}
        maxDistance={12}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI * 0.42}
        minCameraY={1.3}
        targetMinY={0.7}
        targetMaxY={2.0}
        targetXZLimit={4.2}
      />

      <Suspense fallback={null}>
        <StudyRoomArchitecture />
      </Suspense>

      {/* 6 Study Desks: 2 center + 4 surrounding */}
      <StudyDeskStation position={[0, 0, -1.6]} />
      <StudyDeskStation position={[0, 0, 1.8]} hasLampOn={isStudying} />
      {AMBIENT_COSTUDIERS.map((seed) => (
        <group key={seed.id}>
          <StudyDeskStation position={seed.position} />
          <SeatedCoStudier seed={seed} hideLabels={hideLabels} />
        </group>
      ))}

      {/* Back Corner Cafe Counter & Lounge */}
      <Suspense fallback={null}>
        <ClonedStudyProp
          url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
          position={[5.2, 0, -3.5]}
          rotation={[0, -Math.PI * 0.3, 0]}
          scale={0.72}
        />
        <ClonedStudyProp
          url="/assets/models/sofa/Sofa_01_1k.gltf"
          position={[-5.2, 0, 3.2]}
          rotation={[0, Math.PI * 0.35, 0]}
          scale={0.85}
        />
      </Suspense>

      {/* Local User Avatar at Center Study Desk */}
      <PastelAvatar
        profile={{
          ...profile,
          statusBadge: isStudying ? '📚 열공 중' : '📚 스터디카페'
        }}
        position={[0, 0, 2.55]}
        rotationY={Math.PI}
        isMoving={false}
        hideLabels={hideLabels}
      />

      {/* Online Friends also studying */}
      {onlineStudiers.slice(0, 2).map((friend, idx) => (
        <PastelAvatar
          key={friend.id}
          profile={{
            nickname: friend.nickname,
            color: friend.avatarColor,
            accessory: friend.accessory,
            statusBadge: friend.statusBadge
          }}
          position={[idx === 0 ? 0 : -1.5, 0, -0.85]}
          rotationY={Math.PI}
          isMoving={false}
          hideLabels={hideLabels}
        />
      ))}
    </>
  );
}
