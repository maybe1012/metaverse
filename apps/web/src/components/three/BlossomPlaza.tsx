import { useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '../../world/zones';

interface BlossomPlazaProps {
  onGroundClick: (x: number, z: number) => void;
}

function SakuraTree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.3, 2.0, 12]} />
        <meshStandardMaterial color="#B58970" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.5, 0]} castShadow>
        <sphereGeometry args={[1.25, 16, 16]} />
        <meshStandardMaterial color="#FFC7DA" roughness={0.75} />
      </mesh>
      <mesh position={[-0.75, 2.2, 0.45]} castShadow>
        <sphereGeometry args={[0.8, 14, 14]} />
        <meshStandardMaterial color="#FFD8E6" roughness={0.75} />
      </mesh>
      <mesh position={[0.75, 2.25, -0.35]} castShadow>
        <sphereGeometry args={[0.85, 14, 14]} />
        <meshStandardMaterial color="#FFB7CE" roughness={0.75} />
      </mesh>
    </group>
  );
}

function FluffyCloud({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = position[1] + Math.sin(t * 0.4 + position[0]) * 0.25;
  });

  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[1.2, 16, 16]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
      </mesh>
      <mesh position={[-1.0, -0.2, 0]}>
        <sphereGeometry args={[0.9, 14, 14]} />
        <meshStandardMaterial color="#FFF9FC" roughness={0.9} />
      </mesh>
      <mesh position={[1.05, -0.18, 0.1]}>
        <sphereGeometry args={[0.95, 14, 14]} />
        <meshStandardMaterial color="#FFF9FC" roughness={0.9} />
      </mesh>
    </group>
  );
}

function SakuraPetals() {
  const petalsRef = useRef<Group>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => ({
        x: ((idx * 7) % 30) - 15,
        y: 2 + ((idx * 3) % 6),
        z: ((idx * 11) % 28) - 14,
        speed: 0.35 + (idx % 5) * 0.1,
        phase: idx * 0.8
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!petalsRef.current) return;
    const t = clock.getElapsedTime();
    petalsRef.current.children.forEach((child, idx) => {
      const seed = seeds[idx];
      if (!seed) return;
      const fall = (t * seed.speed + seed.phase) % 7;
      child.position.set(
        seed.x + Math.sin(t * 0.9 + seed.phase) * 0.7,
        7.5 - fall,
        seed.z + Math.cos(t * 0.7 + seed.phase) * 0.5
      );
      child.rotation.z = t * 1.3 + seed.phase;
    });
  });

  return (
    <group ref={petalsRef}>
      {seeds.map((s, idx) => (
        <mesh key={idx} position={[s.x, s.y, s.z]}>
          <sphereGeometry args={[0.08, 6, 6]} />
          <meshBasicMaterial color={idx % 2 === 0 ? '#FFB7CE' : '#FFD8E6'} />
        </mesh>
      ))}
    </group>
  );
}

function CozyLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 2.2, 10]} />
        <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.3, 0]}>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color="#FFF3C4" emissive="#FFE082" emissiveIntensity={0.85} />
      </mesh>
    </group>
  );
}

export function BlossomPlaza({ onGroundClick }: BlossomPlazaProps) {
  const treePositions = useMemo<[number, number, number][]>(
    () => [
      [-6.5, 0, 10],
      [6.5, 0, 10],
      [-16, 0, -2],
      [16, 0, -2],
      [-5.5, 0, -16],
      [5.5, 0, -16]
    ],
    []
  );

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  return (
    <group>
      {/* Soft Pastel Lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <circleGeometry args={[36, 64]} />
        <meshStandardMaterial color="#DDF5E3" roughness={0.92} />
      </mesh>

      {/* Cream Plaza Circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow onClick={handleGround}>
        <circleGeometry args={[7.2, 48]} />
        <meshStandardMaterial color="#FFF7EC" roughness={0.85} />
      </mesh>

      {/* Central Pastel Fountain */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.1, 2.35, 0.6, 28]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.82, 28]} />
          <meshStandardMaterial color="#A9E5F5" roughness={0.15} metalness={0.1} />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.45, 1.2, 16]} />
          <meshStandardMaterial color="#FFEAF2" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.75, 0]} castShadow>
          <sphereGeometry args={[0.42, 18, 18]} />
          <meshStandardMaterial color="#FFB7CE" roughness={0.35} />
        </mesh>
      </group>

      {/* Cozy Benches around the plaza */}
      {[-3.8, 3.8].map((bx) => (
        <RoundedBox key={bx} args={[1.8, 0.42, 0.65]} radius={0.15} position={[bx, 0.25, 2.8]} castShadow>
          <meshStandardMaterial color="#F7C6D7" roughness={0.6} />
        </RoundedBox>
      ))}

      {/* Sakura Trees */}
      {treePositions.map((pos, idx) => (
        <SakuraTree key={idx} position={pos} />
      ))}

      {/* Stepping-stone paths from plaza to all 5 spaces */}
      {ZONES.map((zone) => {
        const [tx, tz] = zone.interactionPoint;
        const steps = 4;
        return Array.from({ length: steps }, (_, i) => {
          const ratio = (i + 1.5) / (steps + 1.5);
          const sx = tx * ratio;
          const sz = tz * ratio;
          return (
            <mesh
              key={`${zone.id}-${i}`}
              position={[sx, 0.02, sz]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={handleGround}
            >
              <circleGeometry args={[0.55, 18]} />
              <meshStandardMaterial color="#FFF7EC" roughness={0.85} />
            </mesh>
          );
        });
      })}

      {/* Warm Cozy Streetlamps */}
      <CozyLamp position={[-5.2, 0, -4.6]} />
      <CozyLamp position={[5.2, 0, -4.6]} />
      <CozyLamp position={[-5.8, 0, 4.2]} />
      <CozyLamp position={[5.8, 0, 4.2]} />

      {/* Drifting Sakura Petals */}
      <SakuraPetals />

      {/* Floating Fluffy Clouds */}
      <FluffyCloud position={[-12, 13, -18]} scale={1.3} />
      <FluffyCloud position={[14, 15, -16]} scale={1.1} />
      <FluffyCloud position={[2, 16, -24]} scale={1.5} />
    </group>
  );
}
