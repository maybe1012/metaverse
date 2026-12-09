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
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 3) * (isHighlighted ? 0.08 : 0.025);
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
        <ringGeometry args={[1.02, 1.3, 6]} />
        <meshStandardMaterial
          color={isHighlighted ? '#FBBF24' : zone.accentColor}
          emissive={isHighlighted ? '#F59E0B' : zone.accentColor}
          emissiveIntensity={isHighlighted ? 2.1 : 1.15}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[1.01, 6]} />
        <meshStandardMaterial
          color="#0B1221"
          emissive={zone.accentColor}
          emissiveIntensity={isHighlighted ? 0.6 : 0.25}
          transparent
          opacity={0.62}
        />
      </mesh>
    </group>
  );
}

const SHORT_LABELS: Record<SpaceId, string> = {
  study: '스터디 모듈',
  cinema: '홀로 시네마',
  arcade: '심 아케이드',
  cafe: '궤도 라운지',
  karaoke: '보컬 스테이지'
};

function BuildingSign({
  zone,
  isHighlighted,
  hideLabel,
  onSelect,
  y = 4.6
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
        className={`cursor-pointer whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-semibold tracking-tight shadow-md backdrop-blur-md transition-all hover:scale-105 ${
          isHighlighted
            ? 'border-rose-200 bg-white/95 px-3.5 py-1 text-[#C94B77] shadow-rose-200/40'
            : 'border-white/80 bg-white/82 text-[#3A2D28]'
        }`}
      >
        {zone.emoji} {isHighlighted ? zone.name : SHORT_LABELS[zone.id]}
      </button>
    </Html>
  );
}

/**
 * Shared sci-fi space station module shell: aerospace titanium hull, pressurized viewports, and plasma trim.
 */
function SpaceModuleShell({
  width = 4.1,
  height = 2.95,
  depth = 3.4,
  hullColor = '#CBD5E1',
  ribColor = '#1E293B',
  accentColor,
  onSelect,
  children
}: {
  width?: number;
  height?: number;
  depth?: number;
  hullColor?: string;
  ribColor?: string;
  accentColor: string;
  onSelect: () => void;
  children?: React.ReactNode;
}) {
  const halfW = width / 2;
  const halfD = depth / 2;
  const hullTex = usePbrTextureSet('concrete', 3, 2);

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Chamfered Titanium Docking Plinth */}
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[width + 0.78, 0.28, depth + 0.78]} />
        <meshStandardMaterial
          map={hullTex.map}
          normalMap={hullTex.normalMap}
          color="#263449"
          metalness={0.82}
          roughness={0.34}
        />
      </mesh>
      <mesh position={[0, 0.28, halfD + 0.38]}>
        <boxGeometry args={[width + 0.4, 0.05, 0.06]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.6} />
      </mesh>

      {/* Smooth Aerospace Interior Deck */}
      <mesh position={[0, 0.29, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width - 0.14, depth - 0.14]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.42} />
      </mesh>

      {/* Insulated Rear Composite Bulkhead Wall */}
      <mesh position={[0, height / 2 + 0.28, -halfD + 0.12]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.24]} />
        <meshStandardMaterial
          map={hullTex.map}
          normalMap={hullTex.normalMap}
          color={hullColor}
          metalness={0.65}
          roughness={0.32}
        />
      </mesh>

      {/* Corner Aerospace Structural Ribs */}
      {[
        [-halfW + 0.11, -halfD + 0.11],
        [halfW - 0.11, -halfD + 0.11],
        [-halfW + 0.11, halfD - 0.11],
        [halfW - 0.11, halfD - 0.11]
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, height / 2 + 0.28, pz]} castShadow>
          <boxGeometry args={[0.24, height, 0.24]} />
          <meshStandardMaterial color={ribColor} metalness={0.86} roughness={0.24} />
        </mesh>
      ))}

      {/* Pressurized Panoramic Starport Viewport Glass (Front + Sides) */}
      <mesh position={[0, height / 2 + 0.28, halfD - 0.04]}>
        <boxGeometry args={[width - 0.34, height - 0.22, 0.05]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.07}
          metalness={0.18}
          transparent
          opacity={0.26}
          reflectivity={0.92}
          clearcoat={1}
        />
      </mesh>
      <mesh position={[-halfW + 0.04, height / 2 + 0.28, 0]}>
        <boxGeometry args={[0.05, height - 0.22, depth - 0.34]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.07}
          metalness={0.18}
          transparent
          opacity={0.26}
          reflectivity={0.92}
        />
      </mesh>
      <mesh position={[halfW - 0.04, height / 2 + 0.28, 0]}>
        <boxGeometry args={[0.05, height - 0.22, depth - 0.34]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.07}
          metalness={0.18}
          transparent
          opacity={0.26}
          reflectivity={0.92}
        />
      </mesh>

      {/* Beveled Aerospace Roof Pod + Glowing Plasma Collar */}
      <mesh position={[0, height + 0.44, 0]} castShadow>
        <boxGeometry args={[width + 0.62, 0.32, depth + 0.62]} />
        <meshStandardMaterial color={hullColor} metalness={0.72} roughness={0.26} />
      </mesh>
      <mesh position={[0, height + 0.64, 0]} castShadow>
        <boxGeometry args={[width * 0.82, 0.18, depth * 0.82]} />
        <meshStandardMaterial color={ribColor} metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, height + 0.34, halfD + 0.3]}>
        <boxGeometry args={[width + 0.38, 0.08, 0.08]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={2.0} />
      </mesh>

      {/* Overhead Clean-Room LED Strip */}
      <mesh position={[0, height + 0.2, 0]}>
        <boxGeometry args={[width * 0.68, 0.06, 0.36]} />
        <meshStandardMaterial color="#E0F2FE" emissive="#BAE6FD" emissiveIntensity={1.6} />
      </mesh>

      {/* Pressurized Airlock Entrance Frame */}
      <mesh position={[0, 1.35, halfD + 0.03]}>
        <boxGeometry args={[1.45, 2.22, 0.1]} />
        <meshStandardMaterial color={ribColor} metalness={0.86} roughness={0.22} />
      </mesh>
      <mesh position={[0, 1.32, halfD + 0.06]}>
        <boxGeometry args={[1.2, 2.0, 0.05]} />
        <meshPhysicalMaterial color="#E0F2FE" roughness={0.06} transparent opacity={0.42} />
      </mesh>

      {children}
    </group>
  );
}

