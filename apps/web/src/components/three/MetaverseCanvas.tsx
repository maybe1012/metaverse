import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { IndoorSyncContext, type IndoorSync } from './IndoorPlayerRig';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { ComponentRef } from 'react';
import { ACESFilmicToneMapping, Vector3, type Group, type Mesh } from 'three';
import { FloatingSpaceIsland } from './FloatingSpaceIsland';
import { CozyBuildings } from './CozyBuildings';
import { PastelAvatar, type AvatarPoseMode, type AvatarProfile } from './PastelAvatar';
import {
  findNearestZone,
  resolveWorldMovement,
  type SpaceId,
  type ZoneConfig
} from '../../world/zones';
import type { PlazaSeat } from '../../world/plazaSeats';
import { cameraRelativeMovement, lerpAngle } from '../../world/movementMath';
import type { ArcadeGameId } from '../../games/stressGames';
import type { RemotePlayer } from '../../lib/useTownMultiplayer';

const StudyCafeInterior = lazy(() =>
  import('./StudyCafeInterior').then((m) => ({ default: m.StudyCafeInterior }))
);
const CinemaInterior = lazy(() =>
  import('./SpaceThemedInteriors').then((m) => ({ default: m.CinemaInterior }))
);
const ArcadeInterior = lazy(() =>
  import('./SpaceThemedInteriors').then((m) => ({ default: m.ArcadeInterior }))
);
const CafeInterior = lazy(() =>
  import('./SpaceThemedInteriors').then((m) => ({ default: m.CafeInterior }))
);
const KaraokeInterior = lazy(() =>
  import('./SpaceThemedInteriors').then((m) => ({ default: m.KaraokeInterior }))
);

