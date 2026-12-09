/**
 * Development-only avatar line-up page (not part of the production build).
 *
 * Open http://localhost:5173/avatar-lab.html while `npm run dev` is running.
 *   ?set=characters            every character type with its default colours
 *   ?set=lookbooks&group=girl  every lookbook of a group on each character of that group
 *   ?set=accessories&char=bear every head accessory on one character
 *   ?set=outfits&char=girl     every outfit on one character
 *   &view=front|side|back|quarter   &pose=stand|lounge-seated   &cols=6   &zoom=1.4
 */
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import '../index.css';
import {
  PastelAvatar,
  type AvatarPoseMode,
  type AvatarProfile,
  type CharacterType
} from '../components/three/PastelAvatar';
import {
  ACCESSORIES,
  CHARACTER_OPTIONS,
  OUTFITS,
  applyCharacterSelection,
  applyLookbookToProfile,
  getLookbooksFor
} from '../world/avatarCatalog';

interface LabCell {
  label: string;
  profile: AvatarProfile;
}

const BASE_PROFILE: AvatarProfile = {
  characterType: 'girl',
  nickname: '',
  color: '#FF9EBB',
  skinColor: '#EED0BE',
  hairColor: '#5B3D32',
  bottomColor: '#3B526B',
  shoeColor: '#5C4033',
  eyeColor: '#3B82F6',
  accessory: 'none',
  backGear: 'none',
  outfit: 'none'
};

function profileFor(type: CharacterType): AvatarProfile {
  return applyCharacterSelection(BASE_PROFILE, type);
}

function buildCells(params: URLSearchParams): LabCell[] {
  const set = params.get('set') ?? 'characters';
  const char = (params.get('char') ?? 'girl') as CharacterType;

  if (set === 'lookbooks') {
    const group = params.get('group') ?? 'girl';
    const chars = CHARACTER_OPTIONS.filter((c) => c.group === group);
    return chars.flatMap((c) =>
      getLookbooksFor(c.id).map((look) => ({
        label: `${c.label} · ${look.name}`,
        profile: applyLookbookToProfile(profileFor(c.id), look)
      }))
    );
  }
  if (set === 'accessories') {
    return ACCESSORIES.map((acc) => ({
      label: `${acc.emoji} ${acc.label}`,
      profile: { ...profileFor(char), accessory: acc.id }
    }));
  }
  if (set === 'outfits') {
    return OUTFITS.map((outfit) => ({
      label: `${outfit.emoji} ${outfit.label}`,
      profile: { ...profileFor(char), outfit: outfit.id }
    }));
  }
  return CHARACTER_OPTIONS.map((c) => ({
    label: `${c.emoji} ${c.label}`,
    profile: profileFor(c.id)
  }));
}

const VIEW_ROTATION: Record<string, number> = {
  front: 0,
  quarter: -0.6,
  side: -Math.PI / 2,
  back: Math.PI
};

function AvatarLab() {
  const params = new URLSearchParams(window.location.search);
  const cells = buildCells(params);
  const cols = Math.max(1, Number(params.get('cols')) || Math.min(cells.length, 6));
  const rows = Math.ceil(cells.length / cols);
  const zoom = Number(params.get('zoom')) || 1;
  const pose = (params.get('pose') ?? 'stand') as AvatarPoseMode;
  const rotationY = VIEW_ROTATION[params.get('view') ?? 'front'] ?? 0;
  const cellW = 1.15;
  const cellH = 2.35;

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#FFF7F0' }}>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 10], zoom: 150 * zoom, near: 0.1, far: 50 }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
      >
        <hemisphereLight args={['#FFFDF9', '#FDE2E8', 1.55]} />
        <directionalLight position={[1.2, 2.4, 3.2]} intensity={1.15} color="#FFF8F0" />
        <pointLight position={[-1.8, 1.2, 2.2]} intensity={0.65} color="#FFE4E6" />
        <Suspense fallback={null}>
          {cells.map((cell, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const x = (col - (cols - 1) / 2) * cellW;
            const y = ((rows - 1) / 2 - row) * cellH - 0.95;
            return (
              <group key={idx} position={[x, y, 0]}>
                {/* 1.0m / 1.5m / 2.0m height rulers */}
                {[1, 1.5, 2].map((h) => (
                  <mesh key={h} position={[0, h, -0.6]}>
                    <boxGeometry args={[cellW * 0.92, 0.004, 0.004]} />
                    <meshBasicMaterial color="#E7D5CB" />
                  </mesh>
                ))}
                <mesh position={[0, -0.006, 0]}>
                  <boxGeometry args={[cellW * 0.92, 0.012, 0.6]} />
                  <meshBasicMaterial color="#F1E4DC" />
                </mesh>
                <PastelAvatar
                  profile={{ ...cell.profile, nickname: cell.label }}
                  rotationY={rotationY}
                  poseMode={pose}
                  seatHeight={0.45}
                  hideAuraRing
                />
              </group>
            );
          })}
        </Suspense>
      </Canvas>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AvatarLab />
  </StrictMode>
);
