import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Html, RoundedBox } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import { ZONES, type SpaceId, type ZoneConfig } from '../../world/zones';

interface CozyBuildingsProps {
  activeZoneId: SpaceId | null;
  onSelectZone: (zone: ZoneConfig) => void;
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
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 3.2) * (isHighlighted ? 0.08 : 0.03);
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
        <ringGeometry args={[1.05, 1.42, 36]} />
        <meshStandardMaterial
          color={isHighlighted ? '#FFE082' : zone.accentColor}
          emissive={isHighlighted ? '#FFD54F' : zone.accentColor}
          emissiveIntensity={isHighlighted ? 1.8 : 0.9}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[1.04, 32]} />
        <meshStandardMaterial
          color={zone.pastelBg}
          emissive={zone.accentColor}
          emissiveIntensity={isHighlighted ? 0.45 : 0.15}
          transparent
          opacity={0.72}
        />
      </mesh>
    </group>
  );
}

function BuildingSign({
  zone,
  isHighlighted,
  onSelect,
  y = 5.4
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
  y?: number;
}) {
  return (
    <Html position={[0, y, 0]} center>
      <button
        type="button"
        onClick={onSelect}
        className={`cursor-pointer whitespace-nowrap rounded-2xl border px-3 py-1 text-[11px] font-extrabold shadow-lg backdrop-blur-md transition-transform hover:scale-105 ${
          isHighlighted
            ? 'border-[#FFE082] bg-[#FF9EBB] text-white'
            : 'border-white/80 bg-[#1F1736]/85 text-[#FFFDF9]'
        }`}
      >
        {zone.emoji} {zone.name}
      </button>
    </Html>
  );
}

function StudyConservatory({
  zone,
  isHighlighted,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
}) {
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Stone Base Deck */}
      <RoundedBox args={[5.2, 0.35, 4.6]} radius={0.14} position={[0, 0.18, 0]} receiveShadow>
        <meshStandardMaterial color="#E6F4EC" roughness={0.6} />
      </RoundedBox>
      {/* Timber & Mint Main Structure */}
      <RoundedBox args={[4.6, 2.9, 4.0]} radius={0.28} position={[0, 1.7, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FFFDF7" roughness={0.55} />
      </RoundedBox>
      {/* Glass Greenhouse Windows */}
      <RoundedBox args={[3.7, 1.85, 4.08]} radius={0.16} position={[0, 1.75, 0]}>
        <meshPhysicalMaterial
          color="#C9F7E4"
          roughness={0.12}
          transmission={0.42}
          transparent
          opacity={0.78}
        />
      </RoundedBox>
      {/* Warm Interior Study Lamp Glow */}
      <mesh position={[-0.9, 1.5, 0.4]}>
        <sphereGeometry args={[0.35, 14, 14]} />
        <meshStandardMaterial color="#FFF5C0" emissive="#FFE082" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0.9, 1.5, 0.4]}>
        <sphereGeometry args={[0.35, 14, 14]} />
        <meshStandardMaterial color="#FFF5C0" emissive="#FFE082" emissiveIntensity={1.4} />
      </mesh>
      {/* Mint Gable Roof */}
      <RoundedBox args={[5.3, 0.7, 4.6]} radius={0.26} position={[0, 3.35, 0]} castShadow>
        <meshStandardMaterial color="#7AD9B6" roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[4.1, 0.75, 3.6]} radius={0.28} position={[0, 3.85, 0]} castShadow>
        <meshStandardMaterial color="#9BE3C8" roughness={0.45} />
      </RoundedBox>
      {/* Door Frame */}
      <RoundedBox args={[1.25, 1.9, 0.25]} radius={0.16} position={[0, 1.15, 2.02]} castShadow>
        <meshStandardMaterial color="#5FB896" roughness={0.45} />
      </RoundedBox>
      {/* Giant Glowing Book Stack Sign on Roof */}
      <Float speed={1.5} floatIntensity={0.25}>
        <group position={[0, 4.55, 0.2]}>
          <RoundedBox args={[1.7, 0.34, 1.2]} radius={0.1} position={[0, 0, 0]} castShadow>
            <meshStandardMaterial color="#FF9EBB" roughness={0.4} />
          </RoundedBox>
          <RoundedBox args={[1.35, 0.3, 1.0]} radius={0.1} position={[0.1, 0.32, 0]} castShadow>
            <meshStandardMaterial color="#FFE59E" emissive="#FFD54F" emissiveIntensity={0.45} />
          </RoundedBox>
        </group>
      </Float>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} y={5.8} />
    </group>
  );
}

