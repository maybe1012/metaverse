import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import type { Group } from 'three';

export type AccessoryType = 'ribbon' | 'cat-ears' | 'star-pin';

export interface AvatarProfile {
  nickname: string;
  color: string;
  accessory: AccessoryType;
  statusBadge?: string;
}

interface PastelAvatarProps {
  profile: AvatarProfile;
  position: [number, number, number];
  rotationY: number;
  isMoving: boolean;
  speechBubble?: string;
  emojiReaction?: string;
  drink?: string;
  voiceActive?: boolean;
}

export function PastelAvatar({
  profile,
  position,
  rotationY,
  isMoving,
  speechBubble,
  emojiReaction,
  drink,
  voiceActive
}: PastelAvatarProps) {
  const bodyRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!bodyRef.current) return;
    const t = clock.getElapsedTime();
    const bounce = isMoving ? Math.abs(Math.sin(t * 10)) * 0.16 : Math.sin(t * 2.5) * 0.03;
    bodyRef.current.position.y = bounce;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={bodyRef}>
        {/* Soft shadow disc on ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.52, 24]} />
          <meshBasicMaterial color="#D9C5BA" transparent opacity={0.45} />
        </mesh>

        {/* Rounded cozy outfit body */}
        <RoundedBox args={[0.72, 0.78, 0.56]} radius={0.26} position={[0, 0.62, 0]} castShadow>
          <meshStandardMaterial color={profile.color} roughness={0.55} />
        </RoundedBox>

        {/* Cute white collar */}
        <mesh position={[0, 0.96, 0.18]} castShadow>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.6} />
        </mesh>

        {/* Left & Right stubby arms */}
        <mesh position={[-0.44, 0.64, 0]} rotation={[0, 0, 0.3]} castShadow>
          <capsuleGeometry args={[0.11, 0.24, 8, 12]} />
          <meshStandardMaterial color={profile.color} roughness={0.55} />
        </mesh>
        <mesh position={[0.44, 0.64, 0]} rotation={[0, 0, -0.3]} castShadow>
          <capsuleGeometry args={[0.11, 0.24, 8, 12]} />
          <meshStandardMaterial color={profile.color} roughness={0.55} />
        </mesh>

        {/* Feet */}
        <mesh position={[-0.18, 0.16, 0.04]} castShadow>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.6} />
        </mesh>
        <mesh position={[0.18, 0.16, 0.04]} castShadow>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.6} />
        </mesh>

        {/* Head */}
        <mesh position={[0, 1.38, 0]} castShadow>
          <sphereGeometry args={[0.45, 24, 24]} />
          <meshStandardMaterial color="#FFE9DC" roughness={0.5} />
        </mesh>

        {/* Pastel Hair Cap */}
        <mesh position={[0, 1.46, -0.04]} castShadow>
          <sphereGeometry args={[0.47, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color="#7B5E57" roughness={0.65} />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.14, 1.36, 0.41]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color="#3B2B25" />
        </mesh>
        <mesh position={[0.14, 1.36, 0.41]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color="#3B2B25" />
        </mesh>

        {/* Rosy Blush Cheeks */}
        <mesh position={[-0.24, 1.29, 0.37]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshBasicMaterial color="#FF9EBB" transparent opacity={0.75} />
        </mesh>
        <mesh position={[0.24, 1.29, 0.37]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshBasicMaterial color="#FF9EBB" transparent opacity={0.75} />
        </mesh>

        {/* Selectable Head Accessories */}
        {profile.accessory === 'ribbon' && (
          <group position={[0, 1.88, 0.04]}>
            <mesh position={[-0.14, 0, 0]} rotation={[0, 0, 0.35]} castShadow>
              <coneGeometry args={[0.12, 0.24, 12]} />
              <meshStandardMaterial color="#FF85A9" roughness={0.4} />
            </mesh>
            <mesh position={[0.14, 0, 0]} rotation={[0, 0, -0.35]} castShadow>
              <coneGeometry args={[0.12, 0.24, 12]} />
              <meshStandardMaterial color="#FF85A9" roughness={0.4} />
            </mesh>
            <mesh castShadow>
              <sphereGeometry args={[0.07, 12, 12]} />
              <meshStandardMaterial color="#FFD1E1" roughness={0.4} />
            </mesh>
          </group>
        )}

        {profile.accessory === 'cat-ears' && (
          <group position={[0, 1.78, 0]}>
            <mesh position={[-0.24, 0, 0]} rotation={[0, 0, 0.3]} castShadow>
              <coneGeometry args={[0.13, 0.28, 12]} />
              <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
            </mesh>
            <mesh position={[0.24, 0, 0]} rotation={[0, 0, -0.3]} castShadow>
              <coneGeometry args={[0.13, 0.28, 12]} />
              <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
            </mesh>
          </group>
        )}

        {profile.accessory === 'star-pin' && (
          <mesh position={[0.28, 1.72, 0.22]} rotation={[0.2, 0.3, 0.4]} castShadow>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color="#FFE082" emissive="#FFD54F" emissiveIntensity={0.35} />
          </mesh>
        )}

        {/* Held Cafe Drink / Dessert Prop */}
        {drink && (
          <group position={[0.56, 0.72, 0.22]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.11, 0.08, 0.24, 12]} />
              <meshStandardMaterial
                color={drink === 'smoothie' ? '#FF9EBB' : drink === 'macaron' ? '#9BE3C8' : '#FFFDF9'}
                roughness={0.45}
              />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial color="#FFEAF2" />
            </mesh>
          </group>
        )}

        {/* Floating Nickname, Speech Bubble, Emoji & Status Pill */}
        <Html position={[0, 2.45, 0]} center distanceFactor={11}>
          <div className="pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap">
            {emojiReaction && (
              <span className="animate-bounce text-2xl drop-shadow-sm">{emojiReaction}</span>
            )}
            {speechBubble && (
              <span className="max-w-[180px] truncate rounded-2xl border border-[#FFD6E6] bg-white/95 px-3 py-1 text-xs font-semibold text-[#4A3B32] shadow-md">
                {speechBubble}
              </span>
            )}
            {profile.statusBadge && (
              <span className="rounded-full border border-[#FFB7CE]/60 bg-[#FFEAF2]/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#D65A86] shadow-sm">
                {profile.statusBadge}
              </span>
            )}
            <span className="rounded-full border border-[#F3E2D8] bg-white/90 px-3 py-0.5 text-xs font-bold text-[#4A3B32] shadow-sm">
              {voiceActive ? '🎙️ ' : ''}
              {profile.nickname}
            </span>
          </div>
        </Html>
      </group>
    </group>
  );
}
