import { Suspense, useMemo, useRef } from 'react';
import {
  Float,
  MeshReflectorMaterial,
  Sparkles,
  Stars
} from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { BackSide, type Group, type ShaderMaterial } from 'three';
import { usePbrTextureSet } from './usePbrMaterialProps';

interface FloatingSpaceIslandProps {
  onGroundClick: (x: number, z: number) => void;
}

const CITY_COSMOS_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CITY_COSMOS_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 d = normalize(vDir);
    float up = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 abyss = vec3(0.03, 0.045, 0.10);
    vec3 twilight = vec3(0.07, 0.10, 0.22);
    vec3 horizonGlow = vec3(0.16, 0.22, 0.36);

    float n = noise(d * 3.5 + vec3(uTime * 0.01, 0.0, uTime * 0.008));
    vec3 col = mix(abyss, twilight, smoothstep(0.15, 0.72, up));
    col = mix(col, horizonGlow, smoothstep(0.4, 0.0, abs(d.y)) * 0.58);
    col += smoothstep(0.5, 0.9, n) * vec3(0.05, 0.11, 0.18);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function CityCosmosDome() {
  const matRef = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => {
    if (matRef.current) matRef.current.uniforms.uTime!.value = clock.getElapsedTime();
  });
  return (
    <mesh>
      <sphereGeometry args={[140, 32, 32]} />
      <shaderMaterial
        ref={matRef}
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={CITY_COSMOS_VERT}
        fragmentShader={CITY_COSMOS_FRAG}
      />
    </mesh>
  );
}

function StreetBench({
  position,
  rotationY = 0
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const woodTex = usePbrTextureSet('wood', 2, 1);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Walnut Timber Seat */}
      <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.1, 0.58]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#B58B68"
          roughness={0.55}
        />
      </mesh>
      {/* Walnut Backrest */}
      <mesh position={[0, 0.78, -0.24]} rotation={[-0.14, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.34, 0.08]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#B58B68"
          roughness={0.55}
        />
      </mesh>
      {/* Brushed Steel Legs & Armrests */}
      {[-0.78, 0.78].map((lx) => (
        <group key={lx}>
          <mesh position={[lx, 0.22, 0]} castShadow>
            <boxGeometry args={[0.08, 0.44, 0.5]} />
            <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[lx, 0.62, -0.02]} castShadow>
            <boxGeometry args={[0.07, 0.3, 0.48]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ModernStreetLamp({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Dark Brushed Steel Pole */}
      <mesh position={[0, 1.9, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.085, 3.8, 12]} />
        <meshStandardMaterial color="#2A3242" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Sleek Arm */}
      <mesh position={[0, 3.78, 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.9, 10]} />
        <meshStandardMaterial color="#2A3242" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* LED Light Head */}
      <mesh position={[0, 3.72, 0.78]}>
        <boxGeometry args={[0.26, 0.07, 0.42]} />
        <meshStandardMaterial color="#FFF7E2" emissive="#FFE4A8" emissiveIntensity={2.2} />
      </mesh>
    </group>
  );
}

function DistantSkyscraperCluster() {
  const towers = useMemo(
    () => [
      { pos: [-34, -2, -28] as [number, number, number], w: 5.5, h: 24, d: 5.5, glow: '#60A5FA' },
      { pos: [-28, -4, -36] as [number, number, number], w: 4.5, h: 17, d: 4.5, glow: '#38BDF8' },
      { pos: [33, -1, -30] as [number, number, number], w: 6, h: 28, d: 6, glow: '#A78BFA' },
      { pos: [39, -5, -22] as [number, number, number], w: 4.2, h: 19, d: 4.2, glow: '#34D399' },
      { pos: [-36, -3, 24] as [number, number, number], w: 5, h: 21, d: 5, glow: '#F472B6' },
      { pos: [35, -3, 25] as [number, number, number], w: 5.5, h: 23, d: 5.5, glow: '#60A5FA' }
    ],
    []
  );

  return (
    <group>
      {towers.map((t, idx) => (
        <Float key={idx} speed={0.8 + idx * 0.1} floatIntensity={0.9}>
          <group position={t.pos}>
            {/* Floating Platform Base */}
            <mesh position={[0, -t.h / 2 - 0.8, 0]}>
              <cylinderGeometry args={[t.w * 0.95, t.w * 0.35, 2.2, 6]} />
              <meshStandardMaterial color="#1F2937" metalness={0.6} roughness={0.45} />
            </mesh>
            {/* Glass Curtain-Wall Tower */}
            <mesh>
              <boxGeometry args={[t.w, t.h, t.d]} />
              <meshPhysicalMaterial
                color="#1E293B"
                metalness={0.75}
                roughness={0.18}
                clearcoat={0.6}
              />
            </mesh>
            {/* Lit Office Window Floor Bands */}
            {Array.from({ length: 6 }, (_, fi) => {
              const fy = -t.h * 0.36 + fi * (t.h * 0.14);
              return (
                <mesh key={fi} position={[0, fy, 0]}>
                  <boxGeometry args={[t.w + 0.04, 0.32, t.d + 0.04]} />
                  <meshStandardMaterial
                    color="#E2E8F0"
                    emissive={fi % 2 === 0 ? '#FDE68A' : '#93C5FD'}
                    emissiveIntensity={0.55}
                  />
                </mesh>
              );
            })}
            {/* Architectural Vertical Light Strip */}
            <mesh position={[0, 0, t.d / 2 + 0.04]}>
              <boxGeometry args={[0.16, t.h * 0.9, 0.06]} />
              <meshStandardMaterial color={t.glow} emissive={t.glow} emissiveIntensity={1.35} />
            </mesh>
            {/* Rooftop Beacon */}
            <mesh position={[0, t.h / 2 + 0.3, 0]}>
              <sphereGeometry args={[0.25, 10, 10]} />
              <meshStandardMaterial color="#FFE4A8" emissive="#FBBF24" emissiveIntensity={2.0} />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}

function UrbanTree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Architectural Granite Planter */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.12, 0.44, 16]} />
        <meshStandardMaterial color="#64748B" roughness={0.65} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.92, 16]} />
        <meshStandardMaterial color="#3F2E21" roughness={0.95} />
      </mesh>
      {/* Realistic Branching Trunk */}
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 2.0, 10]} />
        <meshStandardMaterial color="#5C4433" roughness={0.88} />
      </mesh>
      {/* Layered Natural Foliage */}
      <mesh position={[0, 2.75, 0]} castShadow>
        <dodecahedronGeometry args={[1.05, 1]} />
        <meshStandardMaterial color="#3B6E52" roughness={0.82} />
      </mesh>
      <mesh position={[-0.65, 2.4, 0.4]} castShadow>
        <dodecahedronGeometry args={[0.72, 1]} />
        <meshStandardMaterial color="#4A8261" roughness={0.82} />
      </mesh>
      <mesh position={[0.68, 2.5, -0.35]} castShadow>
        <dodecahedronGeometry args={[0.76, 1]} />
        <meshStandardMaterial color="#2F5C43" roughness={0.82} />
      </mesh>
    </group>
  );
}