function RetroCinema({
  zone,
  isHighlighted,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
}) {
  const bulbsRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!bulbsRef.current) return;
    const t = clock.getElapsedTime();
    bulbsRef.current.children.forEach((child, idx) => {
      const s = 0.85 + Math.sin(t * 4 + idx) * 0.25;
      child.scale.set(s, s, s);
    });
  });

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <RoundedBox args={[5.4, 0.35, 4.6]} radius={0.14} position={[0, 0.18, 0]}>
        <meshStandardMaterial color="#FFE4EE" roughness={0.6} />
      </RoundedBox>
      {/* Main Theater Body */}
      <RoundedBox args={[4.8, 3.2, 4.2]} radius={0.3} position={[0, 1.8, 0]} castShadow>
        <meshStandardMaterial color="#FFF4F7" roughness={0.55} />
      </RoundedBox>
      {/* Velvet Roof Dome */}
      <RoundedBox args={[5.2, 0.85, 4.6]} radius={0.32} position={[0, 3.55, 0]} castShadow>
        <meshStandardMaterial color="#FF8FAB" roughness={0.4} />
      </RoundedBox>
      {/* Glowing Marquee Billboard */}
      <RoundedBox args={[3.4, 1.0, 0.3]} radius={0.18} position={[0, 4.35, 1.4]} castShadow>
        <meshStandardMaterial color="#FFE59E" emissive="#FFD54F" emissiveIntensity={0.95} />
      </RoundedBox>
      <group ref={bulbsRef}>
        {[-1.3, -0.65, 0, 0.65, 1.3].map((bx, i) => (
          <mesh key={i} position={[bx, 4.82, 1.56]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial color="#FFFDF9" emissive="#FFE082" emissiveIntensity={1.8} />
          </mesh>
        ))}
      </group>
      {/* Film Reel Decor */}
      <mesh position={[0, 4.45, -0.7]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 0.35, 24]} />
        <meshStandardMaterial color="#C9B6F2" roughness={0.35} />
      </mesh>
      {/* Red-Pink Velvet Entrance + Ticket Arch */}
      <RoundedBox args={[1.8, 2.0, 0.4]} radius={0.22} position={[0, 1.2, 2.05]}>
        <meshStandardMaterial color="#E65C85" roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[2.3, 0.32, 0.9]} radius={0.14} position={[0, 2.3, 2.3]}>
        <meshStandardMaterial color="#FFB7CE" roughness={0.4} />
      </RoundedBox>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} y={5.9} />
    </group>
  );
}

