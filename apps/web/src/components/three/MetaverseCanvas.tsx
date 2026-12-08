import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { BlossomPlaza } from './BlossomPlaza';
import { CozyBuildings } from './CozyBuildings';
import { PastelAvatar, type AvatarProfile } from './PastelAvatar';
import { findNearestZone, resolveWorldMovement, type ZoneConfig } from '../../world/zones';
import type { RemotePlayer } from '../../lib/useTownMultiplayer';

interface MetaverseCanvasProps {
  profile: AvatarProfile;
  selfId: string;
  remotePlayers: RemotePlayer[];
  bubbles: Record<string, string>;
  emojis: Record<string, string>;
  drink: string;
  voiceActive: boolean;
  onMoveSync: (x: number, z: number, rotationY: number) => void;
  targetOverride: [number, number] | null;
  onClearTargetOverride: () => void;
  nearZone: ZoneConfig | null;
  onNearZoneChange: (zone: ZoneConfig | null) => void;
  onOpenZone: (zone: ZoneConfig) => void;
  isModalOpen: boolean;
}

interface WorldSceneProps extends MetaverseCanvasProps {
  keysPressed: React.MutableRefObject<Set<string>>;
}

function WorldScene({
  profile,
  selfId,
  remotePlayers,
  bubbles,
  emojis,
  drink,
  voiceActive,
  onMoveSync,
  targetOverride,
  onClearTargetOverride,
  nearZone,
  onNearZoneChange,
  onOpenZone,
  isModalOpen,
  keysPressed
}: WorldSceneProps) {
  const { camera } = useThree();
  const [pos, setPos] = useState<[number, number, number]>([0, 0, 5]);
  const [rotationY, setRotationY] = useState(Math.PI);
  const [isMoving, setIsMoving] = useState(false);

  const posRef = useRef<[number, number, number]>([0, 0, 5]);
  const rotRef = useRef(Math.PI);
  const clickTargetRef = useRef<[number, number] | null>(null);
  const lastZoneIdRef = useRef<string | null>(null);
  const desiredCamPos = useRef(new Vector3());

  useEffect(() => {
    if (targetOverride) {
      clickTargetRef.current = targetOverride;
      onClearTargetOverride();
    }
  }, [targetOverride, onClearTargetOverride]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let dx = 0;
    let dz = 0;

    if (!isModalOpen) {
      const keys = keysPressed.current;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dz += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    }

    let moving = false;
    const speed = 7.2;

    if (dx !== 0 || dz !== 0) {
      clickTargetRef.current = null;
      const len = Math.hypot(dx, dz);
      dx /= len;
      dz /= len;
      const [nx, nz] = resolveWorldMovement(posRef.current[0] + dx * speed * dt, posRef.current[2] + dz * speed * dt);
      posRef.current = [nx, 0, nz];
      rotRef.current = Math.atan2(dx, dz);
      moving = true;
    } else if (clickTargetRef.current) {
      const [tx, tz] = clickTargetRef.current;
      const toX = tx - posRef.current[0];
      const toZ = tz - posRef.current[2];
      const dist = Math.hypot(toX, toZ);
      if (dist < 0.25) {
        clickTargetRef.current = null;
      } else {
        const step = Math.min(dist, speed * dt);
        const ux = toX / dist;
        const uz = toZ / dist;
        const [nx, nz] = resolveWorldMovement(posRef.current[0] + ux * step, posRef.current[2] + uz * step);
        posRef.current = [nx, 0, nz];
        rotRef.current = Math.atan2(ux, uz);
        moving = true;
      }
    }

    if (moving) {
      setPos([...posRef.current]);
      setRotationY(rotRef.current);
      onMoveSync(posRef.current[0], posRef.current[2], rotRef.current);
    }
    setIsMoving(moving);

    // Smooth camera follow
    desiredCamPos.current.set(posRef.current[0], 9.5, posRef.current[2] + 11.5);
    camera.position.lerp(desiredCamPos.current, 0.08);
    camera.lookAt(posRef.current[0], 1.2, posRef.current[2]);

    // Check nearest zone
    const detected = findNearestZone(posRef.current[0], posRef.current[2]);
    const nextId = detected?.id ?? null;
    if (nextId !== lastZoneIdRef.current) {
      lastZoneIdRef.current = nextId;
      onNearZoneChange(detected);
    }
  });

  return (
    <>
      <color attach="background" args={['#FFEAF2']} />
      <fog attach="fog" args={['#FFEAF2', 26, 56]} />

      <hemisphereLight args={['#FFFDF9', '#F8D7E3', 1.1]} />
      <directionalLight
        position={[12, 18, 10]}
        intensity={1.15}
        color="#FFF5E6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      <BlossomPlaza
        onGroundClick={(x, z) => {
          clickTargetRef.current = resolveWorldMovement(x, z);
        }}
      />

      <CozyBuildings
        activeZoneId={nearZone?.id ?? null}
        onSelectZone={(zone) => {
          clickTargetRef.current = zone.interactionPoint;
          onOpenZone(zone);
        }}
      />

      <PastelAvatar
        profile={profile}
        position={pos}
        rotationY={rotationY}
        isMoving={isMoving}
        speechBubble={bubbles[selfId]}
        emojiReaction={emojis[selfId]}
        drink={drink}
        voiceActive={voiceActive}
      />

      {remotePlayers.map((remote) => (
        <PastelAvatar
          key={remote.id}
          profile={{
            nickname: remote.nickname,
            color: remote.avatarColor,
            accessory: remote.accessory,
            statusBadge: remote.statusBadge
          }}
          position={[remote.x, 0, remote.z]}
          rotationY={remote.rotationY}
          isMoving={false}
          speechBubble={bubbles[remote.id]}
          emojiReaction={emojis[remote.id]}
          drink={remote.drink}
          voiceActive={remote.voiceActive}
        />
      ))}
    </>
  );
}

export function MetaverseCanvas(props: MetaverseCanvasProps) {
  const keysPressed = useRef<Set<string>>(new Set());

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
    <Canvas shadows camera={{ position: [0, 9.5, 16.5], fov: 46 }} className="h-full w-full">
      <WorldScene {...props} keysPressed={keysPressed} />
    </Canvas>
  );
}
