import { Suspense, useMemo, useRef } from 'react';
import { Html, Sparkles, Stars, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { ClampedOrbitControls } from './ClampedOrbitControls';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import type { RemotePlayer } from '../../lib/useTownMultiplayer';

export interface ThemedInteriorProps {
  profile: AvatarProfile;
  selfId: string;
  remotePlayers: RemotePlayer[];
  bubbles: Record<string, string>;
  emojis: Record<string, string>;
  drink: string;
  voiceActive: boolean;
  hideLabels?: boolean;
  onOpenFeatureModal: () => void;
}

function ClonedInteriorProp({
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

function AmbientPatron({
  name,
  shirtColor,
  hairColor = '#3E2E28',
  position,
  rotationY = 0,
  hideLabels
}: {
  name: string;
  shirtColor: string;
  hairColor?: string;
  position: [number, number, number];
  rotationY?: number;
  hideLabels?: boolean;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = Math.sin(clock.getElapsedTime() * 1.8 + position[0]) * 0.015;
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={ref}>
        <mesh position={[0, 0.56, 0]} castShadow>
          <capsuleGeometry args={[0.17, 0.36, 8, 12]} />
          <meshStandardMaterial color={shirtColor} roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.06, 0]} castShadow>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color="#F8D8C6" roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.12, -0.02]}>
          <sphereGeometry args={[0.17, 14, 14]} />
          <meshStandardMaterial color={hairColor} roughness={0.7} />
        </mesh>
      </group>
      {!hideLabels && (
        <Html position={[0, 1.48, 0]} center zIndexRange={[5, 0]}>
          <span className="pointer-events-none whitespace-nowrap rounded-full border border-white/20 bg-slate-950/75 px-2 py-0.5 text-[10px] font-medium text-slate-100 shadow backdrop-blur-sm">
            {name}
          </span>
        </Html>
      )}
    </group>
  );
}

/**
 * Shared indoor room shell (floor, left/right/back walls, overhead trim, clamped camera)
 * reused across all 4 themed rooms to avoid duplicated room architecture.
 */
function ThemedRoomBase({
  bgHex,
  floorHex,
  wallHex,
  trimHex,
  hemiSky = '#BAE6FD',
  hemiGround = '#1E293B',
  pointColor,
  width = 12,
  depth = 10,
  children
}: {
  bgHex: string;
  floorHex: string;
  wallHex: string;
  trimHex: string;
  hemiSky?: string;
  hemiGround?: string;
  pointColor: string;
  width?: number;
  depth?: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <color attach="background" args={[bgHex]} />
      <Stars radius={65} depth={30} count={1100} factor={2.8} saturation={0.35} fade />

      <hemisphereLight args={[hemiSky, hemiGround, 0.78]} />
      <directionalLight
        position={[4, 9, 6]}
        intensity={1.05}
        color="#FFF8EB"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[0, 3.8, 0]} intensity={1.7} distance={18} color={pointColor} />

      <ClampedOrbitControls
        initialCameraPosition={[0, 4.3, 7.6]}
        initialTarget={[0, 1.0, -0.4]}
        minDistance={3.2}
        maxDistance={11.5}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI * 0.42}
        minCameraY={1.3}
        targetMinY={0.7}
        targetMaxY={2.0}
        targetXZLimit={3.8}
      />

      <group>
        {/* Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[width, depth]} />
          <meshStandardMaterial color={floorHex} roughness={0.62} metalness={0.18} />
        </mesh>

        {/* Back Wall */}
        <mesh position={[0, 2.3, -depth / 2]} receiveShadow>
          <boxGeometry args={[width, 4.6, 0.28]} />
          <meshStandardMaterial color={wallHex} roughness={0.72} />
        </mesh>

        {/* Left & Right Side Walls */}
        <mesh position={[-width / 2, 2.3, 0]} receiveShadow>
          <boxGeometry args={[0.28, 4.6, depth]} />
          <meshStandardMaterial color={wallHex} roughness={0.72} />
        </mesh>
        <mesh position={[width / 2, 2.3, 0]} receiveShadow>
          <boxGeometry args={[0.28, 4.6, depth]} />
          <meshStandardMaterial color={wallHex} roughness={0.72} />
        </mesh>

        {/* Ambient LED Cove Strip */}
        <mesh position={[0, 4.35, -depth / 2 + 0.2]}>
          <boxGeometry args={[width - 0.8, 0.08, 0.1]} />
          <meshStandardMaterial color={trimHex} emissive={trimHex} emissiveIntensity={1.6} />
        </mesh>
      </group>

      {children}
    </>
  );
}