function NeonPastelArcade({
  zone,
  isHighlighted,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
}) {
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <RoundedBox args={[5.2, 0.35, 4.6]} radius={0.14} position={[0, 0.18, 0]}>
        <meshStandardMaterial color="#FFE9DC" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[4.7, 3.1, 4.1]} radius={0.32} position={[0, 1.75, 0]} castShadow>
        <meshStandardMaterial color="#342652" roughness={0.45} />
      </RoundedBox>
      {/* Neon Trim Frame */}
      <RoundedBox args={[4.86, 0.22, 4.26]} radius={0.1} position={[0, 3.25, 0]}>
        <meshStandardMaterial color="#FF9EBB" emissive="#FF85A9" emissiveIntensity={1.6} />
      </RoundedBox>
      <RoundedBox args={[5.2, 0.75, 4.5]} radius={0.3} position={[0, 3.65, 0]} castShadow>
        <meshStandardMaterial color="#FFB396" roughness={0.4} />
      </RoundedBox>
      {/* Glowing Glass Storefront showing Arcade Screens */}
      <RoundedBox args={[3.4, 1.9, 0.2]} radius={0.16} position={[0, 1.5, 2.04]}>
        <meshStandardMaterial color="#80F0D8" emissive="#52E5C4" emissiveIntensity={0.85} />
      </RoundedBox>
      <RoundedBox args={[1.1, 1.7, 0.26]} radius={0.16} position={[0, 1.15, 2.12]}>
        <meshStandardMaterial color="#FFE082" emissive="#FFD54F" emissiveIntensity={0.6} />
      </RoundedBox>
      {/* Floating Pixel Star & Heart Toppers */}
      <Float speed={2.2} floatIntensity={0.35}>
        <mesh position={[-1.2, 4.65, 0.4]}>
          <octahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color="#FFE082" emissive="#FFD54F" emissiveIntensity={1.7} />
        </mesh>
      </Float>
      <Float speed={2.2} floatIntensity={0.35}>
        <mesh position={[1.2, 4.65, 0.4]}>
          <octahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color="#FF9EBB" emissive="#FF85A9" emissiveIntensity={1.7} />
        </mesh>
      </Float>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} y={5.9} />
    </group>
  );
}

function MacaronCafe({
  zone,
  isHighlighted,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
}) {
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Terrace Deck */}
      <RoundedBox args={[5.8, 0.35, 5.2]} radius={0.18} position={[0, 0.18, 0.2]}>
        <meshStandardMaterial color="#FFF3E8" roughness={0.65} />
      </RoundedBox>
      {/* Cream Patisserie Body */}
      <RoundedBox args={[4.8, 3.0, 4.0]} radius={0.32} position={[0, 1.7, -0.1]} castShadow>
        <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
      </RoundedBox>
      {/* Strawberry Roof */}
      <RoundedBox args={[5.3, 0.75, 4.5]} radius={0.32} position={[0, 3.45, -0.1]} castShadow>
        <meshStandardMaterial color="#FF9EBB" roughness={0.45} />
      </RoundedBox>
      {/* Striped Cafe Awning */}
      <RoundedBox args={[4.2, 0.35, 1.1]} radius={0.14} position={[0, 2.35, 2.15]} rotation={[0.25, 0, 0]}>
        <meshStandardMaterial color="#FFB7CE" roughness={0.45} />
      </RoundedBox>
      {/* Warm Windows & Door */}
      <RoundedBox args={[1.15, 1.75, 0.2]} radius={0.18} position={[0, 1.1, 1.92]}>
        <meshStandardMaterial color="#E87A9F" roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[1.05, 1.0, 0.16]} radius={0.16} position={[-1.45, 1.65, 1.92]}>
        <meshStandardMaterial color="#FFF5C0" emissive="#FFE082" emissiveIntensity={1.1} />
      </RoundedBox>
      <RoundedBox args={[1.05, 1.0, 0.16]} radius={0.16} position={[1.45, 1.65, 1.92]}>
        <meshStandardMaterial color="#FFF5C0" emissive="#FFE082" emissiveIntensity={1.1} />
      </RoundedBox>
      {/* Outdoor Terrace Parasol Table */}
      <group position={[-1.8, 0.35, 2.35]}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.1, 16]} />
          <meshStandardMaterial color="#FFFDF9" />
        </mesh>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
          <meshStandardMaterial color="#D9B8A6" />
        </mesh>
        <mesh position={[0, 1.75, 0]}>
          <coneGeometry args={[0.95, 0.45, 12]} />
          <meshStandardMaterial color="#9BE3C8" />
        </mesh>
      </group>
      {/* Giant Macaron Sculpture on Roof */}
      <Float speed={1.4} floatIntensity={0.2}>
        <group position={[0, 4.3, -0.1]}>
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.88, 0.88, 0.3, 24]} />
            <meshStandardMaterial color="#FF9EBB" />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.84, 0.84, 0.16, 24]} />
            <meshStandardMaterial color="#FFFDF9" emissive="#FFEAF2" emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.88, 0.88, 0.3, 24]} />
            <meshStandardMaterial color="#FF9EBB" />
          </mesh>
        </group>
      </Float>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} y={5.9} />
    </group>
  );
}

