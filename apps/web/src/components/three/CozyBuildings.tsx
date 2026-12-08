import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import { ZONES, type SpaceId, type ZoneConfig } from '../../world/zones';
import { usePbrTextureSet } from './usePbrMaterialProps';

interface CozyBuildingsProps {
  activeZoneId: SpaceId | null;
  hideLabels?: boolean;
  onSelectZone: (zone: ZoneConfig) => void;
}

function ClonedGltf({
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

function PortalPad({
  zone,
  isHighlighted,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
}) {
  const ringRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 3) * (isHighlighted ? 0.08 : 0.02);
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group
      position={[zone.interactionPoint[0], 0.04, zone.interactionPoint[1]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.32, 36]} />
        <meshStandardMaterial
          color={isHighlighted ? '#FBBF24' : zone.accentColor}
          emissive={isHighlighted ? '#F59E0B' : zone.accentColor}
          emissiveIntensity={isHighlighted ? 2.0 : 1.0}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[1.04, 32]} />
        <meshStandardMaterial
          color="#0F172A"
          emissive={zone.accentColor}
          emissiveIntensity={isHighlighted ? 0.55 : 0.2}
          transparent
          opacity={0.55}
        />
      </mesh>
    </group>
  );
}

const SHORT_LABELS: Record<SpaceId, string> = {
  study: '스터디',
  cinema: '영화관',
  arcade: '오락실',
  cafe: '카페',
  karaoke: '노래방'
};

function BuildingSign({
  zone,
  isHighlighted,
  hideLabel,
  onSelect,
  y = 4.9
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  hideLabel?: boolean;
  onSelect: () => void;
  y?: number;
}) {
  if (hideLabel) return null;
  return (
    <Html position={[0, y, 0]} center zIndexRange={[5, 0]}>
      <button
        type="button"
        onClick={onSelect}
        className={`cursor-pointer whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight shadow-md backdrop-blur-md transition-all hover:scale-105 ${
          isHighlighted
            ? 'border-amber-300 bg-slate-900/95 px-3 py-1 text-amber-200'
            : 'border-white/25 bg-slate-950/65 text-slate-100'
        }`}
      >
        {zone.emoji} {isHighlighted ? zone.name : SHORT_LABELS[zone.id]}
      </button>
    </Html>
  );
}

/**
 * Shared architectural shell: granite plinth, steel corner mullions, and reflective curtain-wall glass.
 */
function ModernGlassShell({
  width = 5.2,
  height = 3.5,
  depth = 4.4,
  frameColor = '#1E293B',
  accentColor,
  onSelect,
  children
}: {
  width?: number;
  height?: number;
  depth?: number;
  frameColor?: string;
  accentColor: string;
  onSelect: () => void;
  children?: React.ReactNode;
}) {
  const concreteTex = usePbrTextureSet('concrete', 3, 2);
  const woodTex = usePbrTextureSet('wood', 3, 3);

  const halfW = width / 2;
  const halfD = depth / 2;

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Granite / Concrete Plinth */}
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[width + 0.8, 0.28, depth + 0.8]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          roughnessMap={concreteTex.roughnessMap}
          color="#94A3B8"
          roughness={0.7}
        />
      </mesh>

      {/* Warm Walnut Interior Floor */}
      <mesh position={[0, 0.29, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width - 0.12, depth - 0.12]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#C29B7B"
          roughness={0.62}
        />
      </mesh>

      {/* Concrete Back Wall */}
      <mesh position={[0, height / 2 + 0.28, -halfD + 0.12]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.24]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          roughnessMap={concreteTex.roughnessMap}
          color="#475569"
          roughness={0.75}
        />
      </mesh>

      {/* 4 Dark Steel Structural Pillars */}
      {[
        [-halfW + 0.1, -halfD + 0.1],
        [halfW - 0.1, -halfD + 0.1],
        [-halfW + 0.1, halfD - 0.1],
        [halfW - 0.1, halfD - 0.1]
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, height / 2 + 0.28, pz]} castShadow>
          <boxGeometry args={[0.22, height, 0.22]} />
          <meshStandardMaterial color={frameColor} metalness={0.82} roughness={0.28} />
        </mesh>
      ))}

      {/* Curtain-Wall Reflective Glass Facade (Front + Sides) */}
      <mesh position={[0, height / 2 + 0.28, halfD - 0.04]}>
        <boxGeometry args={[width - 0.3, height - 0.2, 0.05]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.15}
          transparent
          opacity={0.28}
          reflectivity={0.9}
          clearcoat={1}
        />
      </mesh>
      <mesh position={[-halfW + 0.04, height / 2 + 0.28, 0]}>
        <boxGeometry args={[0.05, height - 0.2, depth - 0.3]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.15}
          transparent
          opacity={0.28}
          reflectivity={0.9}
        />
      </mesh>
      <mesh position={[halfW - 0.04, height / 2 + 0.28, 0]}>
        <boxGeometry args={[0.05, height - 0.2, depth - 0.3]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.15}
          transparent
          opacity={0.28}
          reflectivity={0.9}
        />
      </mesh>

      {/* Architectural Roof Slab + Glowing LED Trim */}
      <mesh position={[0, height + 0.44, 0]} castShadow>
        <boxGeometry args={[width + 0.6, 0.32, depth + 0.6]} />
        <meshStandardMaterial color={frameColor} metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0, height + 0.32, halfD + 0.28]}>
        <boxGeometry args={[width + 0.4, 0.08, 0.08]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.9} />
      </mesh>

      {/* Warm Interior Ceiling Linear Light */}
      <mesh position={[0, height + 0.2, 0]}>
        <boxGeometry args={[width * 0.65, 0.06, 0.4]} />
        <meshStandardMaterial color="#FFF7E2" emissive="#FFE4A8" emissiveIntensity={1.6} />
      </mesh>

      {/* Sliding Glass Entrance Frame */}
      <mesh position={[0, 1.35, halfD + 0.02]}>
        <boxGeometry args={[1.4, 2.2, 0.08]} />
        <meshStandardMaterial color={frameColor} metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 1.32, halfD + 0.04]}>
        <boxGeometry args={[1.22, 2.04, 0.06]} />
        <meshPhysicalMaterial color="#E0F2FE" roughness={0.06} transparent opacity={0.45} />
      </mesh>

      {children}
    </group>
  );
}