/**
 * 🎬 피치 블라썸 영화관 — Warm Velvet Private Screening Theater
 */
export function CinemaInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const screenMatRef = useRef<Mesh>(null);
  const friendsInCinema = remotePlayers.filter((p) => p.statusBadge.includes('영화'));

  useFrame(({ clock }) => {
    if (screenMatRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 1.8) * 0.004;
      screenMatRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <ThemedRoomBase
      bgHex="#12091E"
      floorHex="#2E132D"
      wallHex="#1D1029"
      trimHex="#FB7185"
      hemiSky="#FBCFE8"
      pointColor="#FB7185"
    >
      {/* Glowing Widescreen Theater Canvas */}
      <group
        position={[0, 2.45, -4.7]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        <mesh>
          <boxGeometry args={[7.8, 3.6, 0.18]} />
          <meshStandardMaterial color="#0F172A" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh ref={screenMatRef} position={[0, 0, 0.11]}>
          <planeGeometry args={[7.2, 3.1]} />
          <meshStandardMaterial
            color="#FFE4E6"
            emissive="#FB7185"
            emissiveIntensity={1.15}
            roughness={0.3}
          />
        </mesh>
        {!hideLabels && (
          <Html position={[0, 0, 0.25]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={onOpenFeatureModal}
              className="cursor-pointer rounded-full border border-rose-200/50 bg-slate-950/75 px-4 py-1.5 text-xs font-bold text-rose-100 shadow-lg backdrop-blur-md hover:bg-rose-500/80"
            >
              🎬 클릭하여 영화 탐색 · 추천 열기
            </button>
          </Html>
        )}
      </group>

      {/* Warm Amber Aisle Guides */}
      {[-3.2, 3.2].map((ax) => (
        <mesh key={ax} position={[ax, 0.015, 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.12, 7.6]} />
          <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={1.6} />
        </mesh>
      ))}

      {/* Velvet Cinema Seats (Front & Back Rows) */}
      {[-0.2, 2.4].map((rowZ, rIdx) =>
        [-2.0, -0.7, 0.7, 2.0].map((seatX, sIdx) => (
          <group key={`${rIdx}-${sIdx}`} position={[seatX, 0, rowZ]}>
            <mesh position={[0, 0.32, 0]} castShadow>
              <boxGeometry args={[0.75, 0.38, 0.65]} />
              <meshStandardMaterial color="#9D174D" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.75, 0.26]} castShadow>
              <boxGeometry args={[0.75, 0.72, 0.18]} />
              <meshStandardMaterial color="#BE185D" roughness={0.65} />
            </mesh>
          </group>
        ))
      )}

      {/* Side Popcorn & Snack Cart */}
      <Suspense fallback={null}>
        <ClonedInteriorProp
          url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
          position={[4.5, 0, -2.5]}
          rotation={[0, -Math.PI * 0.35, 0]}
          scale={0.72}
        />
      </Suspense>

      <AmbientPatron
        name="하은 (🍿 감상중)"
        shirtColor="#F9A8D4"
        position={[-2.0, 0, 0.35]}
        rotationY={Math.PI}
        hideLabels={hideLabels}
      />
      <AmbientPatron
        name="준호 (🎬 팝콘타임)"
        shirtColor="#93C5FD"
        position={[2.0, 0, 0.35]}
        rotationY={Math.PI}
        hideLabels={hideLabels}
      />

      <PastelAvatar
        profile={{ ...profile, statusBadge: '🍿 영화 감상 중' }}
        position={[0, 0, 1.55]}
        rotationY={Math.PI}
        isMoving={false}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideLabels={hideLabels}
      />

      {friendsInCinema.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -1.35 : 1.35, 0, 1.55]}
          rotationY={Math.PI}
          isMoving={false}
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}

/**
 * 🎮 베리 파스텔 오락실 — Neon Retro-Cyber Arcade Hall
 */