function StarlightKaraoke({
  zone,
  isHighlighted,
  onSelect
}: {
  zone: ZoneConfig;
  isHighlighted: boolean;
  onSelect: () => void;
}) {
  const ballRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ballRef.current) {
      ballRef.current.rotation.y = clock.getElapsedTime() * 1.4;
    }
  });

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <RoundedBox args={[5.2, 0.35, 4.6]} radius={0.14} position={[0, 0.18, 0]}>
        <meshStandardMaterial color="#EFE8FF" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[4.7, 3.0, 4.1]} radius={0.34} position={[0, 1.7, 0]} castShadow>
        <meshStandardMaterial color="#2D214A" roughness={0.45} />
      </RoundedBox>
      {/* Lavender Stage Roof */}
      <RoundedBox args={[5.2, 0.78, 4.5]} radius={0.32} position={[0, 3.45, 0]} castShadow>
        <meshStandardMaterial color="#C9B6F2" roughness={0.4} />
      </RoundedBox>
      {/* Neon Ring Halo */}
      <mesh position={[0, 3.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.6, 0.08, 12, 36]} />
        <meshStandardMaterial color="#E5D4FF" emissive="#B388FF" emissiveIntensity={1.9} />
      </mesh>
      {/* Rotating Disco Mirrorball */}
      <mesh ref={ballRef} position={[0, 4.65, 0]}>
        <icosahedronGeometry args={[0.72, 1]} />
        <meshStandardMaterial
          color="#EDE2FF"
          emissive="#C9B6F2"
          emissiveIntensity={1.45}
          metalness={0.65}
          roughness={0.18}
          flatShading
        />
      </mesh>
      {/* Glowing Stage Entrance */}
      <RoundedBox args={[1.4, 1.9, 0.25]} radius={0.2} position={[0, 1.15, 2.06]}>
        <meshStandardMaterial color="#A98DF0" emissive="#8E6CEF" emissiveIntensity={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.9, 1.0, 0.18]} radius={0.18} position={[-1.45, 1.7, 2.05]}>
        <meshStandardMaterial color="#FFB7CE" emissive="#FF85A9" emissiveIntensity={1.1} />
      </RoundedBox>
      <RoundedBox args={[0.9, 1.0, 0.18]} radius={0.18} position={[1.45, 1.7, 2.05]}>
        <meshStandardMaterial color="#9BE3C8" emissive="#66C7A3" emissiveIntensity={1.1} />
      </RoundedBox>
      <BuildingSign zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} y={6.0} />
    </group>
  );
}

export function CozyBuildings({ activeZoneId, onSelectZone }: CozyBuildingsProps) {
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
            <group position={zone.position} rotation={[0, facingAngle, 0]}>
              {zone.id === 'study' && (
                <StudyConservatory zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} />
              )}
              {zone.id === 'cinema' && (
                <RetroCinema zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} />
              )}
              {zone.id === 'arcade' && (
                <NeonPastelArcade zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} />
              )}
              {zone.id === 'cafe' && (
                <MacaronCafe zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} />
              )}
              {zone.id === 'karaoke' && (
                <StarlightKaraoke zone={zone} isHighlighted={isHighlighted} onSelect={onSelect} />
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
}
