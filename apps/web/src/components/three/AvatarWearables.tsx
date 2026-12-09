import { RoundedBox } from '@react-three/drei';
import type { AccessoryType, BackGearType, OutfitType } from './PastelAvatar';

type Vec3 = [number, number, number];

/**
 * Describes a head so accessories can be fitted to it. All numbers are in the space of the
 * group that holds the wearable (metres). Without a fit the accessories use the positions
 * that were hand-tuned for the classic girl model (her head bone space).
 */
export interface HeadFit {
  center: Vec3;
  /** Centre → crown (where a hat rests), centre → ear, centre → face surface. */
  top: number;
  side: number;
  front: number;
  eyeY: number;
  eyeZ: number;
  /** Distance of each eye from the middle of the face. */
  eyeSpread: number;
  /** Size of small ornaments (ribbon, flower, pin) and of hats. */
  ornamentScale: number;
  hatScale: number;
  /** Moves hair bands / headphones forward so they sit in front of animal ears. */
  bandZ?: number;
}

interface HeadLayout {
  ribbon: Vec3;
  flower: Vec3;
  star: Vec3;
  ornamentScale: number;
  catBand: { pos: Vec3; scale: number };
  bunnyBand: { pos: Vec3; scale: number };
  pearlBand: { pos: Vec3; scale: number };
  phones: { z: number; arcY: number; cupY: number; radius: number; cupScale: number };
  crown: Vec3;
  hatScale: number;
  beret: { pos: Vec3; scale: number };
  glasses: { pos: Vec3; scale: number };
}

const CLASSIC_LAYOUT: HeadLayout = {
  ribbon: [0.088, 0.315, 0.045],
  flower: [-0.09, 0.3, 0.06],
  star: [0.088, 0.245, 0.105],
  ornamentScale: 1,
  catBand: { pos: [0, 0.375, 0.068], scale: 1 },
  bunnyBand: { pos: [0, 0.37, 0.055], scale: 1 },
  pearlBand: { pos: [0, 0.255, 0.045], scale: 1 },
  phones: { z: 0.052, arcY: 0.285, cupY: 0.185, radius: 0.098, cupScale: 1 },
  crown: [0, 0.345, 0.06],
  hatScale: 1,
  beret: { pos: [0, 0.345, 0.06], scale: 1 },
  glasses: { pos: [0.005, 0.155, 0.135], scale: 1 }
};

function layoutFromFit(fit: HeadFit): HeadLayout {
  const [cx, cy, cz] = fit.center;
  // Point on the head surface in a given direction, so pins sit on the hair instead of floating
  const surface = (dx: number, dy: number, dz: number): Vec3 => {
    const len = Math.hypot(dx, dy, dz) || 1;
    return [
      cx + (dx / len) * fit.side,
      cy + (dy / len) * fit.top,
      cz + (dz / len) * fit.front
    ];
  };
  const bandZ = fit.bandZ ?? 0.012;
  // A band pushed forward rides a smaller circle of the head
  const shrink = Math.sqrt(Math.max(0.3, 1 - (bandZ / fit.front) ** 2));
  const bandRadius = ((fit.side + fit.top) / 2) * 1.03 * shrink;
  const bandPos: Vec3 = [cx, cy + (fit.top * shrink - bandRadius) * 0.5, cz + bandZ];
  // Hats rest where their rim meets the curve of the head, so a wide hat sits lower than a mini hat
  const rim = Math.min(0.92, (0.095 * fit.hatScale) / fit.side);
  const crownY = cy + fit.top * Math.sqrt(1 - rim * rim) - 0.004;

  return {
    ribbon: surface(0.62, 0.72, 0.3),
    flower: surface(-0.64, 0.68, 0.34),
    star: surface(0.6, 0.4, 0.68),
    ornamentScale: fit.ornamentScale,
    catBand: { pos: bandPos, scale: bandRadius / 0.092 },
    bunnyBand: { pos: bandPos, scale: bandRadius / 0.094 },
    pearlBand: { pos: [cx, bandPos[1], cz + bandZ + 0.018], scale: bandRadius / 0.102 },
    phones: {
      z: cz + (fit.bandZ ?? 0),
      arcY: cy,
      cupY: cy - 0.012,
      radius: fit.side * 1.03 * shrink,
      cupScale: fit.ornamentScale
    },
    crown: [cx, crownY, cz],
    // A beret is a soft wide disc: it rests higher than a fitted cap and is scaled more gently
    beret: { pos: [cx, cy + fit.top * 0.6, cz], scale: Math.max(1, fit.hatScale * 0.75) },
    hatScale: fit.hatScale,
    glasses: {
      pos: [cx, fit.eyeY, fit.eyeZ + 0.016],
      scale: fit.eyeSpread / 0.038
    }
  };
}