export function ArcadeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const haloRef = useRef<Group>(null);
  const friendsInArcade = remotePlayers.filter((p) => p.statusBadge.includes('슈팅') || p.statusBadge.includes('게임'));

  useFrame(({ clock }) => {
    if (haloRef.current) haloRef.current.rotation.y = clock.getElapsedTime() * 0.7;
  });

  const screenPalette = ['#38BDF8', '#F472B6', '#34D399', '#FBBF24'];

  return (
    <ThemedRoomBase
      bgHex="#09071A"
      floorHex="#13102B"
      wallHex="#191438"
      trimHex="#38BDF8"
      hemiSky="#7DD3FC"
      pointColor="#38BDF8"
    >
      <Sparkles count={40} scale={[10, 4, 8]} position={[0, 2.2, 0]} size={1.6} color="#F472B6" />

      {/* Neon Carpet Grid Strips */}
      {[-3, -1, 1, 3].map((gx) => (
        <mesh key={gx} position={[gx, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.06, 9]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.4} />
        </mesh>
      ))}
      {[-3, -1, 1, 3].map((gz) => (
        <mesh key={gz} position={[0, 0.012, gz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11, 0.06]} />
          <meshStandardMaterial color="#F472B6" emissive="#EC4899" emissiveIntensity={1.2} />
        </mesh>
      ))}

      {/* Back Feature Dual Arcade Station */}
      <group
        position={[0, 0, -3.5]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        {[-1.2, 0, 1.2].map((ax, idx) => (
          <group key={idx} position={[ax, 1.05, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.92, 2.1, 0.82]} />
              <meshStandardMaterial color="#1E1B4B" metalness={0.65} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.32, 0.42]}>
              <planeGeometry args={[0.68, 0.54]} />
              <meshStandardMaterial
                color="#E0F2FE"
                emissive={screenPalette[idx % screenPalette.length]!}
                emissiveIntensity={1.65}
              />
            </mesh>
            <mesh position={[0, 0.9, 0.42]}>
              <boxGeometry args={[0.76, 0.2, 0.06]} />
              <meshStandardMaterial color="#F472B6" emissive="#EC4899" emissiveIntensity={1.8} />
            </mesh>
          </group>
        ))}
        {!hideLabels && (
          <Html position={[0, 2.55, 0.5]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={onOpenFeatureModal}
              className="cursor-pointer rounded-full border border-sky-300/60 bg-slate-950/85 px-4 py-1.5 text-xs font-bold text-sky-200 shadow-lg backdrop-blur-md hover:bg-sky-500/80"
            >
              🕹️ 파스텔 슈팅 게임 & 랭킹 열기
            </button>
          </Html>
        )}
      </group>

      {/* Side Neon Cabinets */}
      {[-4.8, 4.8].map((sx, sideIdx) =>
        [-1.8, 0.2, 2.2].map((sz, idx) => (
          <group
            key={`${sideIdx}-${idx}`}
            position={[sx, 1.0, sz]}
            rotation={[0, sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.9, 2.0, 0.75]} />
              <meshStandardMaterial color="#0F172A" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.28, 0.38]}>
              <planeGeometry args={[0.62, 0.5]} />
              <meshStandardMaterial
                color="#FFF1F2"
                emissive={screenPalette[(idx + sideIdx) % screenPalette.length]!}
                emissiveIntensity={1.4}
              />
            </mesh>
          </group>
        ))
      )}

      {/* Overhead Rotating Hologram Halo */}
      <group ref={haloRef} position={[0, 3.65, -0.5]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.65, 0.055, 10, 48]} />
          <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.9} />
        </mesh>
      </group>

      <AmbientPatron
        name="태오 (🔥 콤보 42)"
        shirtColor="#67E8F9"
        position={[-1.4, 0, -2.0]}
        rotationY={Math.PI}
        hideLabels={hideLabels}
      />

      <PastelAvatar
        profile={{ ...profile, statusBadge: '🎮 오락실' }}
        position={[0, 0, 1.55]}
        rotationY={Math.PI}
        isMoving={false}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideLabels={hideLabels}
      />

      {friendsInArcade.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? 1.45 : -1.45, 0, 1.55]}
          rotationY={Math.PI}
          isMoving={false}
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}