function OrbitalStudyModule({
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
    <SpaceModuleShell accentColor="#34D399" onSelect={onSelect}>
      {/* Clean Lab Workstation Desk inside */}
      <mesh position={[0, 0.9, -0.25]} castShadow>
        <boxGeometry args={[2.8, 0.08, 0.9]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.45} roughness={0.35} />
      </mesh>
      <ClonedGltf url="/assets/models/laptop/classic_laptop_1k.gltf" position={[-0.75, 0.94, -0.25]} scale={0.62} />
      <ClonedGltf url="/assets/models/laptop/classic_laptop_1k.gltf" position={[0.75, 0.94, -0.25]} scale={0.62} />
      <ClonedGltf url="/assets/models/lantern/Lantern_01_1k.gltf" position={[0, 0.94, -0.28]} scale={1.0} />
      {/* Pressurized Observatory Bubble Cupola on Roof */}
      <mesh position={[0, 3.65, 0]}>
        <sphereGeometry args={[1.05, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#A7F3D0" roughness={0.08} transparent opacity={0.36} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={3.25} />
    </SpaceModuleShell>
  );
}

function HoloCinemaPod({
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
    <SpaceModuleShell width={4.4} height={3.15} accentColor="#FB7185" onSelect={onSelect}>
      <ClonedGltf url="/assets/models/sofa/Sofa_01_1k.gltf" position={[0, 0.28, -0.45]} scale={0.82} />
      {/* Holographic Rear Screen */}
      <mesh position={[0, 1.88, -1.45]}>
        <planeGeometry args={[3.2, 1.6]} />
        <meshStandardMaterial color="#FFE4E6" emissive="#FB7185" emissiveIntensity={1.15} />
      </mesh>
      {/* Sleek Holo-Projector Visor Canopy */}
      <mesh position={[0, 2.55, 2.05]}>
        <boxGeometry args={[2.8, 0.42, 0.8]} />
        <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 2.55, 2.46]}>
        <boxGeometry args={[2.55, 0.24, 0.05]} />
        <meshStandardMaterial color="#FB7185" emissive="#FB7185" emissiveIntensity={2.0} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={3.25} />
    </SpaceModuleShell>
  );
}

