# MellowTown 이슈 백로그 (AI 자율 개발용 작업 단위)

> **사용법**: 각 이슈는 영상 1(`c7Nt3q24PVY`)의 방식에 따라 **독립된 작업 단위 + 명확한 완료 조건(Finish Condition)**으로 정의되어 있습니다.  
> AI에게 작업을 맡길 때는 `issue-autopilot` 스킬과 함께 `"Issue #N 구현해줘"` 형태로 지시하세요.

---

## Issue #0 — 프로젝트 기반, Docker 인프라 & Verify 게이트 구축
- **상태**: `[IN PROGRESS]` (이번 초기 셋업에서 구축)
- **목표**: 모노레포(`apps/web`, `apps/server`), Desktop Docker(`PostgreSQL`, `Redis`), Prisma 스키마, 그리고 통합 검증 명령(`npm run verify`)을 완성한다.
- **완료 조건 (Finish Condition)**:
  1. `docker-compose.yml`에 PostgreSQL 16 및 Redis 7 서비스가 정의되어 있다.
  2. `apps/web`(React + R3F + Tailwind)과 `apps/server`(Express + Colyseus + Prisma)가 TypeScript로 구성된다.
  3. `npm run verify` 실행 시 루트 및 워크스페이스의 `typecheck`, `lint`, `test`, `build`가 모두 오류 없이 통과한다.

---

## Issue #1 — 파스텔 코지 3D 중앙 광장 & 5개 공간 외관/이동 프로토타입
- **상태**: `[IN PROGRESS]` (기초 프로토타입 구축 후 고도화)
- **목표**: React Three Fiber로 귀여운 파스텔 톤 3D 광장과 5개 건물(스터디카페, 영화관, 오락실, 카페, 노래방), 아바타 이동, 구역별 상호작용 진입 UI를 구현한다.
- **완료 조건 (Finish Condition)**:
  1. 브라우저 접속 시 파스텔 하늘/벚꽃 광장과 5개의 구분 가능한 귀여운 3D 건물이 렌더링된다.
  2. `WASD`/방향키(및 바닥 클릭)로 아바타가 부드럽게 이동하며 충돌/경계를 벗어나지 않는다.
  3. 각 건물 앞 상호작용 존에 들어가면 안내 배지가 뜨고, `E`키 또는 클릭으로 해당 공간 모달이 열린다.
  4. 아바타 외형(닉네임, 파스텔 컬러, 머리 장식)을 커스터마이징할 수 있다.
  5. `npm run verify` 통과 및 핵심 순수 로직(존 감지/경계 처리) 단위 테스트 통과.

---

## Issue #2 — 스터디카페: 공부 타이머, 내용 기록 & 학습 통계 대시보드
- **상태**: `[TODO]`
- **목표**: 스터디카페 공간에서 공부 시간을 측정하고 과목·메모를 PostgreSQL에 저장하며 통계 차트로 확인한다.
- **완료 조건 (Finish Condition)**:
  1. `StudySession` API (`POST /api/study`, `GET /api/study`, `GET /api/study/stats`)가 구현되고 테스트로 검증된다.
  2. 스터디카페 모달에서 스톱워치/뽀모도로 타이머, 과목 태그, 공부 내용, 집중도 입력 및 저장이 동작한다.
  3. 오늘 공부 시간, 주간 공부 그래프, 과목별 비중이 파스텔 차트/카드로 표시된다.
  4. 공부 중일 때 3D 아바타 머리 위 상태 배지가 `📚 열공 중`으로 갱신된다.
  5. `npm run verify` 통과.

---

## Issue #3 — 오락실: 스트레스 해소용 아케이드 슈팅 게임 & 하이스코어 랭킹
- **상태**: `[TODO]`
- **목표**: 오락실 오락기에서 바로 즐길 수 있는 60fps 파스텔 슈팅 게임과 최고 점수 저장/랭킹 기능을 구현한다.
- **완료 조건 (Finish Condition)**:
  1. 오락실 모달 내 Canvas 슈팅 게임이 동작한다(이동, 자동/스페이스 발사, 적 웨이브, 파워업, 콤보, 게임 오버/재시작).
  2. Web Audio API로 경쾌한 타격/피버 효과음(음소거 토글 포함)이 재생된다.
  3. 게임 종료 시 `POST /api/arcade/scores`로 점수가 저장되고 `GET /api/arcade/leaderboard`로 Top 랭킹을 조회한다.
  4. 게임 루프 점수/콤보 계산 단위 테스트 및 API 테스트 포함 `npm run verify` 통과.