/**
 * ☕ 스트로베리 마카롱 카페 — Pastel Dessert Bakery & Social Lounge
 */
export function CafeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const friendsInCafe = remotePlayers.filter((p) => p.statusBadge.includes('수다') || p.statusBadge.includes('카페'));
  const macaronColors = ['#FF9EBB', '#9BE3C8', '#FDE68A', '#C9B6F2'];

  return (
    <ThemedRoomBase
      bgHex="#261822"
      floorHex="#D4AF8B"
      wallHex="#FFF5F7"
      trimHex="#FF9EBB"
      hemiSky="#FFE4E6"
      hemiGround="#7C5840"
      pointColor="#FFE4C4"
    >
      {/* Dessert Showcase Bar */}
      <group
        position={[0, 0, -3.2]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 1.04, 1.0]} />
          <meshStandardMaterial color="#FCE7F3" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.28, 0.05]}>
          <boxGeometry args={[2.6, 0.48, 0.72]} />
          <meshPhysicalMaterial color="#FFFFFF" roughness={0.08} transparent opacity={0.34} />
        </mesh>
        {/* Colorful Macarons inside Glass Case */}
        {macaronColors.map((col, idx) => (
          <mesh key={col} position={[-0.85 + idx * 0.56, 1.15, 0.08]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 0.12, 16]} />
            <meshStandardMaterial color={col} roughness={0.4} />
          </mesh>
        ))}
        {!hideLabels && (
          <Html position={[0, 1.95, 0]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={onOpenFeatureModal}
              className="cursor-pointer rounded-full border border-rose-200 bg-white/90 px-4 py-1 text-xs font-bold text-rose-500 shadow-lg hover:bg-rose-50"
            >
              🍓 음료 주문 · 수다방 열기
            </button>
          </Html>
        )}
      </group>

      {/* Cozy Lounge Props */}
      <Suspense fallback={null}>
        <ClonedInteriorProp
          url="/assets/models/coffee_cart/CoffeeCart_01_1k.gltf"
          position={[3.8, 0, -2.8]}
          rotation={[0, -Math.PI * 0.25, 0]}
          scale={0.78}
        />
        <ClonedInteriorProp
          url="/assets/models/sofa/Sofa_01_1k.gltf"
          position={[-3.8, 0, 1.2]}
          rotation={[0, Math.PI * 0.42, 0]}
          scale={0.86}
        />
        <ClonedInteriorProp url="/assets/models/lantern/Lantern_01_1k.gltf" position={[-2.2, 0, 0.4]} scale={1.1} />
        <ClonedInteriorProp url="/assets/models/lantern/Lantern_01_1k.gltf" position={[2.2, 0, 0.4]} scale={1.1} />
      </Suspense>

      {/* Two Pastel Bistro Tables */}
      {[-2.2, 2.2].map((tx) => (
        <group key={tx} position={[tx, 0, 0.2]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.62, 0.62, 0.06, 20]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.14, 0.72, 12]} />
            <meshStandardMaterial color="#4A3B32" roughness={0.5} />
          </mesh>
        </group>
      ))}

      <AmbientPatron
        name="채린 (🍓 딸기스무디)"
        shirtColor="#FF9EBB"
        position={[-2.2, 0, -0.7]}
        rotationY={0}
        hideLabels={hideLabels}
      />
      <AmbientPatron
        name="도윤 (🍵 마카롱)"
        shirtColor="#9BE3C8"
        position={[2.2, 0, -0.7]}
        rotationY={0}
        hideLabels={hideLabels}
      />

      <PastelAvatar
        profile={{ ...profile, statusBadge: '☕ 마카롱 카페' }}
        position={[0, 0, 1.6]}
        rotationY={Math.PI}
        isMoving={false}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideLabels={hideLabels}
      />

      {friendsInCafe.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -1.45 : 1.45, 0, 1.6]}
          rotationY={Math.PI}
          isMoving={false}
          drink={f.drink}
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}

/**
 * 🎤 스타라이트 노래방 — Sparkling Purple Party Stage Lounge
 */
