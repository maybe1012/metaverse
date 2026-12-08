import { useMemo, useRef } from 'react';
import { Float, RoundedBox, Sparkles, Stars } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { BackSide, CanvasTexture, Color, RepeatWrapping, type Group, type ShaderMaterial } from 'three';
import { ZONES } from '../../world/zones';

interface FloatingSpaceIslandProps {
  onGroundClick: (x: number, z: number) => void;
}

function createPastelTurfTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#B8EDD0';
  ctx.fillRect(0, 0, 256, 256);

  // Soft organic pastel grass speckles & tiny blossoms (hash avoids grid lines)
  for (let i = 0; i < 380; i += 1) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 4.56) * 43758.5453) % 1;
    const x = h1 * 256;
    const y = h2 * 256;
    ctx.fillStyle = i % 5 === 0 ? '#A5E5C3' : i % 5 === 1 ? '#D0F5E1' : '#C3F0D8';
    ctx.beginPath();
    ctx.arc(x, y, i % 7 === 0 ? 2.6 : 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

const NEBULA_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const NEBULA_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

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
    vec3 d = normalize(vWorldDir);
    float up = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 deepSpace = vec3(0.075, 0.055, 0.19);
    vec3 twilight = vec3(0.19, 0.11, 0.34);
    vec3 horizonRose = vec3(0.36, 0.18, 0.41);

    float n1 = noise(d * 3.2 + vec3(uTime * 0.015, 0.0, uTime * 0.01));
    float n2 = noise(d * 6.5 - vec3(0.0, uTime * 0.02, 0.0));
    float nebula = smoothstep(0.42, 0.85, n1 * 0.65 + n2 * 0.35);

    vec3 col = mix(deepSpace, twilight, smoothstep(0.1, 0.65, up));
    col = mix(col, horizonRose, smoothstep(0.45, 0.05, abs(d.y)) * 0.45);
    col += nebula * vec3(0.26, 0.14, 0.35);
    col += smoothstep(0.62, 0.95, n2) * vec3(0.11, 0.24, 0.28);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function CosmicSkyDome() {
  const shaderRef = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  useFrame(({ clock }) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime!.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh>
      <sphereGeometry args={[125, 32, 32]} />
      <shaderMaterial
        ref={shaderRef}
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={NEBULA_VERT}
        fragmentShader={NEBULA_FRAG}
      />
    </mesh>
  );
}

function OrbitingCosmosProps() {
  const orbitRef = useRef<Group>(null);
  const planetRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (orbitRef.current) {
      orbitRef.current.rotation.y = t * 0.04;
    }
    if (planetRef.current) {
      planetRef.current.rotation.y = t * 0.18;
    }
  });

  return (
    <group>
      {/* Distant Pastel Ringed Planet */}
      <Float speed={1.2} floatIntensity={1.2} rotationIntensity={0.2}>
        <group ref={planetRef} position={[-34, 18, -42]}>
          <mesh>
            <sphereGeometry args={[4.4, 28, 28]} />
            <meshStandardMaterial color="#FF9EBB" roughness={0.45} emissive="#7C3AED" emissiveIntensity={0.18} />
          </mesh>
          <mesh rotation={[Math.PI * 0.38, 0.2, 0.3]}>
            <torusGeometry args={[6.9, 0.42, 12, 48]} />
            <meshStandardMaterial color="#FFE59E" emissive="#FFE082" emissiveIntensity={0.55} roughness={0.3} />
          </mesh>
        </group>
      </Float>

      {/* Warm Glowing Moon */}
      <Float speed={0.9} floatIntensity={0.9}>
        <mesh position={[38, 22, -36]}>
          <sphereGeometry args={[3.1, 24, 24]} />
          <meshStandardMaterial color="#FFF3C4" emissive="#FFE59E" emissiveIntensity={1.15} />
        </mesh>
      </Float>

      {/* Floating Satellite Crystal Islets around main island */}
      <group ref={orbitRef}>
        {[
          { pos: [-27, -1.5, -14] as [number, number, number], color: '#9BE3C8', scale: 1.1 },
          { pos: [28, 1.8, -12] as [number, number, number], color: '#FF9EBB', scale: 0.9 },
          { pos: [-26, 2.5, 16] as [number, number, number], color: '#C9B6F2', scale: 1.0 },
          { pos: [26, -2.2, 17] as [number, number, number], color: '#A6DCFA', scale: 1.25 }
        ].map((islet, idx) => (
          <Float key={idx} speed={1.5 + idx * 0.2} floatIntensity={1.1}>
            <group position={islet.pos} scale={islet.scale}>
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[1.9, 1.5, 0.55, 7]} />
                <meshStandardMaterial color="#C8F5DC" roughness={0.7} />
              </mesh>
              <mesh position={[0, -1.1, 0]}>
                <coneGeometry args={[1.65, 2.6, 7]} />
                <meshStandardMaterial color="#675485" roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.4, 0]}>
                <octahedronGeometry args={[0.55, 0]} />
                <meshStandardMaterial
                  color={islet.color}
                  emissive={islet.color}
                  emissiveIntensity={1.25}
                />
              </mesh>
            </group>
          </Float>
        ))}
      </group>
    </group>
  );
}

