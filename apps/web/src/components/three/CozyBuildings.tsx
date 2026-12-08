import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import type { Mesh } from 'three';
import { ZONES, type SpaceId, type ZoneConfig } from '../../world/zones';

interface CozyBuildingsProps {
  activeZoneId: SpaceId | null;
  onSelectZone: (zone: ZoneConfig) => void;
}

interface BuildingShellProps {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
  roofColor: string;
  wallColor: string;
  trimColor: string;
  children?: React.ReactNode;
}

function BuildingShell({
  zone,
  isHighlighted,
  onSelect,
  roofColor,
  wallColor,
  trimColor,
  children
}: BuildingShellProps) {
  return (
    <group position={zone.position}>
      {/* Interactive Door Pad Ring */}
      <mesh
        position={[
          zone.interactionPoint[0] - zone.position[0],
          0.03,
          zone.interactionPoint[1] - zone.position[2]
        ]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <ringGeometry args={[1.05, 1.38, 32]} />
        <meshBasicMaterial
          color={isHighlighted ? '#FF7AA8' : zone.accentColor}
          transparent
          opacity={isHighlighted ? 0.85 : 0.45}
        />
      </mesh>

      {/* Main Cozy Building Body */}
      <RoundedBox
        args={[4.8, 3.2, 4.2]}
        radius={0.35}
        position={[0, 1.6, 0]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <meshStandardMaterial color={wallColor} roughness={0.65} />
      </RoundedBox>

      {/* Puffy Pastel Roof */}
      <RoundedBox args={[5.3, 0.9, 4.7]} radius={0.35} position={[0, 3.45, 0]} castShadow>
        <meshStandardMaterial color={roofColor} roughness={0.5} />
      </RoundedBox>

      {/* Cute Door */}
      <RoundedBox args={[1.15, 1.75, 0.2]} radius={0.18} position={[0, 0.9, 2.08]} castShadow>
        <meshStandardMaterial color={trimColor} roughness={0.5} />
      </RoundedBox>

      {/* Warm Glowing Windows */}
      <RoundedBox args={[0.95, 0.95, 0.16]} radius={0.18} position={[-1.45, 1.75, 2.08]}>
        <meshStandardMaterial color="#FFF3C4" emissive="#FFE082" emissiveIntensity={0.45} />
      </RoundedBox>
      <RoundedBox args={[0.95, 0.95, 0.16]} radius={0.18} position={[1.45, 1.75, 2.08]}>
        <meshStandardMaterial color="#FFF3C4" emissive="#FFE082" emissiveIntensity={0.45} />
      </RoundedBox>

      {/* Custom Roof / Decor per Space */}
      {children}

      {/* Floating Sign Label */}
      <Html position={[0, 5.1, 0]} center distanceFactor={14}>
        <button
          type="button"
          onClick={onSelect}
          className={`cursor-pointer rounded-2xl border px-3.5 py-1.5 text-xs font-bold shadow-md transition-transform hover:scale-105 ${
            isHighlighted
              ? 'border-[#FF85A9] bg-[#FF9EBB] text-white'
              : 'border-white/80 bg-white/90 text-[#4A3B32]'
          }`}
        >
          {zone.emoji} {zone.name}
        </button>
      </Html>
    </group>
  );
}

function MirrorBall() {
  const ballRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ballRef.current) {
      ballRef.current.rotation.y = clock.getElapsedTime() * 1.2;
    }
  });
  return (
    <mesh ref={ballRef} position={[0, 4.55, 0]} castShadow>
      <icosahedronGeometry args={[0.62, 1]} />
      <meshStandardMaterial
        color="#E2D4FF"
        emissive="#B39DDB"
        emissiveIntensity={0.5}
        roughness={0.2}
        metalness={0.5}
      />
    </mesh>
  );
}

export function CozyBuildings({ activeZoneId, onSelectZone }: CozyBuildingsProps) {
  const byId = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<SpaceId, ZoneConfig>;

  return (
    <group>
      {/* 1. Mint Study Cafe */}
      <BuildingShell
        zone={byId.study}
        isHighlighted={activeZoneId === 'study'}
        onSelect={() => onSelectZone(byId.study)}
        roofColor="#9BE3C8"
        wallColor="#FFFBF4"
        trimColor="#74C6A8"
      >
        {/* Stack of pastel books on roof */}
        <RoundedBox args={[1.4, 0.28, 1.0]} radius={0.08} position={[0, 4.05, 0.3]} castShadow>
          <meshStandardMaterial color="#FFB7CE" />
        </RoundedBox>
        <RoundedBox args={[1.1, 0.26, 0.85]} radius={0.08} position={[0.1, 4.3, 0.3]} castShadow>
          <meshStandardMaterial color="#FFE59E" />
        </RoundedBox>
      </BuildingShell>

      {/* 2. Peach Blossom Cinema */}
      <BuildingShell
        zone={byId.cinema}
        isHighlighted={activeZoneId === 'cinema'}
        onSelect={() => onSelectZone(byId.cinema)}
        roofColor="#FF9EBB"
        wallColor="#FFF6F8"
        trimColor="#F07398"
      >
        {/* Cute film reel / screen marquee */}
        <RoundedBox args={[2.6, 0.9, 0.25]} radius={0.18} position={[0, 4.35, 1.1]} castShadow>
          <meshStandardMaterial color="#FFE59E" emissive="#FFD54F" emissiveIntensity={0.3} />
        </RoundedBox>
      </BuildingShell>

      {/* 3. Berry Pastel Arcade */}
      <BuildingShell
        zone={byId.arcade}
        isHighlighted={activeZoneId === 'arcade'}
        onSelect={() => onSelectZone(byId.arcade)}
        roofColor="#FFB396"
        wallColor="#FFF8F4"
        trimColor="#F2856D"
      >
        {/* Star & Heart toppers */}
        <mesh position={[-1.1, 4.35, 0.5]} castShadow>
          <octahedronGeometry args={[0.45, 0]} />
          <meshStandardMaterial color="#FFE082" emissive="#FFD54F" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[1.1, 4.35, 0.5]} castShadow>
          <octahedronGeometry args={[0.45, 0]} />
          <meshStandardMaterial color="#FF9EBB" emissive="#FF85A9" emissiveIntensity={0.4} />
        </mesh>
      </BuildingShell>

      {/* 4. Strawberry Macaron Cafe */}
      <BuildingShell
        zone={byId.cafe}
        isHighlighted={activeZoneId === 'cafe'}
        onSelect={() => onSelectZone(byId.cafe)}
        roofColor="#FFB7CE"
        wallColor="#FFFDF9"
        trimColor="#E87A9F"
      >
        {/* Giant Macaron decor on roof */}
        <group position={[0, 4.25, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.75, 0.75, 0.26, 24]} />
            <meshStandardMaterial color="#FF9EBB" />
          </mesh>
          <mesh position={[0, 0, 0]} castShadow>
            <cylinderGeometry args={[0.72, 0.72, 0.14, 24]} />
            <meshStandardMaterial color="#FFFDF9" />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.75, 0.75, 0.26, 24]} />
            <meshStandardMaterial color="#FF9EBB" />
          </mesh>
        </group>
      </BuildingShell>

      {/* 5. Starlight Karaoke */}
      <BuildingShell
        zone={byId.karaoke}
        isHighlighted={activeZoneId === 'karaoke'}
        onSelect={() => onSelectZone(byId.karaoke)}
        roofColor="#C9B6F2"
        wallColor="#FAF7FF"
        trimColor="#9D82DE"
      >
        <MirrorBall />
      </BuildingShell>
    </group>
  );
}
