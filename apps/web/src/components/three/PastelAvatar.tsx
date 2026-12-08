import { forwardRef, useRef } from 'react';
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
  position?: [number, number, number];
  rotationY?: number;
  isMoving?: boolean;
  isMovingRef?: React.MutableRefObject<boolean>;
  speechBubble?: string;
  emojiReaction?: string;
  drink?: string;
  voiceActive?: boolean;
}

export const PastelAvatar = forwardRef<Group, PastelAvatarProps>(function PastelAvatar(
  {
    profile,
    position = [0, 0, 0],
    rotationY = 0,
    isMoving = false,
    isMovingRef,
    speechBubble,
    emojiReaction,
    drink,
    voiceActive
  },
  forwardedRef
) {
  const bodyRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const leftLegRef = useRef<Group>(null);
  const rightLegRef = useRef<Group>(null);
  const walkPhaseRef = useRef(0);

  useFrame((_, delta) => {
    const moving = isMovingRef ? isMovingRef.current : isMoving;
    const dt = Math.min(delta, 0.05);

    if (moving) {
      walkPhaseRef.current += dt * 12;
    } else {
      walkPhaseRef.current += dt * 2.4;
    }

    const phase = walkPhaseRef.current;
    if (bodyRef.current) {
      const targetBounce = moving ? Math.abs(Math.sin(phase)) * 0.14 : Math.sin(phase) * 0.025;
      bodyRef.current.position.y += (targetBounce - bodyRef.current.position.y) * 0.25;
      const targetTilt = moving ? 0.08 : 0;
      bodyRef.current.rotation.x += (targetTilt - bodyRef.current.rotation.x) * 0.2;
    }

    const swing = moving ? Math.sin(phase) * 0.65 : 0;
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x += (swing - leftArmRef.current.rotation.x) * 0.28;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x += (-swing - rightArmRef.current.rotation.x) * 0.28;
    }
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x += (-swing * 0.85 - leftLegRef.current.rotation.x) * 0.28;
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x += (swing * 0.85 - rightLegRef.current.rotation.x) * 0.28;
    }
  });

  return (
    <group ref={forwardedRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Soft shadow disc on ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.52, 24]} />
        <meshBasicMaterial color="#1F1736" transparent opacity={0.28} />
      </mesh>

      <group ref={bodyRef}>
        {/* Rounded cozy outfit body */}
        <RoundedBox args={[0.7, 0.74, 0.54]} radius={0.26} position={[0, 0.64, 0]} castShadow>
          <meshStandardMaterial color={profile.color} roughness={0.48} />
        </RoundedBox>

        {/* Cute white collar */}
        <mesh position={[0, 0.96, 0.18]} castShadow>
          <sphereGeometry args={[0.19, 16, 16]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.55} />
        </mesh>

        {/* Pivoted Arms */}
        <group ref={leftArmRef} position={[-0.43, 0.82, 0]}>
          <mesh position={[0, -0.16, 0]} rotation={[0, 0, 0.22]} castShadow>
            <capsuleGeometry args={[0.1, 0.24, 8, 12]} />
            <meshStandardMaterial color={profile.color} roughness={0.48} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.43, 0.82, 0]}>
          <mesh position={[0, -0.16, 0]} rotation={[0, 0, -0.22]} castShadow>
            <capsuleGeometry args={[0.1, 0.24, 8, 12]} />
            <meshStandardMaterial color={profile.color} roughness={0.48} />
          </mesh>
          {drink && (
            <group position={[0.12, -0.22, 0.22]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.1, 0.08, 0.22, 12]} />
                <meshStandardMaterial
                  color={drink === 'smoothie' ? '#FF9EBB' : drink === 'macaron' ? '#9BE3C8' : '#FFFDF9'}
                  roughness={0.4}
                />
              </mesh>
              <mesh position={[0, 0.13, 0]}>
                <sphereGeometry args={[0.09, 10, 10]} />
                <meshStandardMaterial color="#FFEAF2" />
              </mesh>
            </group>
          )}
        </group>

        {/* Pivoted Legs / Feet */}
        <group ref={leftLegRef} position={[-0.18, 0.3, 0]}>
          <mesh position={[0, -0.14, 0.04]} castShadow>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.55} />
          </mesh>
        </group>
        <group ref={rightLegRef} position={[0.18, 0.3, 0]}>
          <mesh position={[0, -0.14, 0.04]} castShadow>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.55} />
          </mesh>
        </group>

        {/* Head */}
        <mesh position={[0, 1.38, 0]} castShadow>
          <sphereGeometry args={[0.44, 24, 24]} />
          <meshStandardMaterial color="#FFE9DC" roughness={0.48} />
        </mesh>

        {/* Pastel Hair Cap */}
        <mesh position={[0, 1.46, -0.04]} castShadow>
          <sphereGeometry args={[0.46, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color="#6D5049" roughness={0.6} />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.14, 1.36, 0.4]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color="#3B2B25" />
        </mesh>
        <mesh position={[0.14, 1.36, 0.4]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color="#3B2B25" />
        </mesh>

        {/* Rosy Blush Cheeks */}
        <mesh position={[-0.24, 1.29, 0.36]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshBasicMaterial color="#FF9EBB" transparent opacity={0.78} />
        </mesh>
        <mesh position={[0.24, 1.29, 0.36]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshBasicMaterial color="#FF9EBB" transparent opacity={0.78} />
        </mesh>

        {/* Selectable Head Accessories */}
        {profile.accessory === 'ribbon' && (
          <group position={[0, 1.88, 0.04]}>
            <mesh position={[-0.14, 0, 0]} rotation={[0, 0, 0.35]} castShadow>
              <coneGeometry args={[0.12, 0.24, 12]} />
              <meshStandardMaterial color="#FF85A9" roughness={0.38} />
            </mesh>
            <mesh position={[0.14, 0, 0]} rotation={[0, 0, -0.35]} castShadow>
              <coneGeometry args={[0.12, 0.24, 12]} />
              <meshStandardMaterial color="#FF85A9" roughness={0.38} />
            </mesh>
            <mesh castShadow>
              <sphereGeometry args={[0.07, 12, 12]} />
              <meshStandardMaterial color="#FFD1E1" roughness={0.38} />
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
            <meshStandardMaterial color="#FFE082" emissive="#FFD54F" emissiveIntensity={1.1} />
          </mesh>
        )}

        {/* Floating Nickname, Speech Bubble, Emoji & Status Pill */}
        <Html position={[0, 2.45, 0]} center>
          <div className="pointer-events-none flex flex-col items-center gap-1 whitespace-nowrap">
            {emojiReaction && (
              <span className="animate-bounce text-2xl drop-shadow-md">{emojiReaction}</span>
            )}
            {speechBubble && (
              <span className="max-w-[180px] truncate rounded-2xl border border-[#FFD6E6] bg-white/95 px-3 py-1 text-xs font-semibold text-[#4A3B32] shadow-md">
                {speechBubble}
              </span>
            )}
            {profile.statusBadge && (
              <span className="rounded-full border border-[#FFB7CE]/70 bg-[#1F1736]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#FFD6E6] shadow-sm backdrop-blur-sm">
                {profile.statusBadge}
              </span>
            )}
            <span className="rounded-full border border-white/75 bg-white/95 px-3 py-0.5 text-xs font-bold text-[#4A3B32] shadow-sm">
              {voiceActive ? '🎙️ ' : ''}
              {profile.nickname}
            </span>
          </div>
        </Html>
      </group>
    </group>
  );
});