function SakuraTree({ position }: { position: [number, number, number] }) {
  const crownRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (crownRef.current) {
      crownRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 1.1 + position[0]) * 0.03;
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 2.0, 12]} />
        <meshStandardMaterial color="#9C725A" roughness={0.85} />
      </mesh>
      <group ref={crownRef}>
        <mesh position={[0, 2.55, 0]} castShadow>
          <sphereGeometry args={[1.3, 18, 18]} />
          <meshStandardMaterial color="#FFC4D8" roughness={0.65} />
        </mesh>
        <mesh position={[-0.78, 2.25, 0.45]} castShadow>
          <sphereGeometry args={[0.85, 16, 16]} />
          <meshStandardMaterial color="#FFDCE8" roughness={0.65} />
        </mesh>
        <mesh position={[0.78, 2.3, -0.35]} castShadow>
          <sphereGeometry args={[0.88, 16, 16]} />
          <meshStandardMaterial color="#FFAEC9" roughness={0.65} />
        </mesh>
      </group>
    </group>
  );
}

function SpaceLanternPost({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 2.2, 10]} />
        <meshStandardMaterial color="#E6DCF7" roughness={0.45} />
      </mesh>
      <mesh position={[0, 2.35, 0]}>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color="#FFF6CE" emissive="#FFE082" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

