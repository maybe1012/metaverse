import { Suspense, useMemo, useRef, useState } from 'react';
import { ContactShadows, Html, RoundedBox, Sparkles, Stars, useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { ClampedOrbitControls } from './ClampedOrbitControls';
import { DistinctCafePatron, type DistinctPatronPersona } from './DistinctCafePatron';
import { IndoorPlayerRig, type IndoorTarget } from './IndoorPlayerRig';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import { usePbrTextureSet } from './usePbrMaterialProps';
import type { RemotePlayer } from '../../lib/useTownMultiplayer';
import type { IndoorBounds } from '../../world/movementMath';

import { ARCADE_GAMES, type ArcadeGameId } from '../../games/stressGames';

export interface ThemedInteriorProps {
  profile: AvatarProfile;
  selfId: string;
  remotePlayers: RemotePlayer[];
  bubbles: Record<string, string>;
  emojis: Record<string, string>;
  drink: string;
  voiceActive: boolean;
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  keysPressed: React.MutableRefObject<Set<string>>;
  hideLabels?: boolean;
  onOpenFeatureModal: (arcadeGame?: ArcadeGameId) => void;
}

const INTERIOR_MODELS = {
  roundTable: '/assets/models/coffee_table_round/coffee_table_round_01_1k.gltf',
  woodenTable: '/assets/models/wooden_table_01/WoodenTable_01_1k.gltf',
  greenChair: '/assets/models/green_chair/GreenChair_01_1k.gltf',
  armchair: '/assets/models/armchair/ArmChair_01_1k.gltf',
  barChair: '/assets/models/bar_chair/bar_chair_round_01_1k.gltf',
  sofa: '/assets/models/sofa/Sofa_01_1k.gltf',
  coffeeCart: '/assets/models/coffee_cart/CoffeeCart_01_1k.gltf',
  shelf: '/assets/models/shelf_01/Shelf_01_1k.gltf',
  deskLamp: '/assets/models/desk_lamp/desk_lamp_arm_01_1k.gltf',
  hangingLamp: '/assets/models/hanging_lamp/hanging_industrial_lamp_1k.gltf',
  pottedPlant: '/assets/models/potted_plant/potted_plant_02_1k.gltf',
  lantern: '/assets/models/lantern/Lantern_01_1k.gltf'
} as const;

const ROOM_BOUNDS: IndoorBounds = { minX: -5.0, maxX: 5.0, minZ: -3.9, maxZ: 4.1 };

const PATRON_PRESETS: Record<string, DistinctPatronPersona> = {
  cinemaA: {
    name: '하은',
    preset: 'bob-cardigan',
    topColor: '#F9A8D4',
    bottomColor: '#334155',
    hairColor: '#3B2822',
    skinColor: '#FCE0CE',
    shoeColor: '#1E293B',
    heightScale: 0.96
  },
  cinemaB: {
    name: '준호',
    preset: 'boy-hoodie',
    topColor: '#334155',
    bottomColor: '#1E293B',
    hairColor: '#1E293B',
    skinColor: '#F3D0BC',
    shoeColor: '#E2E8F0',
    heightScale: 1.03
  },
  cafeA: {
    name: '채린',
    preset: 'beret-artist',
    topColor: '#FF9EBB',
    bottomColor: '#5C4033',
    hairColor: '#6D4C3D',
    skinColor: '#F9DAC8',
    shoeColor: '#4A3B32',
    heightScale: 0.98
  },
  cafeB: {
    name: '도윤',
    preset: 'boy-hoodie',
    topColor: '#9BE3C8',
    bottomColor: '#D6C4A8',
    hairColor: '#27272A',
    skinColor: '#F3D0BC',
    shoeColor: '#FFFDF9',
    heightScale: 1.04
  },
  karaokeA: {
    name: '수빈',
    preset: 'bun-headphones',
    topColor: '#C4B5FD',
    bottomColor: '#1E1B4B',
    hairColor: '#3E2E28',
    skinColor: '#FCE0CE',
    shoeColor: '#F8FAFC',
    heightScale: 0.98
  }
};

function ClonedInteriorProp({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1
}: {
  url: string;
  position?: [number, number, number];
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
 * Shared indoor room shell with PBR textured floor/walls, ContactShadows, clamped camera,
 * and click-to-walk floor handling across all 4 themed rooms.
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
  onWalkFloor,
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
  onWalkFloor: (x: number, z: number) => void;
  children: React.ReactNode;
}) {
  const concreteTex = usePbrTextureSet('concrete', 4, 2);
  const woodTex = usePbrTextureSet('wood', 5, 4);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onWalkFloor(e.point.x, e.point.z);
  };

  return (
    <>
      <color attach="background" args={[bgHex]} />
      <Stars radius={65} depth={30} count={1100} factor={2.8} saturation={0.35} fade />

      <hemisphereLight args={[hemiSky, hemiGround, 0.78]} />
      <directionalLight
        position={[5, 10, 6]}
        intensity={1.2}
        color="#FFF8EB"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
      />
      <pointLight position={[0, 3.8, 0]} intensity={1.75} distance={18} color={pointColor} />

      <ClampedOrbitControls
        initialCameraPosition={[0, 4.3, 7.6]}
        initialTarget={[0, 1.0, -0.3]}
        minDistance={3.2}
        maxDistance={11.5}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI * 0.42}
        minCameraY={1.3}
        targetMinY={0.7}
        targetMaxY={2.0}
        targetXZLimit={3.8}
      />

      <ContactShadows
        position={[0, 0.006, 0]}
        opacity={0.35}
        scale={14}
        blur={2.0}
        far={2.4}
        resolution={256}
        frames={1}
      />

      <group>
        {/* PBR Textured Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow onClick={handleFloorClick}>
          <planeGeometry args={[width, depth]} />
          <meshStandardMaterial
            map={woodTex.map}
            normalMap={woodTex.normalMap}
            roughnessMap={woodTex.roughnessMap}
            color={floorHex}
            roughness={0.62}
            metalness={0.14}
          />
        </mesh>

        {/* Textured Acoustic Walls */}
        <mesh position={[0, 2.3, -depth / 2]} receiveShadow>
          <boxGeometry args={[width, 4.6, 0.28]} />
          <meshStandardMaterial
            map={concreteTex.map}
            normalMap={concreteTex.normalMap}
            color={wallHex}
            roughness={0.78}
          />
        </mesh>
        <mesh position={[-width / 2, 2.3, 0]} receiveShadow>
          <boxGeometry args={[0.28, 4.6, depth]} />
          <meshStandardMaterial
            map={concreteTex.map}
            normalMap={concreteTex.normalMap}
            color={wallHex}
            roughness={0.78}
          />
        </mesh>
        <mesh position={[width / 2, 2.3, 0]} receiveShadow>
          <boxGeometry args={[0.28, 4.6, depth]} />
          <meshStandardMaterial
            map={concreteTex.map}
            normalMap={concreteTex.normalMap}
            color={wallHex}
            roughness={0.78}
          />
        </mesh>

        {/* Ambient LED Cove Trim */}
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
 * 🎬 피치 블라썸 영화관 — Warm Velvet Private Screening Theater with VIP Armchairs & Snacks
 */
export function CinemaInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  joystickRef,
  keysPressed,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const screenMatRef = useRef<Mesh>(null);
  const friendsInCinema = remotePlayers.filter((p) => p.statusBadge.includes('영화'));
  const [walkTarget, setWalkTarget] = useState<IndoorTarget | null>(null);
  const seqRef = useRef(0);

  const moveTo = (x: number, z: number, seatRotY?: number) => {
    seqRef.current += 1;
    setWalkTarget({ x, z, seatRotY, seq: seqRef.current });
  };

  useFrame(({ clock }) => {
    if (screenMatRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 1.8) * 0.004;
      screenMatRef.current.scale.set(s, s, 1);
    }
  });

  const frontRowSeats = [-1.95, -0.65, 0.65, 1.95];
  const backRowSeats = [-1.95, 0, 1.95];

  return (
    <ThemedRoomBase
      bgHex="#12091E"
      floorHex="#3B1A38"
      wallHex="#231231"
      trimHex="#FB7185"
      hemiSky="#FBCFE8"
      pointColor="#FB7185"
      onWalkFloor={(x, z) => moveTo(x, z)}
    >
      {/* Glowing Widescreen Theater Screen */}
      <group
        position={[0, 2.2, -4.68]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        <RoundedBox args={[7.4, 3.1, 0.2]} radius={0.05} castShadow>
          <meshStandardMaterial color="#0F172A" metalness={0.6} roughness={0.3} />
        </RoundedBox>
        <mesh ref={screenMatRef} position={[0, 0, 0.12]}>
          <planeGeometry args={[6.8, 2.65]} />
          <meshStandardMaterial
            color="#FFE4E6"
            emissive="#FB7185"
            emissiveIntensity={1.15}
            roughness={0.3}
          />
        </mesh>
        {!hideLabels && (
          <Html position={[0, -1.75, 0.25]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={() => onOpenFeatureModal()}
              className="cursor-pointer whitespace-nowrap rounded-full border border-rose-200/50 bg-slate-950/75 px-4 py-1.5 text-xs font-bold text-rose-100 shadow-lg backdrop-blur-md hover:bg-rose-500/80"
            >
              🎬 클릭하여 영화 탐색 · 추천 열기
            </button>
          </Html>
        )}
      </group>

      {/* Warm Amber Aisle Strip Guides */}
      {[-3.15, 3.15].map((ax) => (
        <mesh key={ax} position={[ax, 0.015, 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.1, 7.6]} />
          <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={1.5} />
        </mesh>
      ))}

      {/* Photoreal Polyhaven VIP Armchairs, Lounge Sofa & Popcorn Cart */}
      <Suspense fallback={null}>
        {frontRowSeats.map((sx) => (
          <group
            key={`f-${sx}`}
            onClick={(e) => {
              e.stopPropagation();
              if (Math.abs(sx - -1.95) > 0.1 && Math.abs(sx - 1.95) > 0.1) {
                moveTo(sx, -0.35, Math.PI);
              }
            }}
          >
            <ClonedInteriorProp
              url={INTERIOR_MODELS.armchair}
              position={[sx, 0, -0.35]}
              rotation={[0, Math.PI, 0]}
              scale={0.86}
            />
          </group>
        ))}

        {backRowSeats.map((sx) => (
          <group
            key={`b-${sx}`}
            onClick={(e) => {
              e.stopPropagation();
              moveTo(sx, 2.05, Math.PI);
            }}
          >
            <ClonedInteriorProp
              url={sx === 0 ? INTERIOR_MODELS.sofa : INTERIOR_MODELS.armchair}
              position={[sx, 0, 2.05]}
              rotation={[0, Math.PI, 0]}
              scale={sx === 0 ? 0.94 : 0.86}
            />
          </group>
        ))}

        <ClonedInteriorProp
          url={INTERIOR_MODELS.coffeeCart}
          position={[4.6, 0, -2.5]}
          rotation={[0, -Math.PI * 0.35, 0]}
          scale={0.72}
        />
        <ClonedInteriorProp url={INTERIOR_MODELS.lantern} position={[-3.3, 0.02, -3.5]} scale={0.85} />
        <ClonedInteriorProp url={INTERIOR_MODELS.lantern} position={[3.3, 0.02, -3.5]} scale={0.85} />
        <ClonedInteriorProp url={INTERIOR_MODELS.pottedPlant} position={[-5.1, 0.08, 3.6]} scale={0.85} />
      </Suspense>

      {/* Ambient Moviegoers (no cluttered name labels) */}
      <DistinctCafePatron
        persona={PATRON_PRESETS.cinemaA!}
        position={[-1.95, 0, -0.35]}
        rotationY={Math.PI}
        poseMode="study-seated"
        seatHeight={0.46}
        studyPhase="auto"
        phaseOffset={5}
        labelText=""
      />
      <DistinctCafePatron
        persona={PATRON_PRESETS.cinemaB!}
        position={[1.95, 0, -0.35]}
        rotationY={Math.PI}
        poseMode="study-seated"
        seatHeight={0.46}
        studyPhase="sipping"
        phaseOffset={15}
        holdingCup
        labelText=""
      />

      <IndoorPlayerRig
        profile={{ ...profile, statusBadge: '🍿 영화 감상 중' }}
        initialPos={[0, 2.05]}
        initialRotY={Math.PI}
        initialSeated
        bounds={ROOM_BOUNDS}
        walkTarget={walkTarget}
        joystickRef={joystickRef}
        keysPressed={keysPressed}
        isModalOpen={Boolean(hideLabels)}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideAuraRing
      />

      {friendsInCinema.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            hairColor: f.hairColor,
            bottomColor: f.bottomColor,
            shoeColor: f.shoeColor,
            eyeColor: f.eyeColor,
            backGear: f.backGear,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -0.65 : 0.65, 0, -0.35]}
          rotationY={Math.PI}
          poseMode="study-seated"
          isMoving={false}
          hideAuraRing
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}

/**
 * 🎮 베리 파스텔 오락실 — Neon Cyber Arcade with Retro Cabinets, Barstools & Lounge Sofa
 */
export function ArcadeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  joystickRef,
  keysPressed,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const haloRef = useRef<Group>(null);
  const friendsInArcade = remotePlayers.filter(
    (p) =>
      p.statusBadge.includes('슈팅') ||
      p.statusBadge.includes('게임') ||
      p.statusBadge.includes('두더지') ||
      p.statusBadge.includes('버블') ||
      p.statusBadge.includes('오락실')
  );
  const [walkTarget, setWalkTarget] = useState<IndoorTarget | null>(null);
  const seqRef = useRef(0);

  const moveTo = (x: number, z: number, seatRotY?: number, seatElevationY?: number) => {
    seqRef.current += 1;
    setWalkTarget({ x, z, seatRotY, seatElevationY, seq: seqRef.current });
  };

  useFrame(({ clock }) => {
    if (haloRef.current) haloRef.current.rotation.y = clock.getElapsedTime() * 0.7;
  });

  const screenPalette = ['#38BDF8', '#F472B6', '#34D399', '#FBBF24'];

  return (
    <ThemedRoomBase
      bgHex="#09071A"
      floorHex="#191638"
      wallHex="#1E1842"
      trimHex="#38BDF8"
      hemiSky="#7DD3FC"
      pointColor="#38BDF8"
      onWalkFloor={(x, z) => moveTo(x, z)}
    >
      <Sparkles count={40} scale={[10, 4, 8]} position={[0, 2.2, 0]} size={1.6} color="#F472B6" />

      {/* Neon Carpet Grid Strips */}
      {[-3, -1, 1, 3].map((gx) => (
        <mesh key={gx} position={[gx, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.055, 9]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={1.4} />
        </mesh>
      ))}
      {[-3, -1, 1, 3].map((gz) => (
        <mesh key={gz} position={[0, 0.012, gz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11, 0.055]} />
          <meshStandardMaterial color="#F472B6" emissive="#EC4899" emissiveIntensity={1.2} />
        </mesh>
      ))}

      {/* Back Feature Trio Arcade Station (1 machine per stress-relief game, no occupying NPCs) */}
      <group position={[0, 0, -3.5]}>
        {ARCADE_GAMES.map((game, idx) => {
          const ax = (idx - 1) * 1.25;
          return (
            <group
              key={game.id}
              position={[ax, 1.05, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onOpenFeatureModal(game.id);
              }}
            >
              <RoundedBox args={[0.92, 2.1, 0.82]} radius={0.05} castShadow>
                <meshStandardMaterial color="#1E1B4B" metalness={0.65} roughness={0.28} />
              </RoundedBox>
              <mesh position={[0, 0.32, 0.42]}>
                <planeGeometry args={[0.68, 0.54]} />
                <meshStandardMaterial
                  color="#E0F2FE"
                  emissive={game.accent}
                  emissiveIntensity={1.65}
                />
              </mesh>
              {/* Arcade Joystick & Buttons Deck */}
              <RoundedBox
                position={[0, -0.05, 0.44]}
                rotation={[-0.2, 0, 0]}
                args={[0.8, 0.1, 0.28]}
                radius={0.02}
              >
                <meshStandardMaterial color="#0F172A" metalness={0.7} roughness={0.25} />
              </RoundedBox>
              <mesh position={[-0.18, 0.04, 0.48]}>
                <sphereGeometry args={[0.03, 10, 10]} />
                <meshStandardMaterial color="#FB7185" emissive="#F43F5E" emissiveIntensity={0.9} />
              </mesh>
              <mesh position={[0, 0.9, 0.42]}>
                <boxGeometry args={[0.78, 0.22, 0.06]} />
                <meshStandardMaterial color={game.accent} emissive={game.accent} emissiveIntensity={1.7} />
              </mesh>
              {!hideLabels && (
                <Html position={[0, 1.38, 0.22]} center zIndexRange={[5, 0]}>
                  <button
                    type="button"
                    onClick={() => onOpenFeatureModal(game.id)}
                    className="cursor-pointer whitespace-nowrap rounded-full border border-white/35 bg-slate-950/90 px-3 py-1 text-[11px] font-bold text-white shadow-lg backdrop-blur-md transition hover:scale-105"
                  >
                    {game.emoji} {game.shortName}
                  </button>
                </Html>
              )}
            </group>
          );
        })}
      </group>

      {/* Polyhaven Stools, Rest Sofa & Hanging Lamps (all 3 stools free unless real players sit) */}
      <Suspense fallback={null}>
        {[-1.25, 0, 1.25].map((sx) => (
          <group
            key={sx}
            onClick={(e) => {
              e.stopPropagation();
              moveTo(sx, -2.55, Math.PI, 0.16);
            }}
          >
            <ClonedInteriorProp
              url={INTERIOR_MODELS.barChair}
              position={[sx, 0, -2.55]}
              rotation={[0, Math.PI, 0]}
              scale={0.92}
            />
          </group>
        ))}
        <group
          onClick={(e) => {
            e.stopPropagation();
            moveTo(-3.4, 2.3, Math.PI * 0.65, 0);
          }}
        >
          <ClonedInteriorProp
            url={INTERIOR_MODELS.sofa}
            position={[-3.55, 0, 2.35]}
            rotation={[0, Math.PI * 0.65, 0]}
            scale={0.9}
          />
        </group>
        <ClonedInteriorProp url={INTERIOR_MODELS.roundTable} position={[-2.4, 0, 2.6]} scale={0.7} />
        <ClonedInteriorProp url={INTERIOR_MODELS.hangingLamp} position={[0, 4.35, -0.5]} />
      </Suspense>

      {/* Side Neon Cabinets */}
      {[-4.8, 4.8].map((sx, sideIdx) =>
        [-1.8, 0.2].map((sz, idx) => (
          <group
            key={`${sideIdx}-${idx}`}
            position={[sx, 1.0, sz]}
            rotation={[0, sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onOpenFeatureModal();
            }}
          >
            <RoundedBox args={[0.9, 2.0, 0.75]} radius={0.05} castShadow>
              <meshStandardMaterial color="#0F172A" metalness={0.7} roughness={0.3} />
            </RoundedBox>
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

      <IndoorPlayerRig
        profile={{ ...profile, statusBadge: '🎮 오락실' }}
        initialPos={[0, 1.25]}
        initialRotY={Math.PI}
        bounds={ROOM_BOUNDS}
        walkTarget={walkTarget}
        joystickRef={joystickRef}
        keysPressed={keysPressed}
        isModalOpen={Boolean(hideLabels)}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideAuraRing
      />

      {friendsInArcade.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            hairColor: f.hairColor,
            bottomColor: f.bottomColor,
            shoeColor: f.shoeColor,
            eyeColor: f.eyeColor,
            backGear: f.backGear,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -1.25 : 1.25, 0, -2.55]}
          rotationY={Math.PI}
          poseMode="study-seated"
          isMoving={false}
          hideAuraRing
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}

/**
 * ☕ 스트로베리 마카롱 카페 — Photoreal Dessert Bakery & Social Lounge with Bistro Seating
 */
export function CafeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  joystickRef,
  keysPressed,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const friendsInCafe = remotePlayers.filter(
    (p) => p.statusBadge.includes('수다') || p.statusBadge.includes('카페')
  );
  const macaronColors = ['#FF9EBB', '#9BE3C8', '#FDE68A', '#C9B6F2'];
  const [walkTarget, setWalkTarget] = useState<IndoorTarget | null>(null);
  const seqRef = useRef(0);

  const moveTo = (x: number, z: number, seatRotY?: number) => {
    seqRef.current += 1;
    setWalkTarget({ x, z, seatRotY, seq: seqRef.current });
  };

  return (
    <ThemedRoomBase
      bgHex="#261822"
      floorHex="#D4AF8B"
      wallHex="#FCEFF2"
      trimHex="#FF9EBB"
      hemiSky="#FFE4E6"
      hemiGround="#7C5840"
      pointColor="#FFE4C4"
      onWalkFloor={(x, z) => moveTo(x, z)}
    >
      {/* Dessert Macaron Display Showcase Counter */}
      <group
        position={[0, 0, -3.45]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenFeatureModal();
        }}
      >
        <RoundedBox position={[0, 0.52, 0]} args={[4.4, 1.04, 1.0]} radius={0.05} castShadow receiveShadow>
          <meshStandardMaterial color="#FCE7F3" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 1.28, 0.05]}>
          <boxGeometry args={[2.6, 0.48, 0.72]} />
          <meshPhysicalMaterial color="#FFFFFF" roughness={0.08} transparent opacity={0.34} />
        </mesh>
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
              onClick={() => onOpenFeatureModal()}
              className="cursor-pointer whitespace-nowrap rounded-full border border-rose-200 bg-white/90 px-4 py-1 text-xs font-bold text-rose-500 shadow-lg hover:bg-rose-50"
            >
              🍓 음료 주문 · 수다방 열기
            </button>
          </Html>
        )}
      </group>

      {/* Polyhaven 1K Cafe Furniture, Bistro Tables, Plants & Hanging Pendants */}
      <Suspense fallback={null}>
        <ClonedInteriorProp
          url={INTERIOR_MODELS.coffeeCart}
          position={[4.2, 0, -3.1]}
          rotation={[0, -Math.PI * 0.3, 0]}
          scale={0.78}
        />
        <ClonedInteriorProp url={INTERIOR_MODELS.shelf} position={[-4.8, 0, -4.45]} rotation={[0, 0, 0]} />

        {/* Left Lounge Sofa + Round Table */}
        <group
          onClick={(e) => {
            e.stopPropagation();
            moveTo(-3.4, 1.35, Math.PI * 0.45);
          }}
        >
          <ClonedInteriorProp
            url={INTERIOR_MODELS.sofa}
            position={[-3.6, 0, 1.35]}
            rotation={[0, Math.PI * 0.45, 0]}
            scale={0.9}
          />
        </group>

        {/* Left & Right Bistro Tables + Green Chairs */}
        {[-2.2, 2.2].map((tx) => (
          <group key={tx}>
            <ClonedInteriorProp
              url={INTERIOR_MODELS.roundTable}
              position={[tx, 0, 0.25]}
              scale={[0.75, 1.48, 0.75]}
            />
            <ClonedInteriorProp url={INTERIOR_MODELS.lantern} position={[tx, 0.72, 0.25]} scale={0.62} />
            <group
              onClick={(e) => {
                e.stopPropagation();
                moveTo(tx, 1.1, Math.PI);
              }}
            >
              <ClonedInteriorProp
                url={INTERIOR_MODELS.greenChair}
                position={[tx, 0, 1.1]}
                rotation={[0, Math.PI, 0]}
                scale={0.92}
              />
            </group>
            <ClonedInteriorProp
              url={INTERIOR_MODELS.armchair}
              position={[tx, 0, -0.65]}
              rotation={[0, 0, 0]}
              scale={0.86}
            />
          </group>
        ))}

        <ClonedInteriorProp url={INTERIOR_MODELS.pottedPlant} position={[-5.1, 0.08, 3.6]} scale={0.85} />
        <ClonedInteriorProp url={INTERIOR_MODELS.pottedPlant} position={[5.1, 0.08, 3.6]} scale={0.85} />
        <ClonedInteriorProp url={INTERIOR_MODELS.hangingLamp} position={[-2.2, 4.35, 0.25]} />
        <ClonedInteriorProp url={INTERIOR_MODELS.hangingLamp} position={[2.2, 4.35, 0.25]} />
      </Suspense>

      <DistinctCafePatron
        persona={PATRON_PRESETS.cafeA!}
        position={[-2.2, 0, -0.65]}
        rotationY={0}
        poseMode="study-seated"
        seatHeight={0.46}
        studyPhase="sipping"
        holdingCup
        labelText=""
      />
      <DistinctCafePatron
        persona={PATRON_PRESETS.cafeB!}
        position={[2.2, 0, -0.65]}
        rotationY={0}
        poseMode="study-seated"
        seatHeight={0.46}
        studyPhase="auto"
        phaseOffset={8}
        labelText=""
      />

      <IndoorPlayerRig
        profile={{ ...profile, statusBadge: '☕ 마카롱 카페' }}
        initialPos={[0, 1.6]}
        initialRotY={Math.PI}
        bounds={ROOM_BOUNDS}
        walkTarget={walkTarget}
        joystickRef={joystickRef}
        keysPressed={keysPressed}
        isModalOpen={Boolean(hideLabels)}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideAuraRing
      />

      {friendsInCafe.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            hairColor: f.hairColor,
            bottomColor: f.bottomColor,
            shoeColor: f.shoeColor,
            eyeColor: f.eyeColor,
            backGear: f.backGear,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -1.45 : 1.45, 0, 1.6]}
          rotationY={Math.PI}
          isMoving={false}
          drink={f.drink}
          hideAuraRing
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}

