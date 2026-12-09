export interface PlazaSeat {
  id: string;
  label: string;
  x: number;
  z: number;
  rotY: number;
  seatHeight: number;
  approachX: number;
  approachZ: number;
}

export function transformLocalSeat(
  originX: number,
  originZ: number,
  rotY: number,
  localX: number,
  localZ: number
): [number, number] {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [
    Number((originX + localX * cos + localZ * sin).toFixed(3)),
    Number((originZ - localX * sin + localZ * cos).toFixed(3))
  ];
}

function makeSeat(
  id: string,
  label: string,
  originX: number,
  originZ: number,
  rotY: number,
  localX: number,
  localZ: number,
  seatHeight: number,
  approachDist = 0.72
): PlazaSeat {
  const [x, z] = transformLocalSeat(originX, originZ, rotY, localX, localZ);
  const [approachX, approachZ] = transformLocalSeat(
    originX,
    originZ,
    rotY,
    localX,
    localZ + approachDist
  );
  return { id, label, x, z, rotY, seatHeight, approachX, approachZ };
}

export const PLAZA_SEATS: PlazaSeat[] = [
  // Left Sci-Fi Lounge Bench ([-3.2, 0, 1.9], rotY = Math.PI * 0.18)
  makeSeat('bench-left-1', '왼쪽 벤치', -3.2, 1.9, Math.PI * 0.18, -0.44, 0.05, 0.47),
  makeSeat('bench-left-2', '왼쪽 벤치', -3.2, 1.9, Math.PI * 0.18, 0.44, 0.05, 0.47),

  // Right Sci-Fi Lounge Bench ([3.2, 0, 1.9], rotY = -Math.PI * 0.18)
  makeSeat('bench-right-1', '오른쪽 벤치', 3.2, 1.9, -Math.PI * 0.18, -0.44, 0.05, 0.47),
  makeSeat('bench-right-2', '오른쪽 벤치', 3.2, 1.9, -Math.PI * 0.18, 0.44, 0.05, 0.47),

  // North-West Lounge Sofa ([-3.2, 0.02, -1.8], rotY = Math.PI * 0.25)
  makeSeat('sofa-nw-1', '라운지 소파', -3.2, -1.8, Math.PI * 0.25, -0.38, 0.06, 0.43, 0.8),
  makeSeat('sofa-nw-2', '라운지 소파', -3.2, -1.8, Math.PI * 0.25, 0.38, 0.06, 0.43, 0.8),

  // South Bistro Terrace Armchairs (side = -1 & 1)
  ...([-1, 1] as const).map((side) => {
    const groupRot = side * -Math.PI * 0.16;
    const [chairX, chairZ] = transformLocalSeat(side * 2.55, 5.45, groupRot, side * 0.92, 0.12);
    const chairRot = groupRot + side * -Math.PI * 0.52;
    return makeSeat(
      side < 0 ? 'terrace-left' : 'terrace-right',
      side < 0 ? '테라스 좌석' : '테라스 좌석',
      chairX,
      chairZ,
      chairRot,
      0,
      0.04,
      0.44,
      0.72
    );
  })
];

export function findNearestSeatInGroup(
  prefix: string,
  clickX: number,
  clickZ: number
): PlazaSeat | null {
  const candidates = PLAZA_SEATS.filter((s) => s.id.startsWith(prefix));
  if (candidates.length === 0) return null;
  let best = candidates[0]!;
  let bestDist = Math.hypot(clickX - best.x, clickZ - best.z);
  for (const seat of candidates.slice(1)) {
    const d = Math.hypot(clickX - seat.x, clickZ - seat.z);
    if (d < bestDist) {
      best = seat;
      bestDist = d;
    }
  }
  return best;
}