function ModernStudyLoft({
  zone,
  isHighlighted,
  hideLabels,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  hideLabels?: boolean;
  onSelect: () => void;
}) {
  return (
    <ModernGlassShell accentColor="#34D399" onSelect={onSelect}>
      {/* Long Co-Working Timber Desk inside */}
      <mesh position={[0, 0.96, -0.3]} castShadow>
        <boxGeometry args={[3.4, 0.08, 1.0]} />
        <meshStandardMaterial color="#926C4D" roughness={0.45} />
      </mesh>
      <ClonedGltf url="/assets/models/laptop/classic_laptop_1k.gltf" position={[-0.9, 1.0, -0.3]} scale={0.72} />
      <ClonedGltf url="/assets/models/laptop/classic_laptop_1k.gltf" position={[0.9, 1.0, -0.3]} scale={0.72} />
      <ClonedGltf url="/assets/models/lantern/Lantern_01_1k.gltf" position={[0, 1.0, -0.35]} scale={1.1} />
      {/* Rooftop Lounge Glass Terrace */}
      <mesh position={[0, 4.18, -0.3]} castShadow>
        <boxGeometry args={[3.6, 0.65, 2.8]} />
        <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={5.0} />
    </ModernGlassShell>
  );
}

function MetroCinema({
  zone,
  isHighlighted,
  hideLabels,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  hideLabels?: boolean;
  onSelect: () => void;
}) {
  return (
    <ModernGlassShell width={5.6} height={3.8} accentColor="#FB7185" onSelect={onSelect}>
      {/* Cinema Lounge Sofa inside Lobby */}
      <ClonedGltf url="/assets/models/sofa/Sofa_01_1k.gltf" position={[0, 0.28, -0.6]} scale={0.95} />
      {/* Glowing Indoor Movie Screen */}
      <mesh position={[0, 2.2, -1.95]}>
        <planeGeometry args={[4.2, 2.1]} />
        <meshStandardMaterial color="#FFE4E6" emissive="#FB7185" emissiveIntensity={1.1} />
      </mesh>
      {/* Sleek LED Marquee Canopy */}
      <mesh position={[0, 3.0, 2.65]}>
        <boxGeometry args={[3.6, 0.55, 1.0]} />
        <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 3.0, 3.17]}>
        <boxGeometry args={[3.3, 0.36, 0.06]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={1.9} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={5.1} />
    </ModernGlassShell>
  );
}