function SimArcadePod({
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
  const dishRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (dishRef.current) dishRef.current.rotation.y = clock.getElapsedTime() * 0.9;
  });

  return (
    <SpaceModuleShell hullColor="#334155" ribColor="#0F172A" accentColor="#38BDF8" onSelect={onSelect}>
      {[-1.05, 0, 1.05].map((ax, idx) => (
        <group key={idx} position={[ax, 1.15, -0.95]}>
          <mesh castShadow>
            <boxGeometry args={[0.72, 1.65, 0.6]} />
            <meshStandardMaterial color="#1E293B" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.25, 0.31]}>
            <planeGeometry args={[0.52, 0.44]} />
            <meshStandardMaterial
              color="#E0F2FE"
              emissive={idx === 1 ? '#F472B6' : '#38BDF8'}
              emissiveIntensity={1.1}
            />
          </mesh>
        </group>
      ))}
      {/* Rotating Rooftop Comms Radar */}
      <group ref={dishRef} position={[0, 3.9, 0]}>
        <mesh rotation={[0.45, 0, 0]}>
          <torusGeometry args={[0.48, 0.04, 10, 24]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.9} />
        </mesh>
        <mesh position={[0, 0.35, 0]}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color="#E0F2FE" emissive="#38BDF8" emissiveIntensity={2.0} />
        </mesh>
      </group>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={3.25} />
    </SpaceModuleShell>
  );
}

function OrbitalLoungeCafe({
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
    <SpaceModuleShell width={4.4} accentColor="#F472B6" onSelect={onSelect}>
      <ClonedGltf url="/assets/models/sofa/Sofa_01_1k.gltf" position={[0.4, 0.28, -0.5]} scale={0.82} />
      <ClonedGltf url="/assets/models/lantern/Lantern_01_1k.gltf" position={[-0.7, 0.3, -0.35]} scale={1.0} />
      {/* Rooftop Solar Canopy Louvers */}
      <mesh position={[0, 3.66, 0]} castShadow>
        <boxGeometry args={[3.5, 0.22, 2.5]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.28} />
      </mesh>
      <mesh position={[0, 3.79, 0]}>
        <boxGeometry args={[3.1, 0.05, 2.1]} />
        <meshStandardMaterial color="#FBCFE8" emissive="#F472B6" emissiveIntensity={0.85} />
      </mesh>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={3.25} />
    </SpaceModuleShell>
  );
}

function StarlightVocalStage({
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
    <SpaceModuleShell hullColor="#312E81" ribColor="#1E1B4B" accentColor="#A78BFA" onSelect={onSelect}>
      <ClonedGltf url="/assets/models/sofa/Sofa_01_1k.gltf" position={[0, 0.28, -0.5]} scale={0.82} />
      <mesh position={[0, 1.75, -1.45]}>
        <planeGeometry args={[3.1, 1.5]} />
        <meshStandardMaterial color="#DDD6FE" emissive="#8B5CF6" emissiveIntensity={1.3} />
      </mesh>
      <group ref={orbRef} position={[0, 4.05, 0]}>
        <mesh>
          <icosahedronGeometry args={[0.5, 1]} />
          <meshStandardMaterial
            color="#E2E8F0"
            emissive="#A78BFA"
            emissiveIntensity={1.8}
            metalness={0.85}
            roughness={0.15}
            flatShading
          />
        </mesh>
      </group>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} hideLabel={hideLabels} onSelect={onSelect} y={3.25} />
    </SpaceModuleShell>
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
                  <OrbitalStudyModule
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'cinema' && (
                  <HoloCinemaPod
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'arcade' && (
                  <SimArcadePod
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'cafe' && (
                  <OrbitalLoungeCafe
                    zone={zone}
                    isHighlighted={isHighlighted}
                    hideLabels={hideLabels}
                    onSelect={onSelect}
                  />
                )}
                {zone.id === 'karaoke' && (
                  <StarlightVocalStage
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