export function KaraokeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const discoBallRef = useRef<Group>(null);
  const eqRefs = useRef<(Mesh | null)[]>([]);
  const friendsInKaraoke = remotePlayers.filter((p) => p.statusBadge.includes('열창') || p.statusBadge.includes('노래'));

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (discoBallRef.current) {
      discoBallRef.current.rotation.y = t * 0.9;
    }
    eqRefs.current.forEach((bar, i) => {
      if (!bar) return;
      const h = 0.55 + Math.abs(Math.sin(t * 3.4 + i * 0.7)) * 1.45;
      bar.scale.y = h;
    });
  });

  return (
    <ThemedRoomBase
      bgHex="#120928"
      floorHex="#1A1038"
      wallHex="#23164A"
      trimHex="#A78BFA"
      hemiSky="#DDD6FE"
      pointColor="#C084FC"
    >
      <Sparkles count={55} scale={[9, 4, 8]} position={[0, 2.3, 0]} size={2.0} color="#E9D5FF" />

      {/* Rotating Faceted Disco Mirror Ball */}
      <group ref={discoBallRef} position={[0, 3.65, -0.8]}>
        <mesh>
          <icosahedronGeometry args={[0.45, 1]} />
          <meshStandardMaterial
            color="#F8FAFC"
            emissive="#A78BFA"
            emissiveIntensity={1.35}
            metalness={0.92}
            roughness={0.1}
            flatShading
          />
        </mesh>
      </group>

      {/* Equalizer LED Backdrop Wall */}
      <group
        position={[0, 1.5, -4.6]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              eqRefs.current[i] = el;
            }}
            position={[-2.8 + i * 0.7, 0.3, 0]}
          >
            <boxGeometry args={[0.38, 1.2, 0.14]} />
            <meshStandardMaterial
              color="#E9D5FF"
              emissive={i % 2 === 0 ? '#A855F7' : '#38BDF8'}
              emissiveIntensity={1.7}
            />
          </mesh>
        ))}
      </group>

      {/* Raised Circular Spotlight Stage */}
      <group
        position={[0, 0, -1.6]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <cylinderGeometry args={[2.05, 2.2, 0.16, 36]} />
          <meshStandardMaterial color="#312E81" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.92, 2.05, 36]} />
          <meshStandardMaterial color="#C084FC" emissive="#A855F7" emissiveIntensity={2.0} />
        </mesh>

        {/* Standing Retro Microphone */}
        <group position={[0.48, 0.16, 0.35]}>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.02, 0.025, 1.3, 10]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.32, 0]}>
            <sphereGeometry args={[0.065, 12, 12]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.85} emissive="#C084FC" emissiveIntensity={0.6} />
          </mesh>
        </group>

        {!hideLabels && (
          <Html position={[0, 2.35, 0]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={onOpenFeatureModal}
              className="cursor-pointer rounded-full border border-violet-300/60 bg-slate-950/85 px-4 py-1.5 text-xs font-bold text-violet-200 shadow-lg backdrop-blur-md hover:bg-violet-500/80"
            >
              🎤 예약 큐 · 유튜브 MR 무대 열기
            </button>
          </Html>
        )}
      </group>

      {/* Party Lounge Sofa */}
      <Suspense fallback={null}>
        <ClonedInteriorProp
          url="/assets/models/sofa/Sofa_01_1k.gltf"
          position={[-3.6, 0, 1.6]}
          rotation={[0, Math.PI * 0.32, 0]}
          scale={0.86}
        />
        <ClonedInteriorProp
          url="/assets/models/sofa/Sofa_01_1k.gltf"
          position={[3.6, 0, 1.6]}
          rotation={[0, -Math.PI * 0.32, 0]}
          scale={0.86}
        />
      </Suspense>

      <AmbientPatron
        name="수빈 (👏 앵콜!)"
        shirtColor="#C4B5FD"
        position={[-2.4, 0, 2.1]}
        rotationY={Math.PI * 0.78}
        hideLabels={hideLabels}
      />

      <PastelAvatar
        profile={{ ...profile, statusBadge: '🎤 무대 열창 중' }}
        position={[0, 0.16, -1.6]}
        rotationY={0}
        isMoving={false}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideLabels={hideLabels}
      />

      {friendsInKaraoke.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -1.1 : 1.1, 0.16, -1.6]}
          rotationY={0}
          isMoving={false}
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}