---

## Issue #4 — 카페: Colyseus 실시간 멀티플레이어, 채팅, 이모지 & WebRTC 음성
- **상태**: `[TODO]`
- **목표**: 친구에게 링크를 공유하면 같은 3D 월드에서 아바타를 실시간으로 보고, 카페에서 채팅·이모지·음성 대화를 즐길 수 있게 한다.
- **완료 조건 (Finish Condition)**:
  1. `TownRoom`(Colyseus)이 접속한 모든 플레이어의 위치·회전·닉네임·외형·상태 배지를 실시간 동기화한다.
  2. 텍스트 채팅 및 아바타 머리 위 말풍선, 감정 표현 이모지(`❤️`, `✨`, `👏`, `💃`)가 모든 클라이언트에 반영된다.
  3. 카페 테이블/방 단위 WebRTC 음성 채팅 시그널링이 Colyseus 메시지를 통해 동작하고 마이크 ON/OFF 토글을 제공한다.
  4. 방 상태 동기화/채팅 테스트 포함 `npm run verify` 통과.

---

## Issue #5 — 영화관: TMDB 영화 검색, 내 서랍 기록 & 취향 맞춤 추천
- **상태**: `[TODO]`
- **목표**: 관심 영화를 검색해 상세 정보/예고편을 보고, 찜·시청·별점을 기록하면 취향 기반 추천을 제공한다.
- **완료 조건 (Finish Condition)**:
  1. 백엔드 영화 프록시/추천 API(`GET /api/movies/search`, `POST /api/movies/preferences`, `GET /api/movies/recommendations`)가 동작한다. (TMDB API 키가 없을 때는 내장 한국어 샘플 데이터셋으로 폴백)
  2. 사용자가 `보고 싶어요 / 봤어요 / 별점 / 한줄평`을 저장할 수 있다.
  3. 저장된 선호 장르·고평점 영화 기반으로 개인화 추천 리스트와 추천 이유(예: `"로맨스·애니메이션 취향 기반"`)를 보여준다.
  4. 추천 점수 계산 로직 단위 테스트 포함 `npm run verify` 통과.

---

## Issue #6 — 노래방: 공유 예약 큐, 유튜브 MR 싱크 & 애창곡 기록
- **상태**: `[TODO]`
- **목표**: 친구와 노래방 예약 목록을 실시간 공유하고 함께 부른 노래를 기록해 내 애창곡 TOP을 관리한다.
- **완료 조건 (Finish Condition)**:
  1. `KaraokeRoom`(또는 `TownRoom` 내 노래방 상태)에서 예약 곡 추가·삭제·다음 곡 전환이 실시간 동기화된다.
  2. 유튜브 MR/가라오케 영상 임베드 플레이어가 현재 재생 곡을 표시한다.
  3. `POST /api/karaoke/logs`, `GET /api/karaoke/favorites`로 곡명·가수·부른 횟수·선호 키·메모가 누적 저장되고 '내 애창곡 TOP'이 정렬 표시된다.
  4. 애창곡 집계/큐 로직 테스트 포함 `npm run verify` 통과.

---

## Issue #7 — Redis 분산 처리 연동 & 프로덕션 Docker 패키징
- **상태**: `[TODO]`
- **목표**: 영상 2(`63KXcMZrwso`)의 원리처럼 다중 서버 확장을 위해 Colyseus `RedisDriver`·`RedisPresence` 옵션을 연결하고, 전체 서비스 배포용 Docker 구성을 마무리한다.
- **완료 조건 (Finish Condition)**:
  1. 환경변수(`REDIS_URL`) 설정 시 Colyseus가 `RedisDriver` 및 `RedisPresence`로 부팅된다.
  2. 헬스 체크 엔드포인트(`/health`)가 DB·Redis 연결 상태를 반환한다.
  3. `npm run verify` 및 통합 검증 통과.