function RealisticGroundLayers({
  onGroundClick
}: {
  onGroundClick: (x: number, z: number) => void;
}) {
  const pavementTex = usePbrTextureSet('pavement', 6, 6);
  const asphaltTex = usePbrTextureSet('asphalt', 10, 10);
  const concreteTex = usePbrTextureSet('concrete', 8, 8);

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  return (
    <group>
      {/* Outer Architectural Concrete Sky-Platform */}
      <mesh position={[0, -0.5, 0]} receiveShadow onClick={handleGround}>
        <cylinderGeometry args={[21.5, 20.8, 1.0, 64]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          roughnessMap={concreteTex.roughnessMap}
          color="#CBD5E1"
          roughness={0.78}
          metalness={0.12}
        />
      </mesh>

      {/* City Ring Boulevard (Real Asphalt PBR) */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <ringGeometry args={[7.8, 16.5, 64]} />
        <meshStandardMaterial
          map={asphaltTex.map}
          normalMap={asphaltTex.normalMap}
          roughnessMap={asphaltTex.roughnessMap}
          color="#94A3B8"
          roughness={0.85}
        />
      </mesh>

      {/* Subtle Road Lane Markings */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[11.8, 11.95, 64]} />
        <meshStandardMaterial color="#E2E8F0" transparent opacity={0.5} />
      </mesh>

      {/* Central Urban Stone Plaza (Real Brick/Stone Pavement PBR) */}
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <circleGeometry args={[7.85, 64]} />
        <meshStandardMaterial
          map={pavementTex.map}
          normalMap={pavementTex.normalMap}
          roughnessMap={pavementTex.roughnessMap}
          color="#CBD5E1"
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* Brushed Steel Plaza Curb Ring */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[7.7, 7.92, 64]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.28} />
      </mesh>
    </group>
  );
}

export function FloatingSpaceIsland({ onGroundClick }: FloatingSpaceIslandProps) {
  const spireRef = useRef<Group>(null);

  const treePositions = useMemo<[number, number, number][]>(
    () => [
      [-6.8, 0, 11.2],
      [6.8, 0, 11.2],
      [-17.2, 0, -2.5],
      [17.2, 0, -2.5],
      [-6.5, 0, -17.2],
      [6.5, 0, -17.2]
    ],
    []
  );

  const lampAngles = useMemo(
    () => Array.from({ length: 10 }, (_, i) => (Math.PI * 2 * i) / 10),
    []
  );

  useFrame(({ clock }) => {
    if (spireRef.current) {
      spireRef.current.rotation.y = clock.getElapsedTime() * 0.45;
    }
  });

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  return (
    <group>
      {/* Cosmic Twilight City Sky & Stars */}
      <CityCosmosDome />
      <Stars radius={105} depth={45} count={2600} factor={3.6} saturation={0.35} fade speed={0.5} />
      <Sparkles count={60} scale={[48, 16, 48]} position={[0, 6, 0]} size={1.8} speed={0.25} color="#BAE6FD" />

      {/* Distant Moon & Skyscraper Skyline Islands */}
      <mesh position={[44, 24, -44]}>
        <sphereGeometry args={[3.2, 24, 24]} />
        <meshStandardMaterial color="#F1F5F9" emissive="#CBD5E1" emissiveIntensity={0.9} />
      </mesh>
      <DistantSkyscraperCluster />

      {/* PBR Ground Layers */}
      <Suspense
        fallback={
          <mesh position={[0, -0.5, 0]} receiveShadow onClick={handleGround}>
            <cylinderGeometry args={[21.5, 20.8, 1.0, 64]} />
            <meshStandardMaterial color="#475569" roughness={0.8} />
          </mesh>
        }
      >
        <RealisticGroundLayers onGroundClick={onGroundClick} />
      </Suspense>

      {/* Structural Steel & Concrete Floating Island Underside + Anti-Gravity Core */}
      <group position={[0, -1.0, 0]}>
        <mesh position={[0, -1.4, 0]}>
          <cylinderGeometry args={[20.5, 11.5, 2.8, 32]} />
          <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.4} />
        </mesh>
        <mesh position={[0, -3.4, 0]}>
          <cylinderGeometry args={[11.2, 4.2, 1.6, 24]} />
          <meshStandardMaterial color="#0F172A" metalness={0.82} roughness={0.35} />
        </mesh>
        {/* Glowing Anti-Gravity Thruster Ring */}
        <mesh position={[0, -4.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[5.8, 0.22, 12, 48]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={2.1} />
        </mesh>
      </group>

      {/* Glass & Steel Perimeter Observation Railing */}
      <mesh position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[20.7, 0.045, 8, 72]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[20.7, 20.7, 0.7, 64, 1, true]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.1}
          transparent
          opacity={0.22}
          side={2}
        />
      </mesh>

      {/* Modern Streetlamps along perimeter */}
      {lampAngles.map((angle, idx) => (
        <ModernStreetLamp
          key={idx}
          position={[Math.cos(angle) * 19.8, 0, Math.sin(angle) * 19.8]}
          rotationY={-angle - Math.PI / 2}
        />
      ))}

      {/* Central Architectural Reflecting Water Fountain */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.35, 2.5, 0.48, 36]} />
          <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.35} />
        </mesh>
        {/* Real Mirror-Reflective Water Pool */}
        <mesh position={[0, 0.49, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.05, 36]} />
          <MeshReflectorMaterial
            blur={[220, 80]}
            resolution={256}
            mixBlur={0.7}
            mixStrength={18}
            roughness={0.15}
            depthScale={1.0}
            color="#1E3A5F"
            metalness={0.6}
            mirror={0.75}
          />
        </mesh>
        {/* Central Granite Pedestal + Sleek Steel Sculpture Spire */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.55, 0.65, 0.35, 24]} />
          <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.35} />
        </mesh>
        <group ref={spireRef} position={[0, 1.5, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.14, 0.34, 1.7, 16]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.92} roughness={0.15} />
          </mesh>
          <mesh position={[0, 1.05, 0]}>
            <octahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#BAE6FD" emissive="#38BDF8" emissiveIntensity={1.6} />
          </mesh>
        </group>
      </group>

      {/* Sleek Architectural Benches */}
      <Suspense fallback={null}>
        <StreetBench position={[-4.2, 0, 3.3]} rotationY={Math.PI * 0.14} />
        <StreetBench position={[4.2, 0, 3.3]} rotationY={-Math.PI * 0.14} />
      </Suspense>

      {/* Architectural Planter Trees */}
      {treePositions.map((pos, idx) => (
        <UrbanTree key={idx} position={pos} />
      ))}
    </group>
  );
}