function PastelSpaceEnvironment({ intensity = 0.45 }: { intensity?: number }) {
  return (
    <Environment resolution={128} environmentIntensity={intensity}>
      <Lightformer
        form="ring"
        intensity={1.5}
        color="#BAE6FD"
        position={[0, 12, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[18, 18, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.2}
        color="#FBCFE8"
        position={[-10, 4, 8]}
        rotation={[0, Math.PI / 3, 0]}
        scale={[12, 6, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.1}
        color="#DDD6FE"
        position={[10, 5, -8]}
        rotation={[0, -Math.PI / 3, 0]}
        scale={[12, 6, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.55}
        color="#FFF7F0"
        position={[0, -6, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[20, 20, 1]}
      />
    </Environment>
  );
}

export type CameraMode = 'follow' | 'overview';
export type InteriorId = 'plaza' | SpaceId;

interface MetaverseCanvasProps {
  profile: AvatarProfile;
  activeInterior: InteriorId;
  isStudying: boolean;
  selfId: string;
  remotePlayers: RemotePlayer[];
  /** Live copy of remotePlayers with up-to-the-frame positions (the prop above only changes on non-position updates). */
  remotePlayersLive: React.MutableRefObject<RemotePlayer[]>;
  bubbles: Record<string, string>;
  emojis: Record<string, string>;
  drink: string;
  voiceActive: boolean;
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  cameraMode: CameraMode;
  oxQuestion?: string;
  sharedVideoId?: string;
  onOpenSharedScreen?: () => void;
  onOxPadSelect?: (choice: 'O' | 'X') => void;
  /** Another player's avatar was clicked. */
  onSelectPlayer?: (sessionId: string) => void;
  onMoveSync: (x: number, z: number, rotationY: number, y?: number) => void;
  onPoseSync?: (poseMode: AvatarPoseMode, seatHeight?: number) => void;
  targetOverride: [number, number] | null;
  onClearTargetOverride: () => void;
  nearZone: ZoneConfig | null;
  onNearZoneChange: (zone: ZoneConfig | null) => void;
  onOpenZone: (zone: ZoneConfig) => void;
  onOpenFeatureModal: (arcadeGame?: ArcadeGameId) => void;
  isModalOpen: boolean;
}

interface PlazaMemory {
  pos: [number, number, number];
  rotY: number;
}

interface WorldSceneProps extends MetaverseCanvasProps {
  keysPressed: React.MutableRefObject<Set<string>>;
  /** Where the player stood in the plaza, kept while they are inside an interior. */
  plazaMemory: React.MutableRefObject<PlazaMemory>;
}

function RemoteAvatarItem({
  remote,
  speechBubble,
  emojiReaction,
  hideLabels,
  hideAuraRing,
  live,
  onSelect
}: {
  onSelect?: (sessionId: string) => void;
  remote: RemotePlayer;
  live: React.MutableRefObject<RemotePlayer[]>;
  speechBubble?: string;
  emojiReaction?: string;
  hideLabels?: boolean;
  hideAuraRing?: boolean;
}) {
  const groupRef = useRef<Group>(null);
  const movingRef = useRef(false);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    // Freshest position straight from the network state, not from the last React render
    const target = live.current.find((p) => p.id === remote.id) ?? remote;
    // Time-based smoothing: catches up equally fast at 60 fps and at 10 fps
    const follow = 1 - Math.exp(-Math.min(delta, 0.25) * 15);
    const dx = target.x - g.position.x;
    const dz = target.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    movingRef.current = dist > 0.04;
    if (dist > 4) {
      // Teleport (changed room, sat on a far seat): do not slide across the map
      g.position.x = target.x;
      g.position.z = target.z;
    } else if (dist > 0.005) {
      g.position.x += dx * follow;
      g.position.z += dz * follow;
    }
    g.position.y += ((target.y ?? 0) - g.position.y) * follow;
    g.rotation.y = lerpAngle(g.rotation.y, target.rotationY, follow);
  });

  return (
      <PastelAvatar
      ref={groupRef}
      profile={{
        characterType: remote.characterType,
        nickname: remote.nickname,
        bio: remote.bio,
        color: remote.avatarColor,
        skinColor: remote.skinColor,
        accessory: remote.accessory,
        hairColor: remote.hairColor,
        bottomColor: remote.bottomColor,
        shoeColor: remote.shoeColor,
        eyeColor: remote.eyeColor,
        auraColor: remote.auraColor,
        backGear: remote.backGear,
        outfit: remote.outfit,
        statusBadge: remote.statusBadge
      }}
      position={[remote.x, remote.y ?? 0, remote.z]}
      rotationY={remote.rotationY}
      isMovingRef={movingRef}
      poseMode={remote.poseMode ?? 'stand'}
      seatHeight={remote.seatHeight ?? 0.45}
      speechBubble={speechBubble}
      emojiReaction={emojiReaction}
      drink={remote.drink}
      voiceActive={remote.voiceActive}
      hideLabels={hideLabels}
      hideAuraRing={hideAuraRing}
      onSelect={onSelect ? () => onSelect(remote.id) : undefined}
    />
  );
}

function WorldScene({
  profile,
  selfId,
  remotePlayers,
  remotePlayersLive,
  onSelectPlayer,
  bubbles,
  emojis,
  drink,
  voiceActive,
  joystickRef,
  cameraMode,
  oxQuestion,
  sharedVideoId,
  onOpenSharedScreen,
  onOxPadSelect,
  onMoveSync,
  onPoseSync,
  targetOverride,
  onClearTargetOverride,
  nearZone,
  onNearZoneChange,
  onOpenZone,
  isModalOpen,
  keysPressed,
  plazaMemory
}: WorldSceneProps) {
  const { camera, size } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const avatarRef = useRef<Group>(null);
  const isMovingRef = useRef(false);
  const rippleRef = useRef<Mesh>(null);

  const posRef = useRef<[number, number, number]>([...plazaMemory.current.pos]);
  const rotRef = useRef(plazaMemory.current.rotY);

  // Coming back from an interior: tell everyone we are standing in the plaza again, at the
  // spot we left from, and remember that spot when we go inside the next time.
  useEffect(() => {
    const memory = plazaMemory;
    onPoseSync?.('stand', 0.45);
    onMoveSync(posRef.current[0], posRef.current[2], rotRef.current);
    return () => {
      memory.current = { pos: [posRef.current[0], 0, posRef.current[2]], rotY: rotRef.current };
    };
    // Runs once per visit to the plaza
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const clickTargetRef = useRef<[number, number] | null>(null);
  const pendingSeatRef = useRef<PlazaSeat | null>(null);
  const seatedSeatRef = useRef<PlazaSeat | null>(null);
  const [seatedSeat, setSeatedSeat] = useState<PlazaSeat | null>(null);
  const lastZoneIdRef = useRef<string | null>(null);
  const overviewAppliedRef = useRef(false);
  const followDeltaRef = useRef(new Vector3());

  const standUpIfSeated = () => {
    if (!seatedSeatRef.current) return;
    const prevSeat = seatedSeatRef.current;
    seatedSeatRef.current = null;
    setSeatedSeat(null);
    posRef.current = [prevSeat.approachX, 0, prevSeat.approachZ];
    onPoseSync?.('stand', 0.45);
    onMoveSync(prevSeat.approachX, prevSeat.approachZ, rotRef.current);
  };

  useEffect(() => {
    if (targetOverride) {
      clickTargetRef.current = targetOverride;
      onClearTargetOverride();
    }
  }, [targetOverride, onClearTargetOverride]);

  // Reset camera nicely to main plaza deck view showing all 5 docking modules cleanly
  useEffect(() => {
    camera.position.set(0, 8.6, 15.6);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(posRef.current[0], 0.9, 0.8);
      controls.update();
    }
  }, [camera]);

  // Smoothly switch between Follow mode and Cosmic Overview mode
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (cameraMode === 'overview' && !overviewAppliedRef.current) {
      overviewAppliedRef.current = true;
      const aspect = size.width / Math.max(1, size.height);
      // Pull camera farther back on narrow portrait screens so the full station fits
      const distScale = aspect < 0.9 ? 1.75 : 1.0;
      controls.target.set(0, 0.8, 0);
      camera.position.set(0, 18 * distScale, 25 * distScale);
      controls.update();
    } else if (cameraMode === 'follow' && overviewAppliedRef.current) {
      overviewAppliedRef.current = false;
      const [ax, , az] = posRef.current;
      controls.target.set(ax, 1.0, az);
      camera.position.set(ax, 6.8, az + 9.8);
      controls.update();
    }
  }, [camera, cameraMode, size.height, size.width]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    let inX = joystickRef.current.x;
    let inY = joystickRef.current.y;

    if (!isModalOpen) {
      const keys = keysPressed.current;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inY += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
    }

    const controls = controlsRef.current;
    const azimuth = controls ? controls.getAzimuthalAngle() : 0;
    const speed = 7.4;
    let moving = false;
    const prevX = posRef.current[0];
    const prevZ = posRef.current[2];

    if (Math.hypot(inX, inY) > 0.05) {
      pendingSeatRef.current = null;
      standUpIfSeated();
      clickTargetRef.current = null;
      const { wx, wz } = cameraRelativeMovement(inX, inY, azimuth);
      const [nx, nz] = resolveWorldMovement(posRef.current[0] + wx * speed * dt, posRef.current[2] + wz * speed * dt);
      posRef.current = [nx, 0, nz];
      rotRef.current = lerpAngle(rotRef.current, Math.atan2(wx, wz), 0.24);
      moving = true;
    } else if (clickTargetRef.current) {
      const [tx, tz] = clickTargetRef.current;
      const toX = tx - prevX;
      const toZ = tz - prevZ;
      const dist = Math.hypot(toX, toZ);
      if (dist < 0.22) {
        clickTargetRef.current = null;
        if (pendingSeatRef.current) {
          const seat = pendingSeatRef.current;
          pendingSeatRef.current = null;
          posRef.current = [seat.x, 0, seat.z];
          rotRef.current = seat.rotY;
          seatedSeatRef.current = seat;
          setSeatedSeat(seat);
          onMoveSync(seat.x, seat.z, seat.rotY);
          onPoseSync?.('lounge-seated', seat.seatHeight);
        }
      } else {
        const step = Math.min(dist, speed * dt);
        const ux = toX / dist;
        const uz = toZ / dist;
        const [nx, nz] = resolveWorldMovement(prevX + ux * step, prevZ + uz * step);
        posRef.current = [nx, 0, nz];
        rotRef.current = lerpAngle(rotRef.current, Math.atan2(ux, uz), 0.24);
        moving = true;
      }
    }

    isMovingRef.current = moving;

    // Update avatar group transform directly at 60fps with ZERO React re-renders
    if (avatarRef.current) {
      avatarRef.current.position.set(posRef.current[0], 0, posRef.current[2]);
      avatarRef.current.rotation.y = rotRef.current;
    }

    // Update click destination ripple marker
    if (rippleRef.current) {
      if (clickTargetRef.current) {
        rippleRef.current.visible = true;
        rippleRef.current.position.set(clickTargetRef.current[0], 0.05, clickTargetRef.current[1]);
        const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 6) * 0.2;
        rippleRef.current.scale.set(pulse, pulse, 1);
      } else {
        rippleRef.current.visible = false;
      }
    }

    // Move OrbitControls target smoothly with avatar in follow mode (keeps user zoom/orbit angle intact!)
    if (controls && cameraMode === 'follow') {
      const dx = posRef.current[0] - prevX;
      const dz = posRef.current[2] - prevZ;
      if (dx !== 0 || dz !== 0) {
        followDeltaRef.current.set(dx, 0, dz);
        controls.target.add(followDeltaRef.current);
        camera.position.add(followDeltaRef.current);
      }
      // Gentle pull if user panned away while in follow mode
      const targetDesiredX = posRef.current[0];
      const targetDesiredZ = posRef.current[2];
      const lerpFactor = 0.08;
      const shiftX = (targetDesiredX - controls.target.x) * lerpFactor;
      const shiftZ = (targetDesiredZ - controls.target.z) * lerpFactor;
      if (Math.abs(shiftX) > 0.001 || Math.abs(shiftZ) > 0.001) {
        controls.target.x += shiftX;
        controls.target.z += shiftZ;
        camera.position.x += shiftX;
        camera.position.z += shiftZ;
      }
    }

    // Never allow panning/tilting beneath the space station observation deck
    if (controls) {
      controls.target.y = Math.max(0.6, Math.min(2.4, controls.target.y));
      controls.target.x = Math.max(-14, Math.min(14, controls.target.x));
      controls.target.z = Math.max(-14, Math.min(14, controls.target.z));
    }
    if (camera.position.y < 1.55) {
      camera.position.y = 1.55;
    }

    if (moving) {
      onMoveSync(posRef.current[0], posRef.current[2], rotRef.current);
    }

    const detected = findNearestZone(posRef.current[0], posRef.current[2]);
    const nextId = detected?.id ?? null;
    if (nextId !== lastZoneIdRef.current) {
      lastZoneIdRef.current = nextId;
      onNearZoneChange(detected);
    }
  });

  return (
    <>
      <PastelSpaceEnvironment intensity={0.46} />

      <hemisphereLight args={['#BAE6FD', '#0F172A', 0.65]} />
      <directionalLight
        position={[16, 26, 14]}
        intensity={1.7}
        color="#E0F2FE"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-camera-near={1}
        shadow-camera-far={75}
      />
      <pointLight position={[0, 4.5, 0]} intensity={1.6} distance={30} color="#38BDF8" />
      <pointLight position={[-10, 6, -8]} intensity={0.9} distance={26} color="#A78BFA" />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enableZoom
        enableRotate
        enablePan
        minDistance={4.5}
        maxDistance={65}
        minPolarAngle={0.22}
        maxPolarAngle={Math.PI * 0.43}
        target={[0, 0.9, 0.8]}
      />

      <FloatingSpaceIsland
        onGroundClick={(x, z) => {
          pendingSeatRef.current = null;
          standUpIfSeated();
          clickTargetRef.current = resolveWorldMovement(x, z);
        }}
        onSelectSeat={(seat) => {
          standUpIfSeated();
          pendingSeatRef.current = seat;
          clickTargetRef.current = [seat.approachX, seat.approachZ];
        }}
        oxQuestion={oxQuestion}
        sharedVideoId={sharedVideoId}
        onOpenSharedScreen={onOpenSharedScreen}
        onOxPadSelect={onOxPadSelect}
        hideLabels={isModalOpen}
      />

      {/* Tap / Click Destination Hologram Ripple */}
      <mesh ref={rippleRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.35, 0.55, 24]} />
        <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.8} />
      </mesh>

      <CozyBuildings
        activeZoneId={nearZone?.id ?? null}
        hideLabels={isModalOpen}
        onSelectZone={(zone) => {
          pendingSeatRef.current = null;
          standUpIfSeated();
          clickTargetRef.current = zone.interactionPoint;
          onOpenZone(zone);
        }}
      />

      <PastelAvatar
        ref={avatarRef}
        profile={profile}
        position={[0, 0, 3.2]}
        rotationY={Math.PI}
        isMovingRef={isMovingRef}
        poseMode={seatedSeat ? 'lounge-seated' : 'stand'}
        seatHeight={seatedSeat?.seatHeight ?? 0.45}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
        hideLabels={isModalOpen}
      />

      {remotePlayers
        .filter((remote) => (remote.zone ?? 'plaza') === 'plaza')
        .map((remote) => (
        <RemoteAvatarItem
          key={remote.id}
          remote={remote}
          live={remotePlayersLive}
          onSelect={onSelectPlayer}
          speechBubble={bubbles[remote.id]}
          emojiReaction={emojis[remote.id]}
          hideLabels={isModalOpen}
        />
      ))}
    </>
  );
}