/** Accessories that cover the top of the head (used to hide built-in caps / spread ears). */
export function isHatAccessory(accessory: AccessoryType | undefined): boolean {
  return (
    accessory === 'beret' ||
    accessory === 'chef-hat' ||
    accessory === 'army-cap' ||
    accessory === 'explorer-hat'
  );
}

const ARMY_OLIVE = '#8A9A6B';
const ARMY_OLIVE_DARK = '#74845A';

export function HeadWearable({
  accessory,
  accentColor,
  scale = 1,
  fit
}: {
  accessory: AccessoryType;
  accentColor: string;
  scale?: number;
  fit?: HeadFit;
}) {
  if (accessory === 'none') return null;
  const layout = fit ? layoutFromFit(fit) : CLASSIC_LAYOUT;
  const o = layout.ornamentScale;
  const h = layout.hatScale;

  return (
    <group scale={scale}>
      {accessory === 'ribbon' && (
        <group position={layout.ribbon} rotation={[0.15, 0.25, -0.38]} scale={o}>
          <mesh position={[-0.036, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <coneGeometry args={[0.032, 0.065, 10]} />
            <meshStandardMaterial color={accentColor} roughness={0.4} />
          </mesh>
          <mesh position={[0.036, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
            <coneGeometry args={[0.032, 0.065, 10]} />
            <meshStandardMaterial color={accentColor} roughness={0.4} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.3} />
          </mesh>
        </group>
      )}

      {accessory === 'cat-ears' && (
        <group position={layout.catBand.pos} rotation={[-0.08, 0, 0]} scale={layout.catBand.scale}>
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[0.092, 0.009, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#1E293B" roughness={0.35} />
          </mesh>
          {[-0.058, 0.058].map((ex, i) => (
            <group key={i} position={[ex, 0.09, 0]} rotation={[0.05, 0, ex < 0 ? 0.24 : -0.24]}>
              <mesh castShadow>
                <coneGeometry args={[0.036, 0.078, 4]} />
                <meshStandardMaterial color="#1E293B" roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.005, 0.014]}>
                <coneGeometry args={[0.021, 0.05, 4]} />
                <meshStandardMaterial color={accentColor} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {accessory === 'star-pin' && (
        <group position={layout.star} rotation={[0.1, 0.4, -0.35]} scale={o}>
          <mesh>
            <octahedronGeometry args={[0.02, 0]} />
            <meshStandardMaterial color="#FDE68A" emissive="#FBBF24" emissiveIntensity={0.85} metalness={0.5} roughness={0.2} />
          </mesh>
        </group>
      )}

      {accessory === 'headphones' && (
        <group position={[0, 0, layout.phones.z]}>
          <mesh position={[0, layout.phones.arcY, 0]}>
            <torusGeometry args={[layout.phones.radius, 0.012 * layout.phones.cupScale, 10, 26, Math.PI]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.3} metalness={0.25} />
          </mesh>
          {[-1, 1].map((sideSign) => (
            <mesh
              key={sideSign}
              position={[sideSign * (layout.phones.radius - 0.002), layout.phones.cupY, 0]}
              rotation={[0, 0, Math.PI / 2]}
              scale={layout.phones.cupScale}
              castShadow
            >
              <cylinderGeometry args={[0.04, 0.04, 0.03, 16]} />
              <meshStandardMaterial color={accentColor} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {accessory === 'beret' && (
        <group position={layout.beret.pos} scale={layout.beret.scale}>
          <group position={[-0.012, 0.045, 0.005]} rotation={[-0.12, 0, 0.22]}>
            <mesh scale={[1.15, 0.42, 1.15]} castShadow>
              <sphereGeometry args={[0.128, 22, 14]} />
              <meshStandardMaterial color={accentColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.056, 0]}>
              <cylinderGeometry args={[0.008, 0.01, 0.025, 8]} />
              <meshStandardMaterial color="#4A3B32" roughness={0.7} />
            </mesh>
          </group>
        </group>
      )}

      {accessory === 'chef-hat' && (
        <group position={layout.crown} scale={h}>
          {/* Fitted band + soft puffed crown */}
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.106, 0.07, 20]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.13, 0]} scale={[1, 0.82, 1]} castShadow>
            <sphereGeometry args={[0.108, 18, 14]} />
            <meshStandardMaterial color="#FFFDF9" roughness={0.88} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const ang = (idx * Math.PI * 2) / 6;
            return (
              <mesh key={idx} position={[Math.cos(ang) * 0.08, 0.105, Math.sin(ang) * 0.08]} castShadow>
                <sphereGeometry args={[0.058, 12, 10]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.88} />
              </mesh>
            );
          })}
        </group>
      )}

      {accessory === 'army-cap' && (
        <group position={layout.crown} scale={h}>
          <group rotation={[-0.06, 0, 0]}>
            <mesh position={[0, 0.03, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.108, 0.075, 20]} />
              <meshStandardMaterial color={ARMY_OLIVE} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.07, 0]} scale={[1, 0.22, 1]}>
              <sphereGeometry args={[0.1, 18, 10]} />
              <meshStandardMaterial color={ARMY_OLIVE} roughness={0.8} />
            </mesh>
            {/* Front brim */}
            <mesh position={[0, 0.002, 0.1]} rotation={[0.16, 0, 0]} scale={[1.05, 0.16, 0.8]} castShadow>
              <cylinderGeometry args={[0.1, 0.104, 0.06, 18, 1, false, -Math.PI * 0.5, Math.PI]} />
              <meshStandardMaterial color={ARMY_OLIVE_DARK} roughness={0.7} />
            </mesh>
            {/* Gold star badge */}
            <mesh position={[0, 0.036, 0.106]} rotation={[0, 0, Math.PI / 4]}>
              <octahedronGeometry args={[0.016, 0]} />
              <meshStandardMaterial color="#FDE68A" emissive="#FBBF24" emissiveIntensity={0.4} metalness={0.4} roughness={0.3} />
            </mesh>
          </group>
        </group>
      )}

      {accessory === 'explorer-hat' && (
        <group position={layout.crown} scale={h}>
          <group rotation={[-0.08, 0, 0.04]}>
            <mesh position={[0, 0.012, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.155, 0.014, 26]} />
              <meshStandardMaterial color="#E3CFA8" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.082, 0.1, 0.085, 20]} />
              <meshStandardMaterial color="#E3CFA8" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.1, 0]} scale={[1, 0.3, 1]}>
              <sphereGeometry args={[0.082, 16, 10]} />
              <meshStandardMaterial color="#E3CFA8" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.032, 0]}>
              <cylinderGeometry args={[0.099, 0.102, 0.022, 20]} />
              <meshStandardMaterial color="#8C6B52" roughness={0.7} />
            </mesh>
          </group>
        </group>
      )}

      {accessory === 'glasses' && (
        <group position={layout.glasses.pos} rotation={[-0.12, 0, 0]} scale={layout.glasses.scale}>
          {[-0.038, 0.038].map((gx) => (
            <mesh key={gx} position={[gx, 0, 0]}>
              <torusGeometry args={[0.026, 0.0042, 8, 20]} />
              <meshStandardMaterial color="#B45309" metalness={0.75} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, 0.006, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.003, 0.003, 0.028, 8]} />
            <meshStandardMaterial color="#B45309" metalness={0.75} roughness={0.2} />
          </mesh>
        </group>
      )}

      {accessory === 'flower-clip' && (
        <group position={layout.flower} rotation={[0.12, -0.32, 0.34]} scale={o}>
          {[0, 1, 2, 3, 4].map((idx) => {
            const ang = (idx * Math.PI * 2) / 5;
            return (
              <mesh key={idx} position={[Math.cos(ang) * 0.026, Math.sin(ang) * 0.026, 0]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshStandardMaterial color={accentColor} roughness={0.38} />
              </mesh>
            );
          })}
          <mesh position={[0, 0, 0.008]}>
            <sphereGeometry args={[0.015, 10, 10]} />
            <meshStandardMaterial color="#FDE68A" roughness={0.3} />
          </mesh>
        </group>
      )}

      {accessory === 'pearl-band' && (
        <group position={layout.pearlBand.pos} rotation={[-0.14, 0, 0]} scale={layout.pearlBand.scale}>
          <mesh>
            <torusGeometry args={[0.102, 0.006, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#FFF7F0" roughness={0.25} />
          </mesh>
          {[-0.072, -0.038, 0, 0.038, 0.072].map((px, idx) => {
            const py = Math.sqrt(Math.max(0, 0.102 * 0.102 - px * px));
            return (
              <mesh key={idx} position={[px, py, 0.008]}>
                <sphereGeometry args={[0.014, 10, 10]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.18} metalness={0.1} />
              </mesh>
            );
          })}
        </group>
      )}

      {accessory === 'bunny-ears' && (
        <group position={layout.bunnyBand.pos} rotation={[-0.06, 0, 0]} scale={layout.bunnyBand.scale}>
          <mesh>
            <torusGeometry args={[0.094, 0.008, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#FFF7F0" roughness={0.4} />
          </mesh>
          {[-0.048, 0.048].map((bx, i) => (
            <group key={i} position={[bx, 0.145, 0]} rotation={[0.06, 0, bx < 0 ? 0.12 : -0.18]}>
              <mesh scale={[0.72, 1.8, 0.45]} castShadow>
                <capsuleGeometry args={[0.025, 0.075, 6, 10]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
              </mesh>
              <mesh position={[0, -0.004, 0.011]} scale={[0.45, 1.4, 0.25]}>
                <capsuleGeometry args={[0.02, 0.06, 6, 8]} />
                <meshStandardMaterial color={accentColor} roughness={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

export function BackWearable({
  backGear,
  accentColor,
  scale = 1
}: {
  backGear: BackGearType;
  accentColor: string;
  scale?: number;
}) {
  if (backGear === 'none') return null;

  return (
    <group scale={scale}>
      {backGear === 'backpack' && (
        <group position={[0, 0.02, -0.118]} rotation={[-0.06, 0, 0]}>
          <RoundedBox args={[0.2, 0.24, 0.1]} radius={0.035} smoothness={4} castShadow>
            <meshStandardMaterial color={accentColor} roughness={0.62} />
          </RoundedBox>
          <RoundedBox position={[0, -0.05, -0.045]} args={[0.15, 0.11, 0.04]} radius={0.02} smoothness={3}>
            <meshStandardMaterial color="#FFFDF9" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0.145, 0]}>
            <torusGeometry args={[0.028, 0.007, 8, 14, Math.PI]} />
            <meshStandardMaterial color="#FDE68A" roughness={0.4} />
          </mesh>
        </group>
      )}

      {backGear === 'wings' && (
        <group position={[0, 0.17, -0.115]}>
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[side * 0.07, 0.03, 0]}
              rotation={[0.12, side * -0.45, side * 0.25]}
            >
              <mesh scale={[0.9, 1.5, 0.18]}>
                <sphereGeometry args={[0.14, 14, 12]} />
                <meshPhysicalMaterial
                  color="#F8FAFC"
                  emissive={accentColor}
                  emissiveIntensity={0.45}
                  roughness={0.15}
                  transparent
                  opacity={0.78}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

/** Torso box an outfit is draped over, in the space of the group that holds the overlay. */
export interface TorsoFit {
  width: number;
  height: number;
  depth: number;
  centerY: number;
  /** Bottom edge of the hips: aprons and overalls hang down to here. */
  hipY: number;
  /** Where the hem of an apron ends (pushed forward over a skirt, or over the lap when seated). */
  lapEnd?: { y: number; z: number };
}

/** Paint splashes on the painter's apron, in unit coordinates of the lower panel. */
const APRON_PAINT_DABS: { x: number; y: number; color: string }[] = [
  { x: -0.24, y: 0.24, color: '#FF9EBB' },
  { x: 0.22, y: 0.08, color: '#C9B6F2' },
  { x: -0.08, y: -0.2, color: '#FDE68A' },
  { x: 0.26, y: -0.3, color: '#93C5FD' }
];

function Apron({
  torso,
  color,
  bib,
  lap
}: {
  torso: TorsoFit;
  color: string;
  bib?: React.ReactNode;
  lap?: React.ReactNode;
}) {
  const frontZ = torso.depth / 2 + 0.014;
  const top = torso.centerY + torso.height * 0.3;
  const waistY = torso.centerY - torso.height * 0.3;
  const width = torso.width * 0.88;
  const bibHeight = top - waistY;
  const end = torso.lapEnd ?? { y: torso.hipY - 0.05, z: frontZ };
  const lapDy = waistY - end.y;
  const lapDz = Math.max(frontZ, end.z) - frontZ;
  const lapLength = Math.hypot(lapDy, lapDz);
  const lapTilt = -Math.atan2(lapDz, lapDy);

  return (
    <group>
      <RoundedBox position={[0, (top + waistY) / 2, frontZ]} args={[width, bibHeight + 0.02, 0.022]} radius={0.01} smoothness={3} castShadow>
        <meshStandardMaterial color={color} roughness={0.85} />
      </RoundedBox>
      <group position={[0, (top + waistY) / 2, frontZ + 0.013]} scale={[width, bibHeight, 1]}>
        {bib}
      </group>
      {/* Lower panel hinged at the waist so it can drape over a skirt or a seated lap */}
      <group position={[0, waistY, frontZ]} rotation={[lapTilt, 0, 0]}>
        <RoundedBox position={[0, -lapLength / 2, 0]} args={[width * 1.12, lapLength + 0.02, 0.022]} radius={0.01} smoothness={3} castShadow>
          <meshStandardMaterial color={color} roughness={0.85} />
        </RoundedBox>
        <group position={[0, -lapLength / 2, 0.013]} scale={[width, lapLength, 1]}>
          {lap}
        </group>
      </group>
      {/* Waist tie that wraps around the body */}
      <RoundedBox
        position={[0, waistY, 0]}
        args={[torso.width * 1.04, 0.035, torso.depth * 1.08]}
        radius={0.012}
        smoothness={3}
      >
        <meshStandardMaterial color={color} roughness={0.85} />
      </RoundedBox>
      {/* Neck straps */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * width * 0.3, top + torso.height * 0.1, frontZ - 0.012]}
          rotation={[0.18, 0, side * 0.22]}
        >
          <boxGeometry args={[0.024, torso.height * 0.24, 0.012]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Concept outfits layered over the plain top: chef, painter, military, sailor, overalls.
 * Each one is built from the torso box so it follows slim and chubby builds alike.
 */
export function OutfitOverlay({
  outfit,
  torso,
  accentColor,
  scale = 1
}: {
  outfit: OutfitType;
  torso: TorsoFit;
  accentColor: string;
  scale?: number;
}) {
  if (outfit === 'none') return null;
  const frontZ = torso.depth / 2;
  const topY = torso.centerY + torso.height / 2;

  return (
    <group scale={scale}>
      {outfit === 'chef' && (
        <>
          <Apron
            torso={torso}
            color="#FFFDF9"
            lap={
              <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[0.46, 0.42, 0.01]} />
                <meshStandardMaterial color="#F1E4DC" roughness={0.85} />
              </mesh>
            }
          />
          {/* Neckerchief */}
          <mesh position={[0, topY - 0.035, frontZ + 0.02]} rotation={[Math.PI, 0, 0]} scale={[1.25, 1, 0.5]}>
            <coneGeometry args={[0.052, 0.085, 3]} />
            <meshStandardMaterial color="#FF8FA3" roughness={0.7} />
          </mesh>
          <mesh position={[0, topY - 0.005, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[Math.min(torso.width, torso.depth) * 0.36, 0.014, 8, 18]} />
            <meshStandardMaterial color="#FF8FA3" roughness={0.7} />
          </mesh>
        </>
      )}

      {outfit === 'painter' && (
        <Apron
          torso={torso}
          color="#EAD9BE"
          lap={APRON_PAINT_DABS.map((dab, idx) => (
            <mesh key={idx} position={[dab.x, dab.y, 0]} scale={[1, 1, 0.12]}>
              <sphereGeometry args={[0.11, 10, 8]} />
              <meshStandardMaterial color={dab.color} roughness={0.6} />
            </mesh>
          ))}
          bib={
            <>
              <mesh position={[-0.22, -0.12, 0]} scale={[1, 1, 0.12]}>
                <sphereGeometry args={[0.1, 10, 8]} />
                <meshStandardMaterial color="#9BE3C8" roughness={0.6} />
              </mesh>
              {/* Chest pocket with two brushes */}
              <mesh position={[0.18, -0.08, 0]}>
                <boxGeometry args={[0.36, 0.34, 0.012]} />
                <meshStandardMaterial color="#D9C4A3" roughness={0.85} />
              </mesh>
              {[
                { x: 0.11, tip: '#FF9EBB', lean: 0.1 },
                { x: 0.25, tip: '#93C5FD', lean: -0.14 }
              ].map((brush) => (
                <group key={brush.x} position={[brush.x, 0.18, 0.004]} rotation={[0, 0, brush.lean]}>
                  <mesh>
                    <boxGeometry args={[0.05, 0.5, 0.008]} />
                    <meshStandardMaterial color="#8C6B52" roughness={0.6} />
                  </mesh>
                  <mesh position={[0, 0.3, 0]}>
                    <boxGeometry args={[0.08, 0.18, 0.01]} />
                    <meshStandardMaterial color={brush.tip} roughness={0.5} />
                  </mesh>
                </group>
              ))}
            </>
          }
        />
      )}

      {outfit === 'military' && (
        <>
          {/* Field vest */}
          <RoundedBox
            position={[0, torso.centerY + torso.height * 0.06, 0]}
            args={[torso.width * 1.05, torso.height * 0.74, torso.depth * 1.1]}
            radius={Math.min(0.06, torso.depth * 0.3)}
            smoothness={4}
            castShadow
          >
            <meshStandardMaterial color={ARMY_OLIVE} roughness={0.85} />
          </RoundedBox>
          {/* Chest pockets */}
          {[-1, 1].map((side) => (
            <RoundedBox
              key={side}
              position={[side * torso.width * 0.24, torso.centerY + torso.height * 0.14, frontZ * 1.1 + 0.008]}
              args={[torso.width * 0.3, torso.height * 0.2, 0.02]}
              radius={0.008}
              smoothness={3}
            >
              <meshStandardMaterial color={ARMY_OLIVE_DARK} roughness={0.85} />
            </RoundedBox>
          ))}
          {/* Belt + buckle */}
          <RoundedBox
            position={[0, torso.centerY - torso.height * 0.36, 0]}
            args={[torso.width * 1.07, 0.05, torso.depth * 1.13]}
            radius={0.014}
            smoothness={3}
          >
            <meshStandardMaterial color="#7A5C48" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, torso.centerY - torso.height * 0.36, frontZ * 1.13 + 0.006]}>
            <boxGeometry args={[0.05, 0.04, 0.012]} />
            <meshStandardMaterial color="#FDE68A" metalness={0.5} roughness={0.3} />
          </mesh>
          {/* Shoulder straps */}
          {[-1, 1].map((side) => (
            <RoundedBox
              key={side}
              position={[side * torso.width * 0.4, topY + 0.004, 0]}
              args={[torso.width * 0.22, 0.022, torso.depth * 0.5]}
              radius={0.008}
              smoothness={3}
            >
              <meshStandardMaterial color={ARMY_OLIVE_DARK} roughness={0.8} />
            </RoundedBox>
          ))}
        </>
      )}

      {outfit === 'sailor' && (
        <>
          {/* Wide collar: front V + square back flap */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * torso.width * 0.2, topY - torso.height * 0.16, frontZ + 0.012]}
              rotation={[0, 0, side * 0.5]}
            >
              <boxGeometry args={[torso.width * 0.26, torso.height * 0.36, 0.018]} />
              <meshStandardMaterial color="#FFFDF9" roughness={0.75} />
            </mesh>
          ))}
          <RoundedBox
            position={[0, topY - torso.height * 0.14, -frontZ - 0.012]}
            args={[torso.width * 0.86, torso.height * 0.32, 0.02]}
            radius={0.008}
            smoothness={3}
          >
            <meshStandardMaterial color="#FFFDF9" roughness={0.75} />
          </RoundedBox>
          <mesh position={[0, topY - torso.height * 0.26, -frontZ - 0.024]}>
            <boxGeometry args={[torso.width * 0.78, 0.012, 0.006]} />
            <meshStandardMaterial color="#5B7BB5" roughness={0.6} />
          </mesh>
          <RoundedBox
            position={[0, topY - 0.012, 0]}
            args={[torso.width * 0.9, 0.03, torso.depth * 1.04]}
            radius={0.012}
            smoothness={3}
          >
            <meshStandardMaterial color="#FFFDF9" roughness={0.75} />
          </RoundedBox>
          {/* Ribbon tie */}
          <group position={[0, topY - torso.height * 0.36, frontZ + 0.026]}>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.03, -0.012, 0]} rotation={[0, 0, side * (Math.PI / 2 + 0.5)]} scale={[1, 1, 0.5]}>
                <coneGeometry args={[0.028, 0.06, 8]} />
                <meshStandardMaterial color={accentColor} roughness={0.5} />
              </mesh>
            ))}
            <mesh>
              <sphereGeometry args={[0.016, 10, 10]} />
              <meshStandardMaterial color={accentColor} roughness={0.5} />
            </mesh>
          </group>
        </>
      )}

      {outfit === 'overalls' && (
        <>
          {/* Bib */}
          <RoundedBox
            position={[0, torso.centerY - torso.height * 0.04, frontZ + 0.013]}
            args={[torso.width * 0.6, torso.height * 0.52, 0.022]}
            radius={0.01}
            smoothness={3}
            castShadow
          >
            <meshStandardMaterial color="#8FB1D6" roughness={0.85} />
          </RoundedBox>
          <mesh position={[0, torso.centerY - torso.height * 0.02, frontZ + 0.026]}>
            <boxGeometry args={[torso.width * 0.3, torso.height * 0.18, 0.008]} />
            <meshStandardMaterial color="#7C9FC6" roughness={0.85} />
          </mesh>
          {/* Waist band that hides the top below the bib */}
          <RoundedBox
            position={[0, (torso.centerY - torso.height * 0.3 + torso.hipY) / 2, 0]}
            args={[
              torso.width * 1.05,
              torso.centerY - torso.height * 0.3 - torso.hipY + 0.02,
              torso.depth * 1.1
            ]}
            radius={Math.min(0.05, torso.depth * 0.25)}
            smoothness={4}
          >
            <meshStandardMaterial color="#8FB1D6" roughness={0.85} />
          </RoundedBox>
          {/* Straps over the shoulders with buttons */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * torso.width * 0.22, topY - torso.height * 0.13, frontZ + 0.008]}>
                <boxGeometry args={[0.034, torso.height * 0.3, 0.014]} />
                <meshStandardMaterial color="#8FB1D6" roughness={0.85} />
              </mesh>
              <mesh position={[side * torso.width * 0.22, topY + 0.004, 0]}>
                <boxGeometry args={[0.034, 0.014, torso.depth + 0.03]} />
                <meshStandardMaterial color="#8FB1D6" roughness={0.85} />
              </mesh>
              <mesh position={[side * torso.width * 0.22, topY - torso.height * 0.4, -frontZ - 0.008]}>
                <boxGeometry args={[0.034, torso.height * 0.84, 0.014]} />
                <meshStandardMaterial color="#8FB1D6" roughness={0.85} />
              </mesh>
              <mesh position={[side * torso.width * 0.22, torso.centerY + torso.height * 0.17, frontZ + 0.028]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 0.008, 12]} />
                <meshStandardMaterial color="#FDE68A" metalness={0.4} roughness={0.35} />
              </mesh>
            </group>
          ))}
        </>
      )}
    </group>
  );
}
