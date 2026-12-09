import { Suspense, useMemo, useRef } from 'react';
import {
  ContactShadows,
  Html,
  RoundedBox,
  Sparkles,
  Stars,
  useGLTF
} from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { BackSide, DoubleSide, Shape, type Group, type ShaderMaterial } from 'three';
import { usePbrTextureSet } from './usePbrMaterialProps';
import { findNearestSeatInGroup, type PlazaSeat } from '../../world/plazaSeats';

interface FloatingSpaceIslandProps {
  onGroundClick: (x: number, z: number) => void;
  onSelectSeat?: (seat: PlazaSeat) => void;
  oxQuestion?: string;
  sharedVideoId?: string;
  onOpenSharedScreen?: () => void;
  onOxPadSelect?: (choice: 'O' | 'X') => void;
  hideLabels?: boolean;
}

const STATION_COSMOS_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STATION_COSMOS_FRAG = /* glsl */ `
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
    vec3 deepVoid = vec3(0.015, 0.025, 0.065);
    vec3 orbitalBlue = vec3(0.04, 0.09, 0.21);
    vec3 nebulaCyan = vec3(0.06, 0.24, 0.36);
    vec3 nebulaViolet = vec3(0.16, 0.09, 0.28);

    float band = noise(d * 2.8 + vec3(uTime * 0.008, 0.0, uTime * 0.006));
    float wisp = noise(d * 5.2 - vec3(0.0, uTime * 0.005, uTime * 0.009));
    vec3 col = mix(deepVoid, orbitalBlue, smoothstep(0.1, 0.85, up));
    col += smoothstep(0.45, 0.88, band) * nebulaCyan * 0.65;
    col += smoothstep(0.55, 0.92, wisp) * nebulaViolet * 0.55;
    col += smoothstep(0.32, 0.0, abs(d.y)) * vec3(0.04, 0.14, 0.24) * 0.45;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function SpaceStationCosmosDome() {
  const matRef = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => {
    if (matRef.current) matRef.current.uniforms.uTime!.value = clock.getElapsedTime();
  });

  return (
    <mesh>
      <sphereGeometry args={[125, 32, 32]} />
      <shaderMaterial
        ref={matRef}
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={STATION_COSMOS_VERT}
        fragmentShader={STATION_COSMOS_FRAG}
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

/**
 * Luminous ringed exoplanet and orbital moon on the horizon outside the station viewport.
 */
function OrbitingPlanetsHorizon() {
  return (
    <group>
      {/* Main Ringed Planet */}
      <group position={[-38, 14, -44]} rotation={[0.28, 0.2, -0.32]}>
        <mesh>
          <sphereGeometry args={[8.5, 40, 40]} />
          <meshStandardMaterial color="#1E3A5F" roughness={0.65} metalness={0.1} />
        </mesh>
        <mesh>
          <sphereGeometry args={[8.85, 32, 32]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.14} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[11.2, 16.4, 64]} />
          <meshStandardMaterial
            color="#BAE6FD"
            emissive="#38BDF8"
            emissiveIntensity={0.35}
            transparent
            opacity={0.48}
            side={DoubleSide}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[17.2, 19.2, 64]} />
          <meshStandardMaterial
            color="#C4B5FD"
            emissive="#8B5CF6"
            emissiveIntensity={0.28}
            transparent
            opacity={0.3}
            side={DoubleSide}
          />
        </mesh>
      </group>

      {/* Distant Moon & Orbital Sun Glint */}
      <mesh position={[35, 22, -40]}>
        <sphereGeometry args={[2.9, 28, 28]} />
        <meshStandardMaterial color="#E2E8F0" emissive="#BAE6FD" emissiveIntensity={0.85} />
      </mesh>
    </group>
  );
}

/**
 * Swept aerodynamic wing geometry helper for realistic spacecraft silhouettes.
 */
function createDeltaWingShape(span: number, rootChord: number, tipChord: number, sweepBack: number) {
  const s = new Shape();
  s.moveTo(0, rootChord * 0.5);
  s.lineTo(span, -sweepBack + tipChord * 0.5);
  s.lineTo(span, -sweepBack - tipChord * 0.5);
  s.lineTo(0, -rootChord * 0.5);
  s.closePath();
  return s;
}

/**
 * 1. Sleek Private Star-Coupe (개인용 우주선) — Swept delta wings, tinted canopy & twin ion nacelles
 */
function PrivateStarCoupeModel() {
  const rightWing = useMemo(() => createDeltaWingShape(2.4, 2.2, 0.55, 1.35), []);
  const leftWing = useMemo(() => createDeltaWingShape(-2.4, 2.2, 0.55, 1.35), []);

  return (
    <group scale={1.15}>
      {/* Tapered Ceramic-White Aerodynamic Nose & Hull */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.56, 3.6, 16]} />
        <meshStandardMaterial color="#F1F5F9" metalness={0.68} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0, 2.15]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.16, 0.8, 16]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* Tinted Bubble Flight Canopy */}
      <mesh position={[0, 0.34, 0.35]} scale={[0.75, 0.55, 1.55]}>
        <sphereGeometry args={[0.52, 16, 12]} />
        <meshPhysicalMaterial color="#38BDF8" roughness={0.08} metalness={0.3} clearcoat={1} />
      </mesh>
      {/* Swept Wings */}
      <mesh position={[0.35, -0.04, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <extrudeGeometry args={[rightWing, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.74} roughness={0.24} />
      </mesh>
      <mesh position={[-0.35, -0.04, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <extrudeGeometry args={[leftWing, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.74} roughness={0.24} />
      </mesh>
      {/* Twin Outboard Nacelles & Plasma Exhaust */}
      {[-0.85, 0.85].map((nx) => (
        <group key={nx} position={[nx, 0.06, -1.1]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 1.8, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.86} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, -1.0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.04, 1.6, 10]} />
            <meshBasicMaterial color="#7DD3FC" transparent opacity={0.58} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * 2. Luxury Orbital Cruise Liner (유람용 우주선) — Multi-deck promenade hull & golden observation windows
 */
function LuxuryCruiseLinerModel() {
  return (
    <group scale={1.45}>
      {/* Sculpted Main Keel */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.55, 0.95, 7.2, 20]} />
        <meshStandardMaterial color="#F8FAFC" metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 4.35]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.55, 1.6, 20]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.68} roughness={0.22} />
      </mesh>
      {/* Upper Observation Promenade Deck + Lit Cabin Window Strip */}
      <mesh position={[0, 0.72, -0.3]} scale={[0.85, 0.6, 3.8]}>
        <sphereGeometry args={[0.75, 18, 14]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.56, 0.1]}>
        <boxGeometry args={[1.38, 0.16, 4.4]} />
        <meshStandardMaterial color="#FEF08A" emissive="#FBBF24" emissiveIntensity={1.35} />
      </mesh>
      {/* Side Stabilizer Struts & Cruiser Pods */}
      {[-1.35, 1.35].map((sx) => (
        <group key={sx} position={[sx, -0.05, -1.4]}>
          <mesh position={[-sx * 0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[0.14, 0.95, 1.4]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.28} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 3.2, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0, -1.85]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.24, 0.05, 2.2, 12]} />
            <meshBasicMaterial color="#A7F3D0" transparent opacity={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * 3. Stealth Tactical Interceptor (전투용 우주선) — Angular stealth wings & twin amber afterburners
 */
function StealthInterceptorModel() {
  const rightFin = useMemo(() => createDeltaWingShape(2.8, 1.7, 0.35, 1.9), []);
  const leftFin = useMemo(() => createDeltaWingShape(-2.8, 1.7, 0.35, 1.9), []);

  return (
    <group scale={1.1}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.42, 4.2, 8]} />
        <meshStandardMaterial color="#1E293B" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.24, 0.5]} scale={[0.55, 0.42, 1.35]}>
        <sphereGeometry args={[0.45, 12, 10]} />
        <meshPhysicalMaterial color="#F59E0B" emissive="#D97706" emissiveIntensity={0.45} roughness={0.1} />
      </mesh>
      <mesh position={[0.25, 0, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <extrudeGeometry args={[rightFin, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 }]} />
        <meshStandardMaterial color="#0F172A" metalness={0.9} roughness={0.24} />
      </mesh>
      <mesh position={[-0.25, 0, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <extrudeGeometry args={[leftFin, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 }]} />
        <meshStandardMaterial color="#0F172A" metalness={0.9} roughness={0.24} />
      </mesh>
      {/* Twin Afterburners */}
      {[-0.36, 0.36].map((ax) => (
        <mesh key={ax} position={[ax, 0, -2.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.02, 2.4, 10]} />
          <meshBasicMaterial color="#FB7185" transparent opacity={0.72} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Sparse distant deep-space vessel traffic drifting gracefully across the vast galaxy vista.
 * Replaces any close-range orbiting satellites/rings with open, uninterrupted cosmic horizon.
 */
function DistantSpacecraftTraffic() {
  const coupeRef = useRef<Group>(null);
  const cruiserRef = useRef<Group>(null);
  const fighterRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Rare calm distant Star-Coupe flyby (~9s visible every 68s)
    if (coupeRef.current) {
      const slot = (t + 18) % 68;
      if (slot < 9.5) {
        coupeRef.current.visible = true;
        const cycle = slot / 9.5;
        const x = -78 + cycle * 156;
        const y = 3.2 + Math.sin(cycle * Math.PI) * 1.4;
        const z = -54 + Math.cos(cycle * Math.PI) * 5;
        coupeRef.current.position.set(x, y, z);
        coupeRef.current.rotation.set(0.05, Math.PI * 0.48, -0.14);
      } else {
        coupeRef.current.visible = false;
      }
    }

    // Rare distant Luxury Cruiser (~12s visible every 95s)
    if (cruiserRef.current) {
      const slot = (t + 44) % 95;
      if (slot < 12) {
        cruiserRef.current.visible = true;
        const cycle = slot / 12;
        const x = 84 - cycle * 168;
        const y = 4.0 + Math.sin(cycle * Math.PI * 2) * 0.5;
        const z = -66;
        cruiserRef.current.position.set(x, y, z);
        cruiserRef.current.rotation.set(0.04, -Math.PI * 0.5, 0.06);
      } else {
        cruiserRef.current.visible = false;
      }
    }

    // Occasional Stealth Interceptor (~5s visible every 82s)
    if (fighterRef.current) {
      const slot = (t + 6) % 82;
      if (slot < 5.2) {
        fighterRef.current.visible = true;
        const p = slot / 5.2;
        fighterRef.current.position.set(-76 + p * 152, 2.4 + p * 1.5, -60 + p * 6);
        fighterRef.current.rotation.set(-0.05, Math.PI * 0.44, 0.24);
      } else {
        fighterRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      <group ref={coupeRef} scale={0.48}>
        <PrivateStarCoupeModel />
      </group>
      <group ref={cruiserRef} scale={0.44}>
        <LuxuryCruiseLinerModel />
      </group>
      <group ref={fighterRef} scale={0.45}>
        <StealthInterceptorModel />
      </group>
    </group>
  );
}

/**
 * 4 Sleek Perimeter Holo-Pylon Lighting Towers around the central hub.
 */
function StationPylonLights() {
  const pylons: [number, number, number][] = [
    [-4.8, 0, -4.6],
    [4.8, 0, -4.6],
    [-4.8, 0, 4.6],
    [4.8, 0, 4.6]
  ];

  return (
    <group>
      {pylons.map(([px, , pz], idx) => {
        const angle = Math.atan2(-px, -pz);
        return (
          <group key={idx} position={[px, 0, pz]} rotation={[0, angle, 0]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.3, 0.28, 8]} />
              <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.28} />
            </mesh>
            <mesh position={[0, 1.85, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.1, 3.4, 10]} />
              <meshStandardMaterial color="#64748B" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh position={[0, 3.48, 0.35]} rotation={[0.24, 0, 0]}>
              <boxGeometry args={[0.14, 0.12, 0.9]} />
              <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 3.35, 0.72]}>
              <boxGeometry args={[0.22, 0.06, 0.28]} />
              <meshStandardMaterial color="#E0F2FE" emissive="#38BDF8" emissiveIntensity={2.1} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Modular pressurized sci-fi hydroponic bio-domes along the observation deck rim.
 */
function HydroponicBioDome({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.88, 0.96, 0.36, 16]} />
        <meshStandardMaterial color="#1E293B" metalness={0.82} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.37, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.76, 0.88, 24]} />
        <meshStandardMaterial color="#34D399" emissive="#10B981" emissiveIntensity={1.4} />
      </mesh>
      {/* Bio-Flora Tree inside Dome */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 1.0, 10]} />
        <meshStandardMaterial color="#5C4433" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.52, 0]}>
        <sphereGeometry args={[0.45, 14, 14]} />
        <meshStandardMaterial color="#34D399" roughness={0.72} />
      </mesh>
      <mesh position={[-0.26, 1.32, 0.2]}>
        <sphereGeometry args={[0.3, 12, 12]} />
        <meshStandardMaterial color="#4ADE80" roughness={0.72} />
      </mesh>
      {/* Pressurized Crystal Bio-Dome Shield */}
      <mesh position={[0, 0.36, 0]}>
        <sphereGeometry args={[0.86, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.12}
          transparent
          opacity={0.24}
        />
      </mesh>
    </group>
  );
}

function SciFiLoungeBench({
  position,
  rotationY = 0,
  onClickSeat
}: {
  position: [number, number, number];
  rotationY?: number;
  onClickSeat?: (e: ThreeEvent<MouseEvent>) => void;
}) {
  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={onClickSeat}
    >
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 0.1, 0.56]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.35} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.72, -0.22]} rotation={[-0.14, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 0.28, 0.08]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.38} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[1.55, 0.04, 0.44]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.2} />
      </mesh>
      {[-0.68, 0.68].map((lx) => (
        <mesh key={lx} position={[lx, 0.19, 0]} castShadow>
          <boxGeometry args={[0.1, 0.38, 0.44]} />
          <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Compact 13m Titanium Space Station Observation Deck with radial metallic conduits.
 */
function SpaceStationDeck({ onGroundClick }: { onGroundClick: (x: number, z: number) => void }) {
  const concreteTex = usePbrTextureSet('concrete', 4, 4);
  const deckTex = usePbrTextureSet('asphalt', 6, 6);

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  const radialAngles = useMemo(() => Array.from({ length: 8 }, (_, idx) => (idx * Math.PI) / 4), []);

  return (
    <group>
      {/* Heavy Aerospace Titanium Hull Foundation (r = 13.1m) */}
      <mesh position={[0, -0.45, 0]} receiveShadow onClick={handleGround}>
        <cylinderGeometry args={[13.1, 12.2, 0.9, 64]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          roughnessMap={concreteTex.roughnessMap}
          color="#475569"
          roughness={0.38}
          metalness={0.76}
        />
      </mesh>

      {/* Outer Dark Composite Docking Apron */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <ringGeometry args={[4.9, 12.6, 64]} />
        <meshStandardMaterial
          map={deckTex.map}
          normalMap={deckTex.normalMap}
          roughnessMap={deckTex.roughnessMap}
          color="#243552"
          roughness={0.46}
          metalness={0.58}
        />
      </mesh>

      {/* 8 Radial Structural Expansion Ribs */}
      {radialAngles.map((ang, idx) => (
        <mesh
          key={idx}
          position={[Math.sin(ang) * 8.75, 0.019, Math.cos(ang) * 8.75]}
          rotation={[0, ang, 0]}
          receiveShadow
        >
          <boxGeometry args={[0.14, 0.015, 7.6]} />
          <meshStandardMaterial color="#64748B" metalness={0.85} roughness={0.28} />
        </mesh>
      ))}

      {/* Inner Pearl-Silver Observation Lounge Core */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleGround}>
        <circleGeometry args={[4.95, 64]} />
        <meshStandardMaterial
          map={concreteTex.map}
          normalMap={concreteTex.normalMap}
          color="#D6E0EC"
          roughness={0.38}
          metalness={0.32}
        />
      </mesh>

      {/* Cyan Energy Conduit Rings */}
      <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.85, 5.02, 64]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.65} />
      </mesh>
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[11.6, 11.74, 64]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.15} />
      </mesh>
    </group>
  );
}

/**
 * Central Holographic Gyroscope Monument (fits cleanly inside FOUNTAIN_RADIUS = 1.65m).
 */
function CentralHologramCore() {
  const outerRingRef = useRef<Group>(null);
  const innerRingRef = useRef<Group>(null);
  const crystalRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (outerRingRef.current) {
      outerRingRef.current.rotation.y = t * 0.55;
      outerRingRef.current.rotation.x = Math.sin(t * 0.4) * 0.25;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = t * 0.8;
      innerRingRef.current.rotation.x = t * 0.45;
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y = -t * 0.9;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.44, 1.56, 0.4, 32]} />
        <meshStandardMaterial color="#334155" roughness={0.34} metalness={0.62} />
      </mesh>
      {/* Lightweight glossy pastel-sky crystal basin (replaces expensive per-frame MeshReflectorMaterial) */}
      <mesh position={[0, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.28, 32]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          emissive="#7DD3FC"
          emissiveIntensity={0.28}
          roughness={0.08}
          metalness={0.28}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </mesh>
      <mesh position={[0, 0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.88, 32]} />
        <meshStandardMaterial color="#FBCFE8" emissive="#F9A8D4" emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <torusGeometry args={[1.32, 0.035, 10, 48]} />
        <meshStandardMaterial color="#93C5FD" emissive="#7DD3FC" emissiveIntensity={1.15} />
      </mesh>

      {/* Multi-axis Rotating Pastel Hologram Gyroscope */}
      <group position={[0, 1.55, 0]}>
        <group ref={outerRingRef}>
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[0.72, 0.028, 10, 36]} />
            <meshStandardMaterial color="#93C5FD" emissive="#7DD3FC" emissiveIntensity={1.25} />
          </mesh>
        </group>
        <group ref={innerRingRef}>
          <mesh rotation={[0, Math.PI / 4, Math.PI / 3]}>
            <torusGeometry args={[0.52, 0.024, 10, 32]} />
            <meshStandardMaterial color="#FBCFE8" emissive="#F472B6" emissiveIntensity={1.15} />
          </mesh>
        </group>
        <group ref={crystalRef}>
          <mesh>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#FFF1F2" emissive="#F9A8D4" emissiveIntensity={1.45} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function FloatingSpaceIsland({
  onGroundClick,
  onSelectSeat,
  oxQuestion,
  sharedVideoId,
  onOpenSharedScreen,
  onOxPadSelect,
  hideLabels
}: FloatingSpaceIslandProps) {
  const bioDomePositions = useMemo<[number, number, number][]>(
    () => [
      [-10.4, 0, -1.6],
      [10.4, 0, -1.6],
      [-5.2, 0, -10.2],
      [5.2, 0, -10.2]
    ],
    []
  );

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundClick(e.point.x, e.point.z);
  };

  return (
    <group>
      <SpaceStationCosmosDome />
      <Stars radius={95} depth={50} count={1400} factor={3.6} saturation={0.4} fade speed={0.35} />
      <Sparkles count={22} scale={[28, 10, 28]} position={[0, 4, 0]} size={1.4} speed={0.22} color="#BAE6FD" />

      <OrbitingPlanetsHorizon />
      <DistantSpacecraftTraffic />

      <Suspense
        fallback={
          <mesh position={[0, -0.45, 0]} receiveShadow onClick={handleGround}>
            <cylinderGeometry args={[13.1, 12.2, 0.9, 64]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.75} />
          </mesh>
        }
      >
        <SpaceStationDeck onGroundClick={onGroundClick} />
      </Suspense>

      {/* Station Hull Underside & Ion Thruster Reactor Core */}
      <group position={[0, -0.9, 0]}>
        <mesh position={[0, -1.1, 0]}>
          <cylinderGeometry args={[12.2, 6.8, 2.2, 32]} />
          <meshStandardMaterial color="#1E293B" metalness={0.84} roughness={0.32} />
        </mesh>
        <mesh position={[0, -2.7, 0]}>
          <cylinderGeometry args={[6.6, 2.6, 1.3, 24]} />
          <meshStandardMaterial color="#0F172A" metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0, -3.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.9, 0.22, 12, 48]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={2.2} />
        </mesh>
      </group>

      {/* Panoramic Reinforced Viewport Glass Railing */}
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[12.6, 0.045, 8, 64]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[12.6, 12.6, 0.56, 64, 1, true]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          roughness={0.08}
          metalness={0.12}
          transparent
          opacity={0.18}
          side={DoubleSide}
        />
      </mesh>

      <StationPylonLights />
      <CentralHologramCore />
      <ContactShadows
        position={[0, 0.024, 0]}
        opacity={0.3}
        scale={24}
        blur={2.0}
        far={2.4}
        resolution={256}
        frames={1}
      />

      {/* Lounge Seating, Orbital Barista Cart & Ambient Glow */}
      <Suspense fallback={null}>
        <SciFiLoungeBench
          position={[-3.2, 0, 1.9]}
          rotationY={Math.PI * 0.18}
          onClickSeat={(e) => {
            e.stopPropagation();
            const seat = findNearestSeatInGroup('bench-left', e.point.x, e.point.z);
            if (seat) onSelectSeat?.(seat);
          }}
        />
        <SciFiLoungeBench
          position={[3.2, 0, 1.9]}
          rotationY={-Math.PI * 0.18}
          onClickSeat={(e) => {
            e.stopPropagation();
            const seat = findNearestSeatInGroup('bench-right', e.point.x, e.point.z);
            if (seat) onSelectSeat?.(seat);
          }}
        />
        <group
          onClick={(e) => {
            e.stopPropagation();
            const seat = findNearestSeatInGroup('sofa-nw', e.point.x, e.point.z);
            if (seat) onSelectSeat?.(seat);
          }}
        >
          <ClonedProp
            url="/assets/models/sofa/Sofa_01_1k.gltf"
            position={[-3.2, 0.02, -1.8]}
            rotation={[0, Math.PI * 0.25, 0]}
            scale={0.85}
          />
        </group>
        <ClonedProp
          url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
          position={[3.4, 0.02, -1.9]}
          rotation={[0, -Math.PI * 0.35, 0]}
          scale={0.68}
        />
        <ClonedProp url="/assets/models/lantern/Lantern_01_1k.gltf" position={[-2.1, 0.03, 0.5]} scale={1.1} />
        <ClonedProp url="/assets/models/lantern/Lantern_01_1k.gltf" position={[2.1, 0.03, 0.5]} scale={1.1} />
      </Suspense>

      {/* Shared Holographic Deck Viewscreen (compact courtyard kiosk inside viewport) */}
      <group
        position={[-4.2, 0, 3.9]}
        rotation={[0, Math.PI * 0.28, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenSharedScreen?.();
        }}
      >
        <mesh position={[-1.02, 0.88, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.08, 1.76, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[1.02, 0.88, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.08, 1.76, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.24} />
        </mesh>
        <RoundedBox position={[0, 1.38, 0]} args={[2.35, 1.36, 0.12]} radius={0.05} castShadow>
          <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.22} />
        </RoundedBox>
        <mesh position={[0, 1.38, 0.07]}>
          <planeGeometry args={[2.14, 1.16]} />
          <meshStandardMaterial
            color={sharedVideoId ? '#E0F2FE' : '#1E293B'}
            emissive={sharedVideoId ? '#38BDF8' : '#0284C7'}
            emissiveIntensity={sharedVideoId ? 1.2 : 0.7}
          />
        </mesh>
        {!hideLabels && (
          <Html position={[0, 2.28, 0]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={() => onOpenSharedScreen?.()}
              className="cursor-pointer whitespace-nowrap rounded-full border border-white/85 bg-white/88 px-3 py-1 text-[11px] font-semibold tracking-tight text-[#3A2D28] shadow-md backdrop-blur-md transition hover:scale-105"
            >
              📺 {sharedVideoId ? '공유 스크린 재생 중' : '공유 스크린 열기'}
            </button>
          </Html>
        )}
      </group>

      {/* South Courtyard Garden Lounge Terraces (Polyhaven 1K Bistro Seating & Botanical Planters) */}
      <Suspense fallback={null}>
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            position={[side * 2.55, 0, 5.45]}
            rotation={[0, side * -Math.PI * 0.16, 0]}
          >
            <ClonedProp
              url="/assets/models/coffee_table_round/coffee_table_round_01_1k.gltf"
              position={[0, 0.02, 0]}
              scale={[0.72, 1.38, 0.72]}
            />
            <ClonedProp
              url="/assets/models/lantern/Lantern_01_1k.gltf"
              position={[0, 0.7, 0]}
              scale={0.75}
            />
            <group
              onClick={(e) => {
                e.stopPropagation();
                const seat = findNearestSeatInGroup(
                  side < 0 ? 'terrace-left' : 'terrace-right',
                  e.point.x,
                  e.point.z
                );
                if (seat) onSelectSeat?.(seat);
              }}
            >
              <ClonedProp
                url="/assets/models/armchair/ArmChair_01_1k.gltf"
                position={[side * 0.92, 0.02, 0.12]}
                rotation={[0, side * -Math.PI * 0.52, 0]}
                scale={0.82}
              />
            </group>
            {/* Lightweight Pastel Ceramic Planter (replaces 1.85MB potted_plant_02 GLTF) */}
            <group position={[side * -0.95, 0.02, -0.35]}>
              <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.22, 0.17, 0.32, 16]} />
                <meshStandardMaterial color="#FFF7F0" roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.31, 0]}>
                <cylinderGeometry args={[0.23, 0.23, 0.04, 16]} />
                <meshStandardMaterial color="#FBCFE8" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.48, 0]} castShadow>
                <sphereGeometry args={[0.22, 14, 12]} />
                <meshStandardMaterial color="#86EFAC" roughness={0.75} />
              </mesh>
              <mesh position={[-0.12, 0.56, 0.08]} castShadow>
                <sphereGeometry args={[0.14, 12, 10]} />
                <meshStandardMaterial color="#A7F3D0" roughness={0.75} />
              </mesh>
              <mesh position={[0.12, 0.54, -0.06]} castShadow>
                <sphereGeometry args={[0.13, 12, 10]} />
                <meshStandardMaterial color="#6EE7B7" roughness={0.75} />
              </mesh>
              <mesh position={[0.04, 0.66, 0.06]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshStandardMaterial color="#FF9EBB" emissive="#FF9EBB" emissiveIntensity={0.45} />
              </mesh>
            </group>
          </group>
        ))}
      </Suspense>

      {/* Interactive OX Holo-Pads (only appear cleanly when an OX quiz is actively running) */}
      {Boolean(oxQuestion) &&
        (['O', 'X'] as const).map((choice) => {
          const px = choice === 'O' ? -1.45 : 1.45;
          const color = choice === 'O' ? '#34D399' : '#FB7185';
          return (
            <group
              key={choice}
              position={[px, 0.03, 5.65]}
              onClick={(e) => {
                e.stopPropagation();
                onOxPadSelect?.(choice);
              }}
            >
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.68, 0.88, 24]} />
                <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.65} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
                <circleGeometry args={[0.67, 24]} />
                <meshStandardMaterial color="#0F172A" transparent opacity={0.55} />
              </mesh>
              {!hideLabels && (
                <Html position={[0, 0.32, 0]} center zIndexRange={[4, 0]}>
                  <button
                    type="button"
                    onClick={() => onOxPadSelect?.(choice)}
                    className="cursor-pointer whitespace-nowrap rounded-full border border-white/85 bg-white/90 px-3 py-0.5 text-[10px] font-bold text-[#3A2D28] shadow-sm backdrop-blur-sm"
                  >
                    {choice === 'O' ? '⭕ O' : '❌ X'}
                  </button>
                </Html>
              )}
            </group>
          );
        })}

      {/* Pressurized Hydroponic Bio-Domes */}
      {bioDomePositions.map((pos, idx) => (
        <HydroponicBioDome key={idx} position={pos} />
      ))}
    </group>
  );
}