export function MetaverseCanvas(props: MetaverseCanvasProps) {
  const keysPressed = useRef<Set<string>>(new Set());
  const plazaMemory = useRef<PlazaMemory>({ pos: [0, 0, 3.2], rotY: Math.PI });
  const { onMoveSync, onPoseSync } = props;
  const { remotePlayersLive, activeInterior } = props;
  const indoorSync = useMemo<IndoorSync>(
    () => ({
      onMoveSync,
      onPoseSync,
      isSpotTaken: (x, z) =>
        remotePlayersLive.current.some(
          (mate) => mate.zone === activeInterior && Math.hypot(mate.x - x, mate.z - z) < 0.7
        )
    }),
    [onMoveSync, onPoseSync, remotePlayersLive, activeInterior]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysPressed.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <Canvas
      shadows
      frameloop={props.isModalOpen ? 'never' : 'always'}
      dpr={[1, 1.5]}
      gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.15 }}
      camera={{ position: [0, 8.6, 15.6], fov: 46 }}
      className="h-full w-full touch-none"
    >
      {props.activeInterior !== 'plaza' ? (
        <>
          <Suspense fallback={null}>
            {props.activeInterior === 'study' ? (
              <Environment
                files="/assets/hdri/clarens_midday_1k.hdr"
                background
                backgroundBlurriness={0}
                environmentIntensity={0.62}
              />
            ) : (
              <PastelSpaceEnvironment intensity={0.42} />
            )}
          </Suspense>
          <IndoorSyncContext.Provider value={indoorSync}>
          <Suspense fallback={null}>
          {props.activeInterior === 'study' && (
            <StudyCafeInterior
              profile={props.profile}
              selfId={props.selfId}
              bubbles={props.bubbles}
              emojis={props.emojis}
              drink={props.drink}
              voiceActive={props.voiceActive}
              isStudying={props.isStudying}
              joystickRef={props.joystickRef}
              keysPressed={keysPressed}
              hideLabels={props.isModalOpen}
            />
          )}
          {props.activeInterior === 'cinema' && (
            <CinemaInterior
              profile={props.profile}
              selfId={props.selfId}
              bubbles={props.bubbles}
              emojis={props.emojis}
              drink={props.drink}
              voiceActive={props.voiceActive}
              joystickRef={props.joystickRef}
              keysPressed={keysPressed}
              hideLabels={props.isModalOpen}
              onOpenFeatureModal={props.onOpenFeatureModal}
            />
          )}
          {props.activeInterior === 'arcade' && (
            <ArcadeInterior
              profile={props.profile}
              selfId={props.selfId}
              bubbles={props.bubbles}
              emojis={props.emojis}
              drink={props.drink}
              voiceActive={props.voiceActive}
              joystickRef={props.joystickRef}
              keysPressed={keysPressed}
              hideLabels={props.isModalOpen}
              onOpenFeatureModal={props.onOpenFeatureModal}
            />
          )}
          {props.activeInterior === 'cafe' && (
            <CafeInterior
              profile={props.profile}
              selfId={props.selfId}
              bubbles={props.bubbles}
              emojis={props.emojis}
              drink={props.drink}
              voiceActive={props.voiceActive}
              joystickRef={props.joystickRef}
              keysPressed={keysPressed}
              hideLabels={props.isModalOpen}
              onOpenFeatureModal={props.onOpenFeatureModal}
            />
          )}
          {props.activeInterior === 'karaoke' && (
            <KaraokeInterior
              profile={props.profile}
              selfId={props.selfId}
              bubbles={props.bubbles}
              emojis={props.emojis}
              drink={props.drink}
              voiceActive={props.voiceActive}
              joystickRef={props.joystickRef}
              keysPressed={keysPressed}
              hideLabels={props.isModalOpen}
              onOpenFeatureModal={props.onOpenFeatureModal}
            />
          )}
          </Suspense>
          </IndoorSyncContext.Provider>
          {/* Everyone else who is in this same room, at their real position */}
          {props.remotePlayers
            .filter((remote) => remote.zone === props.activeInterior)
            .map((remote) => (
              <RemoteAvatarItem
                key={remote.id}
                remote={remote}
                live={props.remotePlayersLive}
                onSelect={props.onSelectPlayer}
                speechBubble={props.bubbles[remote.id]}
                emojiReaction={props.emojis[remote.id]}
                hideLabels={props.isModalOpen}
                hideAuraRing
              />
            ))}
        </>
      ) : (
        <WorldScene {...props} keysPressed={keysPressed} plazaMemory={plazaMemory} />
      )}
    </Canvas>
  );
}
