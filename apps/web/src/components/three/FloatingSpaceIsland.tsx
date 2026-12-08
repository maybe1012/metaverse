import { Suspense, useMemo, useRef } from 'react';
import {
  Float,
  Html,
  MeshReflectorMaterial,
  Sparkles,
  Stars,
  useGLTF
} from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { BackSide, type Group, type ShaderMaterial } from 'three';
import { usePbrTextureSet } from './usePbrMaterialProps';

interface FloatingSpaceIslandProps {
  onGroundClick: (x: number, z: number) => void;
  oxQuestion?: string;
  sharedVideoId?: string;
  onOpenSharedScreen?: () => void;
  onOxPadSelect?: (choice: 'O' | 'X') => void;
  hideLabels?: boolean;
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
    vec3 twilight = vec3(0.08, 0.11, 0.23);
    vec3 horizonGlow = vec3(0.18, 0.22, 0.36);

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
      <sphereGeometry args={[120, 32, 32]} />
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

function ClonedProp({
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
      <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 0.09, 0.54]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#B58B68"
          roughness={0.55}
        />
      </mesh>
      <mesh position={[0, 0.76, -0.22]} rotation={[-0.14, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 0.3, 0.08]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#B58B68"
          roughness={0.55}
        />
      </mesh>
      {[-0.7, 0.7].map((lx) => (
        <group key={lx}>
          <mesh position={[lx, 0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.46]} />
            <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[lx, 0.6, -0.02]} castShadow>
            <boxGeometry args={[0.06, 0.28, 0.44]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Overhead catenary Edison string lights criss-crossing the cozy courtyard.
 */
function StringLightsSpan({
  from,
  to,
  bulbs = 7
}: {
  from: [number, number, number];
  to: [number, number, number];
  bulbs?: number;
}) {
  const points = useMemo(() => {
    return Array.from({ length: bulbs }, (_, idx) => {
      const t = (idx + 1) / (bulbs + 1);
      const sag = Math.sin(t * Math.PI) * 0.45;
      return [
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t - sag,
        from[2] + (to[2] - from[2]) * t
      ] as [number, number, number];
    });
  }, [bulbs, from, to]);

  return (
    <group>
      {points.map((pt, idx) => (
        <mesh key={idx} position={pt}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshStandardMaterial color="#FFF7E2" emissive="#FCD34D" emissiveIntensity={1.9} />
        </mesh>
      ))}
    </group>
  );
}

function StringLightPoles() {
  const poles: [number, number, number][] = [
    [-4.6, 0, -4.4],
    [4.6, 0, -4.4],
    [-4.6, 0, 4.4],
    [4.6, 0, 4.4]
  ];

  return (
    <group>
      {poles.map(([px, , pz], idx) => (
        <mesh key={idx} position={[px, 1.9, pz]} castShadow>
          <cylinderGeometry args={[0.05, 0.065, 3.8, 10]} />
          <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.3} />
        </mesh>
      ))}
      <StringLightsSpan from={[-4.6, 3.7, -4.4]} to={[4.6, 3.7, 4.4]} bulbs={9} />
      <StringLightsSpan from={[4.6, 3.7, -4.4]} to={[-4.6, 3.7, 4.4]} bulbs={9} />
      <StringLightsSpan from={[-4.6, 3.7, -4.4]} to={[4.6, 3.7, -4.4]} bulbs={7} />
    </group>
  );
}

function DistantSkyscraperCluster() {
  const towers = useMemo(
    () => [
      { pos: [-24, -2, -21] as [number, number, number], w: 4.6, h: 20, d: 4.6, glow: '#60A5FA' },
      { pos: [-19, -4, -26] as [number, number, number], w: 3.8, h: 15, d: 3.8, glow: '#38BDF8' },
      { pos: [24, -1, -22] as [number, number, number], w: 5, h: 23, d: 5, glow: '#A78BFA' },
      { pos: [28, -5, -16] as [number, number, number], w: 3.8, h: 16, d: 3.8, glow: '#34D399' },
      { pos: [-25, -3, 18] as [number, number, number], w: 4.2, h: 18, d: 4.2, glow: '#F472B6' },
      { pos: [25, -3, 19] as [number, number, number], w: 4.6, h: 19, d: 4.6, glow: '#60A5FA' }
    ],
    []
  );

  return (
    <group>
      {towers.map((t, idx) => (
        <Float key={idx} speed={0.8 + idx * 0.1} floatIntensity={0.8}>
          <group position={t.pos}>
            <mesh position={[0, -t.h / 2 - 0.8, 0]}>
              <cylinderGeometry args={[t.w * 0.95, t.w * 0.35, 2.0, 6]} />
              <meshStandardMaterial color="#1F2937" metalness={0.6} roughness={0.45} />
            </mesh>
            <mesh>
              <boxGeometry args={[t.w, t.h, t.d]} />
              <meshPhysicalMaterial
                color="#1E293B"
                metalness={0.75}
                roughness={0.18}
                clearcoat={0.6}
              />
            </mesh>
            {Array.from({ length: 5 }, (_, fi) => {
              const fy = -t.h * 0.35 + fi * (t.h * 0.16);
              return (
                <mesh key={fi} position={[0, fy, 0]}>
                  <boxGeometry args={[t.w + 0.04, 0.28, t.d + 0.04]} />
                  <meshStandardMaterial
                    color="#E2E8F0"
                    emissive={fi % 2 === 0 ? '#FDE68A' : '#93C5FD'}
                    emissiveIntensity={0.55}
                  />
                </mesh>
              );
            })}
            <mesh position={[0, 0, t.d / 2 + 0.04]}>
              <boxGeometry args={[0.14, t.h * 0.9, 0.06]} />
              <meshStandardMaterial color={t.glow} emissive={t.glow} emissiveIntensity={1.35} />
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
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.85, 0.4, 14]} />
        <meshStandardMaterial color="#64748B" roughness={0.65} metalness={0.15} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 1.7, 10]} />
        <meshStandardMaterial color="#5C4433" roughness={0.88} />
      </mesh>
      <mesh position={[0, 2.35, 0]} castShadow>
        <dodecahedronGeometry args={[0.85, 1]} />
        <meshStandardMaterial color="#3B6E52" roughness={0.82} />
      </mesh>
      <mesh position={[-0.5, 2.05, 0.35]} castShadow>
        <dodecahedronGeometry args={[0.58, 1]} />
        <meshStandardMaterial color="#4A8261" roughness={0.82} />
      </mesh>
      <mesh position={[0.52, 2.12, -0.28]} castShadow>
        <dodecahedronGeometry args={[0.6, 1]} />
        <meshStandardMaterial color="#2F5C43" roughness={0.82} />
      </mesh>
    </group>
  );
}

function CozyCourtyardGround({
  onGroundClick
}: {
  onGroundClick: (x: number, z: number) => void;
}) {
  const pavementTex = usePbrTextureSet('pavement', 5, 5);
  const woodTex = usePbrTextureSet('wood', 4, 4);
  const concreteTex = usePbrTextureSet('concrete', 5, 5);

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  return (
    <group>
      {/* Compact Sky-Island Architectural Concrete Base (radius 13.0m) */}
      <mesh position={[0, -0.45, 0]} receiveShadow onClick={handleGround}>
        <cylinderGeometry args={[13.1, 12.4, 0.9, 64]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          roughnessMap={concreteTex.roughnessMap}
          color="#94A3B8"
          roughness={0.78}
          metalness={0.1}
        />
      </mesh>

      {/* Outer Cobblestone Courtyard */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <ringGeometry args={[4.9, 12.6, 64]} />
        <meshStandardMaterial
          map={pavementTex.map}
          normalMap={pavementTex.normalMap}
          roughnessMap={pavementTex.roughnessMap}
          color="#CBD5E1"
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Warm Central Walnut Wood Lounge Deck */}
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <circleGeometry args={[4.95, 64]} />
        <meshStandardMaterial
          map={woodTex.map}
          normalMap={woodTex.normalMap}
          roughnessMap={woodTex.roughnessMap}
          color="#B58966"
          roughness={0.68}
        />
      </mesh>

      {/* Brushed Brass Trim Ring */}
      <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.85, 5.02, 64]} />
        <meshStandardMaterial color="#FCD34D" metalness={0.7} roughness={0.32} />
      </mesh>
    </group>
  );
}

export function FloatingSpaceIsland({
  onGroundClick,
  oxQuestion,
  sharedVideoId,
  onOpenSharedScreen,
  onOxPadSelect,
  hideLabels
}: FloatingSpaceIslandProps) {
  const spireRef = useRef<Group>(null);

  const treePositions = useMemo<[number, number, number][]>(
    () => [
      [-10.4, 0, -1.6],
      [10.4, 0, -1.6],
      [-5.2, 0, -10.2],
      [5.2, 0, -10.2]
    ],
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
      <CityCosmosDome />
      <Stars radius={90} depth={40} count={2400} factor={3.4} saturation={0.35} fade speed={0.5} />
      <Sparkles count={45} scale={[30, 12, 30]} position={[0, 4, 0]} size={1.6} speed={0.25} color="#BAE6FD" />

      <mesh position={[34, 20, -36]}>
        <sphereGeometry args={[2.8, 24, 24]} />
        <meshStandardMaterial color="#F1F5F9" emissive="#CBD5E1" emissiveIntensity={0.9} />
      </mesh>
      <DistantSkyscraperCluster />

      <Suspense
        fallback={
          <mesh position={[0, -0.45, 0]} receiveShadow onClick={handleGround}>
            <cylinderGeometry args={[13.1, 12.4, 0.9, 64]} />
            <meshStandardMaterial color="#475569" roughness={0.8} />
          </mesh>
        }
      >
        <CozyCourtyardGround onGroundClick={onGroundClick} />
      </Suspense>

      {/* Compact Rooftop Underside & Anti-Gravity Core */}
      <group position={[0, -0.9, 0]}>
        <mesh position={[0, -1.1, 0]}>
          <cylinderGeometry args={[12.4, 7.0, 2.2, 32]} />
          <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.4} />
        </mesh>
        <mesh position={[0, -2.7, 0]}>
          <cylinderGeometry args={[6.8, 2.8, 1.3, 24]} />
          <meshStandardMaterial color="#0F172A" metalness={0.82} roughness={0.35} />
        </mesh>
        <mesh position={[0, -3.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.8, 0.18, 12, 48]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={2.0} />
        </mesh>
      </group>

      {/* Glass Observation Perimeter Railing */}
      <mesh position={[0, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[12.6, 0.04, 8, 64]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[12.6, 12.6, 0.64, 64, 1, true]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.1}
          transparent
          opacity={0.2}
          side={2}
        />
      </mesh>

      {/* Overhead Edison String Lights */}
      <StringLightPoles />

      {/* Compact Reflecting Water Feature in Center */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.45, 1.55, 0.4, 32]} />
          <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.25, 32]} />
          <MeshReflectorMaterial
            blur={[200, 80]}
            resolution={256}
            mixBlur={0.7}
            mixStrength={16}
            roughness={0.15}
            depthScale={1.0}
            color="#1E3A5F"
            metalness={0.6}
            mirror={0.75}
          />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.46, 0.28, 20]} />
          <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.35} />
        </mesh>
        <group ref={spireRef} position={[0, 1.15, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.1, 0.24, 1.2, 16]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.92} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#BAE6FD" emissive="#38BDF8" emissiveIntensity={1.6} />
          </mesh>
        </group>
      </group>

      {/* Cozy Lounge Furniture & Shared Courtyard Screen */}
      <Suspense fallback={null}>
        <StreetBench position={[-3.2, 0, 1.9]} rotationY={Math.PI * 0.18} />
        <StreetBench position={[3.2, 0, 1.9]} rotationY={-Math.PI * 0.18} />
        <ClonedProp
          url="/assets/models/sofa/Sofa_01_1k.gltf"
          position={[-3.2, 0.02, -1.8]}
          rotation={[0, Math.PI * 0.25, 0]}
          scale={0.85}
        />
        <ClonedProp
          url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
          position={[3.4, 0.02, -1.9]}
          rotation={[0, -Math.PI * 0.35, 0]}
          scale={0.68}
        />
        <ClonedProp url="/assets/models/lantern/Lantern_01_1k.gltf" position={[-2.1, 0.03, 0.5]} scale={1.1} />
        <ClonedProp url="/assets/models/lantern/Lantern_01_1k.gltf" position={[2.1, 0.03, 0.5]} scale={1.1} />
      </Suspense>

      {/* Shared Courtyard Outdoor Screen Stand (Watch YouTube Together!) */}
      <group
        position={[0, 0, 8.6]}
        rotation={[0, Math.PI, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenSharedScreen?.();
        }}
      >
        <mesh position={[-1.5, 1.2, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 2.4, 10]} />
          <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[1.5, 1.2, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 2.4, 10]} />
          <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.85, 0]} castShadow>
          <boxGeometry args={[3.5, 2.0, 0.16]} />
          <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.85, 0.09]}>
          <planeGeometry args={[3.2, 1.75]} />
          <meshStandardMaterial
            color={sharedVideoId ? '#E0F2FE' : '#1E293B'}
            emissive={sharedVideoId ? '#38BDF8' : '#6366F1'}
            emissiveIntensity={sharedVideoId ? 1.15 : 0.65}
          />
        </mesh>
        {!hideLabels && (
          <Html position={[0, 3.1, 0]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={() => onOpenSharedScreen?.()}
              className="cursor-pointer whitespace-nowrap rounded-full border border-sky-300/40 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200 shadow-md backdrop-blur-md hover:bg-slate-900"
            >
              📺 {sharedVideoId ? '공유 스크린 재생 중' : '공유 스크린 열기'}
            </button>
          </Html>
        )}
      </group>

      {/* Interactive OX Quiz Floor Pads in South Courtyard */}
      {(['O', 'X'] as const).map((choice) => {
        const px = choice === 'O' ? -3.0 : 3.0;
        const color = choice === 'O' ? '#34D399' : '#FB7185';
        return (
          <group
            key={choice}
            position={[px, 0.03, 5.8]}
            onClick={(e) => {
              e.stopPropagation();
              onOxPadSelect?.(choice);
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.85, 1.08, 32]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={oxQuestion ? 1.5 : 0.65}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
              <circleGeometry args={[0.84, 24]} />
              <meshStandardMaterial color="#0F172A" transparent opacity={0.45} />
            </mesh>
            {!hideLabels && (
              <Html position={[0, 0.35, 0]} center zIndexRange={[4, 0]}>
                <button
                  type="button"
                  onClick={() => onOxPadSelect?.(choice)}
                  className="cursor-pointer rounded-full border border-white/25 bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-sm"
                >
                  {choice === 'O' ? '⭕ O' : '❌ X'}
                </button>
              </Html>
            )}
          </group>
        );
      })}

      {/* Lush Planter Trees */}
      {treePositions.map((pos, idx) => (
        <UrbanTree key={idx} position={pos} />
      ))}
    </group>
  );
}
