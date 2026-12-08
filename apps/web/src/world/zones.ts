export type SpaceId = 'study' | 'cinema' | 'arcade' | 'cafe' | 'karaoke';

export interface ZoneConfig {
  id: SpaceId;
  name: string;
  subtitle: string;
  emoji: string;
  accentColor: string;
  pastelBg: string;
  position: [number, number, number];
  interactionPoint: [number, number];
  interactRadius: number;
  statusBadge: string;
  plannedFeatures: string[];
  issueRef: string;
}

export const WORLD_LIMIT = 22;

export const ZONES: ZoneConfig[] = [
  {
    id: 'study',
    name: '민트 스터디카페',
    subtitle: '공부 시간과 학습 내용을 기록하는 집중 공간',
    emoji: '📚',
    accentColor: '#66C7A3',
    pastelBg: '#E7F9F1',
    position: [-10, 0, -9],
    interactionPoint: [-8.2, -5.8],
    interactRadius: 3.4,
    statusBadge: '📚 열공 중',
    plannedFeatures: [
      '스톱워치 & 뽀모도로(25분/5분) 집중 타이머',
      '과목 태그·학습 메모 PostgreSQL 영구 기록',
      '일간·주간 공부 시간 & 과목별 통계 차트'
    ],
    issueRef: 'Issue #2'
  },
  {
    id: 'cinema',
    name: '피치 블라썸 영화관',
    subtitle: '관심 영화 검색 & 내 취향 맞춤 추천 공간',
    emoji: '🎬',
    accentColor: '#FF8FAB',
    pastelBg: '#FFEAF1',
    position: [10, 0, -9],
    interactionPoint: [8.2, -5.8],
    interactRadius: 3.4,
    statusBadge: '🍿 영화 탐색 중',
    plannedFeatures: [
      'TMDB API 영화 검색 · 포스터 · 예고편 보기',
      '보고 싶어요 / 봤어요 / 별점 · 한줄평 서랍',
      '선호 장르 & 평점 가중치 기반 맞춤 영화 추천'
    ],
    issueRef: 'Issue #5'
  },
  {
    id: 'arcade',
    name: '베리 파스텔 오락실',
    subtitle: '스트레스를 한 방에 날리는 슈팅 게임 공간',
    emoji: '🎮',
    accentColor: '#F59E7A',
    pastelBg: '#FFF0E6',
    position: [-12, 0, 5],
    interactionPoint: [-8.8, 5],
    interactRadius: 3.4,
    statusBadge: '🎮 슈팅 중',
    plannedFeatures: [
      '60fps 파스텔 아케이드 슈팅 게임 & 파워업',
      '타격감 있는 콤보·피버·Web Audio 효과음',
      '최고 점수 하이스코어 DB 랭킹 보드'
    ],
    issueRef: 'Issue #3'
  },
  {
    id: 'cafe',
    name: '스트로베리 마카롱 카페',
    subtitle: '친구들과 떠들며 노는 달콤한 소셜 라운지',
    emoji: '☕',
    accentColor: '#F48FB1',
    pastelBg: '#FFF0F5',
    position: [0, 0, -13],
    interactionPoint: [0, -9.2],
    interactRadius: 3.6,
    statusBadge: '☕ 수다 중',
    plannedFeatures: [
      '초대 링크 공유 & Colyseus 실시간 아바타 동기화',
      '머리 위 말풍선 텍스트 채팅 & 감정 이모지',
      'WebRTC 테이블 음성 채팅 & 음료 들기 모션'
    ],
    issueRef: 'Issue #4'
  },
  {
    id: 'karaoke',
    name: '스타라이트 노래방',
    subtitle: '친구와 함께 부르고 애창곡을 기록하는 무대',
    emoji: '🎤',
    accentColor: '#A98DF0',
    pastelBg: '#F2ECFF',
    position: [12, 0, 5],
    interactionPoint: [8.8, 5],
    interactRadius: 3.4,
    statusBadge: '🎤 열창 중',
    plannedFeatures: [
      '친구와 실시간 공유하는 예약 곡 큐(Queue)',
      '유튜브 MR/가라오케 영상 싱크 재생 + 음성',
      '부른 횟수·선호 키·메모 기반 내 애창곡 TOP'
    ],
    issueRef: 'Issue #6'
  }
];

export function clampWorldPosition(x: number, z: number, limit = WORLD_LIMIT): [number, number] {
  return [
    Math.max(-limit, Math.min(limit, x)),
    Math.max(-limit, Math.min(limit, z))
  ];
}

export function findNearestZone(x: number, z: number): ZoneConfig | null {
  let nearest: ZoneConfig | null = null;
  let bestDist = Infinity;

  for (const zone of ZONES) {
    const dx = x - zone.interactionPoint[0];
    const dz = z - zone.interactionPoint[1];
    const dist = Math.hypot(dx, dz);
    if (dist <= zone.interactRadius && dist < bestDist) {
      bestDist = dist;
      nearest = zone;
    }
  }

  return nearest;
}