function ModernArcadeBar({
  zone,
  isHighlighted,
  hideLabels,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  hideLabels?: boolean;
  onSelect: () => void;
}) {
  return (
    <ModernGlassShell frameColor="#0F172A" accentColor="#38BDF8" onSelect={onSelect}>
      {/* Glowing Arcade Cabinets inside */}
      {[-1.3, 0, 1.3].map((ax, idx) => (
        <group key={idx} position={[ax, 1.25, -1.3]}>
          <mesh castShadow>
            <boxGeometry args={[0.85, 1.9, 0.7]} />
            <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.3, 0.36]}>
            <planeGeometry args={[0.62, 0.52]} />
            <meshStandardMaterial
              color="#E0F2FE"
              emissive={idx === 1 ? '#F472B6' : '#38BDF8'}
              emissiveIntensity={1.0}
            />
          </mesh>
        </group>
      ))}
      {/* Rooftop Neon Sign Bar */}
      <mesh position={[0, 4.4, 0.5]}>
        <boxGeometry args={[3.0, 0.65, 0.2]} />
        <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0, 4.4, 0.62]}>
        <boxGeometry args={[2.6, 0.14, 0.05]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={2.2} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={5.2} />
    </ModernGlassShell>
  );
}

function ModernRoasteryCafe({
  zone,
  isHighlighted,
  hideLabels,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  hideLabels?: boolean;
  onSelect: () => void;
}) {
  return (
    <ModernGlassShell width={5.6} accentColor="#F472B6" onSelect={onSelect}>
      {/* Real Photogrammetry Coffee Cart on outdoor terrace */}
      <ClonedGltf
        url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
        position={[-1.95, 0.28, 2.7]}
        rotation={[0, 0.3, 0]}
        scale={0.78}
      />
      {/* Cozy Lounge Sofa inside */}
      <ClonedGltf url="/assets/models/sofa/Sofa_01_1k.gltf" position={[0.7, 0.28, -0.7]} scale={0.95} />
      <ClonedGltf url="/assets/models/lantern/Lantern_01_1k.gltf" position={[-0.8, 0.3, -0.4]} scale={1.1} />
      {/* Architectural Timber Louver Roof Accent */}
      <mesh position={[0, 4.18, 0]} castShadow>
        <boxGeometry args={[4.4, 0.45, 3.4]} />
        <meshStandardMaterial color="#7C5840" roughness={0.55} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={5.0} />
    </ModernGlassShell>
  );
}

function SkyloungeKaraoke({
  zone,
  isHighlighted,
  hideLabels,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  hideLabels?: boolean;
  onSelect: () => void;
}) {
  const orbRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (orbRef.current) orbRef.current.rotation.y = clock.getElapsedTime() * 1.1;
  });

  return (
    <ModernGlassShell frameColor="#1E1B4B" accentColor="#A78BFA" onSelect={onSelect}>
      {/* Velvet Lounge Sofa inside */}
      <ClonedGltf url="/assets/models/sofa/Sofa_01_1k.gltf" position={[0, 0.28, -0.75]} scale={0.95} />
      {/* Stage Display Wall */}
      <mesh position={[0, 2.0, -1.95]}>
        <planeGeometry args={[3.8, 1.8]} />
        <meshStandardMaterial color="#DDD6FE" emissive="#8B5CF6" emissiveIntensity={1.25} />
      </mesh>
      {/* Sleek Rooftop Acoustic Sculpture */}
      <group ref={orbRef} position={[0, 4.75, 0]}>
        <mesh>
          <icosahedronGeometry args={[0.62, 1]} />
          <meshStandardMaterial
            color="#E2E8F0"
            emissive="#A78BFA"
            emissiveIntensity={1.6}
            metalness={0.85}
            roughness={0.15}
            flatShading
          />
        </mesh>
      </group>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={5.4} />
    </ModernGlassShell>
  );
}

export function CozyBuildings({ activeZoneId, hideLabels, onSelectZone }: CozyBuildingsProps) {
  return (
    <group>
      {ZONES.map((zone) => {
        const isHighlighted = activeZoneId === zone.id;
        const dx = zone.interactionPoint[0] - zone.position[0];
        const dz = zone.interactionPoint[1] - zone.position[2];
        const facingAngle = Math.atan2(dx, dz);
        const onSelect = () => onSelectZone(zone);

        return (
          <group key={zone.id}>
            <PortalPad zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} />
            <Suspense fallback={null}>
              <group position={zone.position} rotation={[0, facingAngle, 0]}>
                {zone.id === 'study' && (
                  <ModernStudyLoft
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'cinema' && (
                  <MetroCinema
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'arcade' && (
                  <ModernArcadeBar
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'cafe' && (
                  <ModernRoasteryCafe
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'karaoke' && (
                  <SkyloungeKaraoke
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
              </group>
            </Suspense>
          </group>
        );
      })}
    </group>
  );
}