export function FloatingSpaceIsland({ onGroundClick }: FloatingSpaceIslandProps) {
  const turfTexture = useMemo(() => createPastelTurfTexture(), []);
  const fountainCrystalRef = useRef<Group>(null);
  const waterfallRef = useRef<Group>(null);

  const treePositions = useMemo<[number, number, number][]>(
    () => [
      [-6.8, 0, 10.5],
      [6.8, 0, 10.5],
      [-16.2, 0, -2.5],
      [16.2, 0, -2.5],
      [-6.2, 0, -16.5],
      [6.2, 0, -16.5]
    ],
    []
  );

  const perimeterPosts = useMemo(() => {
    const count = 16;
    return Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count;
      return [Math.cos(angle) * 20.6, 0, Math.sin(angle) * 20.6] as [number, number, number];
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (fountainCrystalRef.current) {
      fountainCrystalRef.current.rotation.y = t * 0.9;
      fountainCrystalRef.current.position.y = 2.05 + Math.sin(t * 2.2) * 0.14;
    }
    if (waterfallRef.current) {
      waterfallRef.current.children.forEach((drop, idx) => {
        const phase = (t * 1.4 + idx * 0.35) % 1;
        drop.position.y = -0.3 - phase * 6.5;
        const s = 1 - phase * 0.5;
        drop.scale.set(s, s, s);
      });
    }
  });

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  const rockUnderside = useMemo(
    () => [
      { pos: [0, -5.2, 0] as [number, number, number], r: 14.0, h: 8.8, color: '#5D4A7A' },
      { pos: [-9, -3.9, -5] as [number, number, number], r: 7.0, h: 6.2, color: '#6E588F' },
      { pos: [9.5, -4.1, -4] as [number, number, number], r: 7.2, h: 6.4, color: '#534170' },
      { pos: [-7, -4.2, 7.5] as [number, number, number], r: 6.4, h: 6.0, color: '#6A548A' },
      { pos: [7.5, -4.0, 7.5] as [number, number, number], r: 6.5, h: 6.2, color: '#4B3A66' }
    ],
    []
  );

  return (
    <group>
      {/* Cosmic Nebula Sky & Stars */}
      <CosmicSkyDome />
      <Stars radius={95} depth={45} count={2800} factor={4.2} saturation={0.7} fade speed={0.7} />
      <Sparkles count={90} scale={[46, 16, 46]} position={[0, 5, 0]} size={2.6} speed={0.35} color="#FFE59E" />
      <OrbitingCosmosProps />

      {/* Main Floating Island Top Deck */}
      <mesh position={[0, -0.45, 0]} receiveShadow onClick={handleGround}>
        <cylinderGeometry args={[21.4, 20.6, 0.9, 64]} />
        <meshStandardMaterial
          map={turfTexture}
          color={new Color('#D6F8E3')}
          roughness={0.86}
        />
      </mesh>

      {/* Island Rim Stone Trim & Cosmic Halo */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[20.3, 21.45, 64]} />
        <meshStandardMaterial color="#E5D8FA" roughness={0.65} />
      </mesh>
      <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[22.1, 0.14, 10, 72]} />
        <meshStandardMaterial color="#C9B6F2" emissive="#9D82DE" emissiveIntensity={1.1} />
      </mesh>

      {/* Sculpted Faceted Space Island Underside */}
      {rockUnderside.map((rock, idx) => (
        <mesh key={idx} position={rock.pos} rotation={[Math.PI, idx * 0.6, 0]}>
          <coneGeometry args={[rock.r, rock.h, 8]} />
          <meshStandardMaterial color={rock.color} roughness={0.88} flatShading />
        </mesh>
      ))}

      {/* Glowing Mana Crystals embedded under the island */}
      {[
        { pos: [-11, -3.2, 8] as [number, number, number], color: '#9BE3C8' },
        { pos: [12, -3.6, 6] as [number, number, number], color: '#FF9EBB' },
        { pos: [0, -6.2, 10] as [number, number, number], color: '#C9B6F2' },
        { pos: [-8, -4.0, -11] as [number, number, number], color: '#A6DCFA' }
      ].map((crystal, idx) => (
        <mesh key={idx} position={crystal.pos} rotation={[0.4, idx, 0.3]}>
          <octahedronGeometry args={[1.4, 0]} />
          <meshStandardMaterial
            color={crystal.color}
            emissive={crystal.color}
            emissiveIntensity={1.3}
            roughness={0.25}
          />
        </mesh>
      ))}

      {/* Starlight Waterfall off South Edge */}
      <group position={[0, 0, 20.8]}>
        <mesh position={[0, -0.1, -0.6]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.1, 20]} />
          <meshStandardMaterial color="#9BE3F5" emissive="#6DD5FA" emissiveIntensity={0.6} />
        </mesh>
        <group ref={waterfallRef}>
          {Array.from({ length: 8 }, (_, idx) => (
            <mesh key={idx} position={[(idx % 3 - 1) * 0.45, -1, 0.3]}>
              <sphereGeometry args={[0.32, 10, 10]} />
              <meshStandardMaterial
                color="#B8F1FF"
                emissive="#7CE8FF"
                emissiveIntensity={1.1}
                transparent
                opacity={0.75}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Cream Stone Central Plaza Circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow onClick={handleGround}>
        <circleGeometry args={[7.4, 48]} />
        <meshStandardMaterial color="#FFF7EC" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[7.15, 7.45, 48]} />
        <meshStandardMaterial color="#FFE082" emissive="#FFD54F" emissiveIntensity={0.55} />
      </mesh>

      {/* Central Starlight Fountain */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.15, 2.4, 0.6, 28]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.85, 28]} />
          <meshStandardMaterial
            color="#9CE8FF"
            emissive="#5CD6FF"
            emissiveIntensity={0.45}
            roughness={0.12}
          />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.48, 1.2, 16]} />
          <meshStandardMaterial color="#FFEAF2" roughness={0.4} />
        </mesh>
        <group ref={fountainCrystalRef} position={[0, 2.05, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial
              color="#FFB7CE"
              emissive="#FF85A9"
              emissiveIntensity={1.3}
              roughness={0.2}
            />
          </mesh>
        </group>
      </group>

      {/* Cozy Benches */}
      {[-3.9, 3.9].map((bx) => (
        <RoundedBox key={bx} args={[1.85, 0.42, 0.68]} radius={0.16} position={[bx, 0.25, 3.0]} castShadow>
          <meshStandardMaterial color="#F7C6D7" roughness={0.55} />
        </RoundedBox>
      ))}

      {/* Glowing Stepping-Stone Paths to 5 Spaces */}
      {ZONES.map((zone) => {
        const [tx, tz] = zone.interactionPoint;
        return Array.from({ length: 5 }, (_, i) => {
          const ratio = (i + 1.5) / 6.5;
          return (
            <mesh
              key={`${zone.id}-${i}`}
              position={[tx * ratio, 0.025, tz * ratio]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={handleGround}
            >
              <circleGeometry args={[0.56, 18]} />
              <meshStandardMaterial color="#FFF7EC" roughness={0.8} />
            </mesh>
          );
        });
      })}

      {/* Perimeter Space Lanterns & Connecting Rail */}
      <mesh position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[20.6, 0.055, 8, 64]} />
        <meshStandardMaterial color="#EADFFB" roughness={0.5} />
      </mesh>
      {perimeterPosts.map((pos, idx) => (
        <SpaceLanternPost key={idx} position={pos} />
      ))}

      {/* Sakura Trees */}
      {treePositions.map((pos, idx) => (
        <SakuraTree key={idx} position={pos} />
      ))}
    </group>
  );
}