/**
 * 🎤 스타라이트 노래방 — Sparkling Party Stage, Disco Ball & Plush Lounge Booths
 */
export function KaraokeInterior({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  joystickRef,
  keysPressed,
  hideLabels,
  onOpenFeatureModal
}: ThemedInteriorProps) {
  const discoBallRef = useRef<Group>(null);
  const eqRefs = useRef<(Mesh | null)[]>([]);
  const friendsInKaraoke = remotePlayers.filter(
    (p) => p.statusBadge.includes('열창') || p.statusBadge.includes('노래')
  );
  const [walkTarget, setWalkTarget] = useState<IndoorTarget | null>(null);
  const seqRef = useRef(0);

  const moveTo = (x: number, z: number, seatRotY?: number, seatElevationY?: number) => {
    seqRef.current += 1;
    setWalkTarget({ x, z, seatRotY, seatElevationY, seq: seqRef.current });
  };

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (discoBallRef.current) {
      discoBallRef.current.rotation.y = t * 0.9;
    }
    eqRefs.current.forEach((bar, i) => {
      if (!bar) return;
      bar.scale.y = 0.55 + Math.abs(Math.sin(t * 3.4 + i * 0.7)) * 1.45;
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
      onWalkFloor={(x, z) => moveTo(x, z)}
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
          <Html position={[0, 0.32, 2.05]} center zIndexRange={[5, 0]}>
            <button
              type="button"
              onClick={() => onOpenFeatureModal()}
              className="cursor-pointer whitespace-nowrap rounded-full border border-violet-300/60 bg-slate-950/85 px-4 py-1.5 text-xs font-bold text-violet-200 shadow-lg backdrop-blur-md hover:bg-violet-500/80"
            >
              🎤 예약 큐 · 유튜브 MR 무대 열기
            </button>
          </Html>
        )}
      </group>

      {/* Polyhaven VIP Party Lounge Booths, Cocktail Table & Plants */}
      <Suspense fallback={null}>
        <group
          onClick={(e) => {
            e.stopPropagation();
            moveTo(-3.4, 1.6, Math.PI * 0.32, 0);
          }}
        >
          <ClonedInteriorProp
            url={INTERIOR_MODELS.sofa}
            position={[-3.6, 0, 1.6]}
            rotation={[0, Math.PI * 0.32, 0]}
            scale={0.92}
          />
        </group>
        <group
          onClick={(e) => {
            e.stopPropagation();
            moveTo(3.4, 1.6, -Math.PI * 0.32, 0);
          }}
        >
          <ClonedInteriorProp
            url={INTERIOR_MODELS.sofa}
            position={[3.6, 0, 1.6]}
            rotation={[0, -Math.PI * 0.32, 0]}
            scale={0.92}
          />
        </group>
        <ClonedInteriorProp url={INTERIOR_MODELS.roundTable} position={[0, 0, 2.2]} scale={0.85} />
        <ClonedInteriorProp url={INTERIOR_MODELS.lantern} position={[0, 0.42, 2.2]} scale={0.75} />
        <ClonedInteriorProp url={INTERIOR_MODELS.pottedPlant} position={[-5.1, 0.08, -3.7]} scale={0.85} />
        <ClonedInteriorProp url={INTERIOR_MODELS.pottedPlant} position={[5.1, 0.08, -3.7]} scale={0.85} />
      </Suspense>

      <DistinctCafePatron
        persona={PATRON_PRESETS.karaokeA!}
        position={[-3.42, 0, 1.72]}
        rotationY={Math.PI * 0.32}
        poseMode="study-seated"
        seatHeight={0.44}
        studyPhase="sipping"
        holdingCup
        labelText=""
      />

      <IndoorPlayerRig
        profile={{ ...profile, statusBadge: '🎤 무대 열창 중' }}
        initialPos={[0, -1.6]}
        initialRotY={0}
        initialElevationY={0.16}
        bounds={ROOM_BOUNDS}
        walkTarget={walkTarget}
        joystickRef={joystickRef}
        keysPressed={keysPressed}
        isModalOpen={Boolean(hideLabels)}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideAuraRing
      />

      {friendsInKaraoke.slice(0, 2).map((f, idx) => (
        <PastelAvatar
          key={f.id}
          profile={{
            nickname: f.nickname,
            color: f.avatarColor,
            accessory: f.accessory,
            hairColor: f.hairColor,
            bottomColor: f.bottomColor,
            shoeColor: f.shoeColor,
            eyeColor: f.eyeColor,
            backGear: f.backGear,
            statusBadge: f.statusBadge
          }}
          position={[idx === 0 ? -1.1 : 1.1, 0.16, -1.6]}
          rotationY={0}
          isMoving={false}
          hideAuraRing
          hideLabels={hideLabels}
        />
      ))}
    </ThemedRoomBase>
  );
}
