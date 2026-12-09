# MellowTown 프로젝트 구조 한눈에 보기

이 문서는 MellowTown 코드가 **어디에 무엇이 있고, 서로 어떻게 연결되는지**를 처음 보는 사람도 따라올 수 있게 정리한 안내서입니다.
기획 의도는 [00_MASTER_DESIGN.md](./00_MASTER_DESIGN.md), 작업 목록은 [ISSUES.md](./ISSUES.md), 변경 이력은 [DEV_LOG.md](./DEV_LOG.md)를 보세요.

> 기준 시점: 2026-12-09 작업 트리 (커밋 전 변경분인 로그인/온보딩, 광장 착석 포함)

---

## 1. 한 문장 요약

**브라우저에서 도는 3D 화면(web)** 과 **그 뒤에서 친구들의 위치·채팅을 중계하고 기록을 저장하는 서버(server)**, 이렇게 두 개의 앱으로 이루어진 프로젝트입니다.

```text
┌──────────────── 브라우저 (apps/web) ────────────────┐
│  React 화면(HUD·모달)  +  3D 월드(React Three Fiber) │
└───────┬───────────────────────────────┬─────────────┘
        │ ① HTTP  /api/...              │ ② WebSocket (Colyseus)
        │   "저장해줘 / 불러와줘"        │   "나 여기로 움직였어 / 채팅"
┌───────▼───────────────────────────────▼─────────────┐
│              서버 (apps/server, 포트 3001)           │
│   Express 라우터(routes)        TownRoom(rooms)      │
└───────┬───────────────────────────────┬─────────────┘
        │ Prisma                        │ (선택)
   ┌────▼──────┐                   ┌────▼────┐
   │PostgreSQL │                   │  Redis  │
   │ 영구 기록 │                   │서버 여러 대일 때만│
   └───────────┘                   └─────────┘
```

서버와 주고받는 길은 두 가지뿐입니다.

| 통로 | 용도 | 특징 |
| :--- | :--- | :--- |
| ① HTTP API | 로그인, 공부 기록, 영화 취향, 점수, 애창곡 | 요청할 때만 오가고, **DB에 남습니다** |
| ② WebSocket | 아바타 위치, 채팅, 이모지, 음성 연결 신호, 노래방 대기열 | 계속 연결된 채 실시간으로 오가고, **방이 닫히면 사라집니다** |

---

## 2. 폴더 지도

```text
metaverse/
├─ apps/
│  ├─ web/            ← 화면 (React + Three.js)
│  └─ server/         ← 서버 (Express + Colyseus + Prisma)
├─ scripts/           ← 실행·배포·E2E 보조 스크립트
├─ deploy/cafe24/     ← Cafe24 호스팅에 올리는 "안내판" 페이지
├─ docs/              ← 설계서, 이슈, 개발 일지
├─ .agents/skills/    ← AI 에이전트용 작업 절차서
├─ .github/workflows/ ← CI (push/PR 때 npm run verify 자동 실행)
├─ docker-compose.yml       ← 개발용 PostgreSQL + Redis
├─ docker-compose.prod.yml  ← 운영용 (DB + Redis + server + web 전부)
├─ AGENTS.md          ← AI 에이전트 공통 규칙
└─ package.json       ← 루트 명령어 모음 (npm workspaces)
```

루트 `package.json`이 `apps/web`과 `apps/server`를 **npm workspaces**로 묶고 있어서, 루트에서 `npm install` 한 번이면 둘 다 설치되고 `npm run dev` 한 번이면 둘 다 켜집니다.

---

## 3. 화면 쪽: `apps/web`

`src/` 아래가 역할별로 5개 폴더로 나뉘어 있습니다. **"그리는 코드"와 "계산하는 코드"를 분리**해 둔 것이 핵심입니다.

```text
apps/web/src/
├─ main.tsx / App.tsx   ← 시작점. 전체 상태를 쥐고 조립하는 곳
├─ components/
│  ├─ three/            ← 3D로 그려지는 것들
│  └─ hud/              ← 3D 위에 뜨는 2D UI (모달, 조이스틱)
├─ world/               ← 월드 규칙 (좌표, 충돌, 좌석) — 순수 계산
├─ games/               ← 미니게임 로직 — 순수 계산
└─ lib/                 ← 서버와 통신하는 코드
```

### 3.1 `App.tsx` — 지휘자

- 로그인 상태, 내 프로필, 지금 어느 공간에 있는지(`activeInterior`), 어떤 모달이 열렸는지 같은 **전체 상태를 여기서 관리**합니다.
- 3D 화면(`MetaverseCanvas`)과 각종 모달을 불러와 배치합니다.
- 모달과 실내 공간은 `lazy()`로 **필요할 때만 내려받아** 첫 접속을 빠르게 합니다.

### 3.2 `components/three/` — 3D 월드

| 파일 | 그리는 것 |
| :--- | :--- |
| `MetaverseCanvas.tsx` | 3D 캔버스 본체. 조명·카메라·내 아바타·다른 플레이어를 한 장면으로 조립 |
| `FloatingSpaceIsland.tsx` | 바깥 광장(우주 정거장 데크, 중앙 홀로그램, 벤치, 멀리 지나가는 우주선) |
| `CozyBuildings.tsx` | 광장에 놓인 5개 건물과 입장 발판 |
| `StudyCafeInterior.tsx` | 스터디카페 실내 |
| `SpaceThemedInteriors.tsx` | 영화관·오락실·카페·노래방 실내 |
| `PastelAvatar.tsx` | 아바타(머리·의상·액세서리, 걷기/앉기 동작) |
| `StylizedCharacters.tsx` | 도형으로 만든 캐릭터(여자 3종·남자 3종·동물 6종)의 몸과 동작 |
| `AvatarWearables.tsx` | 머리 소품·등 장식·컨셉 의상(셰프·화가·밀리터리 등). 머리와 몸통 크기에 맞춰 배치 |
| `DistinctCafePatron.tsx` | 실내에 있는 NPC 손님 |
| `IndoorPlayerRig.tsx` | 실내에서의 이동·카메라 |
| `ClampedOrbitControls.tsx` | 카메라가 바닥 밑이나 너무 멀리 가지 않게 제한 |
| `usePbrMaterialProps.ts` | 재질(질감) 공통 설정 |

가구 3D 모델 파일은 `apps/web/public/assets/models/`에 있습니다.

### 3.3 `components/hud/` — 2D UI

| 파일 | 역할 |
| :--- | :--- |
| `AuthOnboardingModal.tsx` | 회원가입·로그인·아이디 찾기·비밀번호 재설정 |
| `AvatarCustomizerModal.tsx`, `AvatarStagePreview.tsx` | 아바타 꾸미기와 미리보기 |
| `SpaceModal.tsx` | 건물에 들어갔을 때 뜨는 공통 틀 (안에 아래 모달 중 하나가 들어감) |
| `StudyCafeModal.tsx` | 공부 타이머, 기록, 통계 |
| `CinemaModal.tsx` | 영화 검색, 찜/본 영화, 추천 |
| `ArcadeModal.tsx` | 미니게임 화면, 랭킹 |
| `CafeSocialModal.tsx` | 채팅, 음료, 음성 대화 |
| `KaraokeModal.tsx` | 노래 예약 대기열, 애창곡 |
| `PlazaActivitiesModal.tsx` | 광장 놀이 (주사위, O/X 투표, 함께 그리기, 영상 공유) |
| `VirtualJoystick.tsx` | 모바일용 터치 조이스틱 |

### 3.4 `world/` — 월드 규칙 (화면 없이 계산만)

| 파일 | 내용 |
| :--- | :--- |
| `zones.ts` | **5개 공간의 정의**(이름, 위치, 색, 입장 반경)와 충돌 처리. 건물을 옮기거나 추가하려면 여기부터 |
| `plazaSeats.ts` | 광장 벤치·의자의 앉는 자리 좌표 |
| `avatarCatalog.ts` | 고를 수 있는 색상·의상·스타일 묶음 목록 |
| `avatarBody.ts` | 캐릭터별 키·몸통 폭 표와 이름표 높이 계산 |
| `movementMath.ts` | 조이스틱 입력 → 이동 방향, 거리에 따른 음성 볼륨 등 |
| `studySchedule.ts` | 스터디카페 NPC가 시간대별로 무엇을 하는지 |

### 3.5 `games/` — 미니게임 로직

`pastelShooter.ts`(슈팅), `sweetMerge.ts`(합치기), `stressGames.ts`(스트레스 해소 게임), `arcadeAudio.ts`(효과음), `studyAmbience.ts`(공부용 배경음).
게임 **규칙**만 들어 있고, 실제 화면은 `ArcadeModal.tsx`가 그립니다.

### 3.6 `lib/` — 서버와 대화하는 창구

| 파일 | 역할 |
| :--- | :--- |
| `api.ts` | HTTP 통신. 서버 주소 결정, 기기 ID·로그인 토큰·프로필을 브라우저 `localStorage`에 보관 |
| `useTownMultiplayer.ts` | WebSocket 통신. 방 접속, 다른 플레이어 목록, 채팅, 음성(WebRTC), 노래방 대기열을 한 훅으로 제공 |

> `world/`와 `games/`는 React나 Three.js에 의존하지 않는 순수 함수라서, 바로 옆 `*.test.ts`로 쉽게 테스트됩니다.

---

## 4. 서버 쪽: `apps/server`

```text
apps/server/
├─ prisma/schema.prisma  ← DB 테이블 정의
└─ src/
   ├─ index.ts           ← 시작점. HTTP 서버 + Colyseus 서버를 같은 포트에 띄움
   ├─ app.ts             ← Express 앱 조립 (CORS, 라우터 등록, 빌드된 web 서빙)
   ├─ env.ts / db.ts     ← .env 읽기 / Prisma 연결
   ├─ routes/            ← HTTP API (주소별 처리)
   ├─ services/          ← 라우터가 쓰는 순수 로직
   └─ rooms/             ← 실시간 방
```

### 4.1 `routes/` — HTTP API

| 파일 | 주소 | 하는 일 |
| :--- | :--- | :--- |
| `auth.ts` | `/api/auth/*` | 가입, 로그인, 기기 토큰 자동 재접속, 로그아웃, 아이디 찾기, 힌트로 비밀번호 재설정 |
| `profile.ts` | `/api/profile` | 닉네임·아바타 외형 저장/조회 |
| `study.ts` | `/api/study`, `/api/study/stats` | 공부 기록 저장, 목록, 통계 |
| `movies.ts` | `/api/movies/*` | 영화 검색(TMDB), 찜/평점, 맞춤 추천 |
| `arcade.ts` | `/api/arcade/*` | 점수 등록, 랭킹 |
| `karaoke.ts` | `/api/karaoke/*` | 부른 곡 기록, 애창곡 |

공부·영화 서랍·노래방·점수 등록·프로필 저장은 **로그인 토큰(`Authorization: Bearer`)이 있어야** 하고, 서버는 요청에 적힌 `userId`가 아니라 토큰의 주인을 사용자로 봅니다. 로그인 관련 주소, 프로필 조회, 영화 검색, 랭킹은 공개입니다.

그 밖에 `/health`(서버·DB 상태 확인)와 `/ping.css`(Cafe24 안내판이 서버 생존을 확인하는 용도)가 `app.ts`에 있습니다.

### 4.2 `services/` — 계산 담당

`authService.ts`(아이디·비밀번호 검증, 해시, 토큰 발급), `sessionAuth.ts`(로그인 토큰 확인 가드), `attemptLimiter.ts`(로그인·재설정 시도 횟수 제한), `studyStats.ts`(통계 집계), `movieRecommender.ts`(추천 점수 계산과 기본 영화 목록), `karaokeUtils.ts`, `colyseusOptions.ts`(Redis 사용 여부 결정).

라우터는 "요청 받기 → service로 계산 → DB 저장 → 응답"만 하고, 복잡한 계산은 service에 둡니다. 라우터는 DB 접근부(Repository)를 바꿔 끼울 수 있게 되어 있어 **테스트는 실제 DB 없이** 돕니다.

### 4.3 `rooms/TownRoom.ts` — 실시간 방

접속한 사람들이 공유하는 상태(`TownState`)를 서버가 들고 있다가, 바뀔 때마다 모두에게 자동으로 보내 줍니다.

- **공유 상태**: 플레이어별 닉네임·외형·위치·자세(서기/앉기)·들고 있는 음료·상태 배지, 노래방 대기열, O/X 문제, 함께 보는 영상
- **받는 메시지**: `move`, `profile`, `pose`, `status`, `drink`, `chat`, `emoji`, `voice_status`, `rtc_offer`/`rtc_answer`/`rtc_ice`(음성 연결 중계), `karaoke_add`/`karaoke_next`, `roll_dice`, `ox_start`/`ox_vote`, `doodle_stroke`(함께 그리기), `shared_screen`(영상 공유) 등
- 방은 `roomCode`로 나뉘어서, **같은 초대 코드를 가진 친구끼리만** 한 방에 모입니다.

### 4.4 DB 테이블 (`prisma/schema.prisma`)

```text
UserProfile (사용자: 로그인 정보 + 닉네임 + 아바타 외형)
 ├─ DeviceSession    기기별 로그인 토큰 (자동 재접속용)
 ├─ StudySession     공부 기록 (과목, 메모, 시간, 집중도)
 ├─ MoviePreference  영화 찜/봄, 평점, 한줄평
 ├─ ArcadeScore      게임 점수
 └─ KaraokeSongLog   부른 곡, 키, 횟수
```

모든 기록이 `UserProfile` 하나에 매달려 있고, 사용자가 지워지면 함께 지워집니다. 비밀번호·힌트 답·토큰은 원문이 아닌 해시로 저장됩니다.

---

## 5. 예시로 따라가 보는 흐름

**① 접속해서 광장에 서기까지**

1. `App.tsx`가 `localStorage`에 저장된 기기 토큰으로 `/api/auth/session`을 호출 → 성공하면 바로 입장, 실패하면 `AuthOnboardingModal` 표시
2. `useTownMultiplayer`가 WebSocket으로 `town` 방에 접속
3. 서버 `TownRoom`이 나를 `players`에 추가 → 다른 사람 화면에 내 아바타 등장

**② 걸어 다닐 때**

1. 키보드/조이스틱 입력 → `movementMath.ts`가 방향 계산 → `zones.ts`의 `resolveWorldMovement`가 건물·가구에 부딪히지 않게 보정
2. 내 화면은 즉시 움직이고, 좌표를 `move` 메시지로 서버에 전송
3. 서버가 좌표를 한 번 더 범위 제한한 뒤 모두에게 전달

**③ 스터디카페에서 공부 기록 저장**

1. 건물 입구에 다가가면 `findNearestZone`이 감지 → 입장 버튼 표시 → 실내로 전환
2. `StudyCafeModal`에서 타이머 종료 → `api.ts`가 `POST /api/study` (로그인 토큰을 함께 전송)
3. `routes/study.ts`가 검증 후 `StudySession` 테이블에 저장 → 통계는 `GET /api/study/stats`로 다시 조회

---

## 6. 실행과 배포

### 자주 쓰는 명령어 (루트에서 실행)

| 명령어 | 하는 일 |
| :--- | :--- |
| `npm run infra:up` | Docker로 개발용 PostgreSQL(5433)·Redis(6380) 켜기 |
| `npm run dev` | 서버(3001)와 화면(5173)을 개발 모드로 동시에 실행 |
| `npm run verify` | 타입 검사 + 린트 + 테스트 + 빌드. **작업 완료 전 필수 통과** |
| `npm run build` 후 `npm run start` | 서버 하나가 API와 빌드된 화면을 3001 포트 하나로 함께 제공 |
| `npm run start:public` | 위 서버를 켜고 Cloudflare 터널로 외부 공개까지 한 번에 |
| `npm run test:e2e` | 실제 브라우저(Chrome/Edge)로 화면 동작 확인 |

환경 변수는 루트 `.env`에 두며, 항목 설명은 `.env.example`에 있습니다. Redis와 TMDB 키는 없어도 동작합니다(영화는 기본 목록으로 대체).

### 실행 방식 3가지

| 방식 | 구성 | 쓰는 때 |
| :--- | :--- | :--- |
| 개발 | Vite(5173) + 서버(3001) 따로 | 코드 수정 중 |
| 단일 포트 | 서버(3001)가 `apps/web/dist`까지 서빙 | PC 한 대로 운영 |
| Docker 운영 | `docker-compose.prod.yml` (DB·Redis·server·web 컨테이너) | 서버 장비에 올릴 때 |

### PC 한 대로 외부 공개하는 구조 (`scripts/`, `deploy/cafe24/`)

무료 Cloudflare 터널은 켤 때마다 주소가 바뀝니다. 그래서 **주소가 고정된 Cafe24 호스팅에 "안내판" 페이지**를 두고, 거기서 현재 주소로 넘겨줍니다.

```text
친구 → Cafe24 고정 주소 (deploy/cafe24/index.html)
         └ url.txt를 읽어 현재 터널 주소 확인 → ping.css로 생존 확인 → 이동
       → https://xxxx.trycloudflare.com → 내 PC의 서버(3001)
```

| 파일 | 역할 |
| :--- | :--- |
| `scripts/start-public.mjs` | 서버 실행 → 터널 실행 → 새 주소를 `url.txt`에 기록 |
| `scripts/cafe24-relay.mjs` | 바뀐 `url.txt`를 Cafe24에 자동 업로드(SCP) |
| `scripts/install-autostart.ps1` | PC 재부팅 시 자동 시작되도록 Windows 작업 스케줄러에 등록 |
| `scripts/e2e-verify.mjs` | E2E 검증 스크립트 |

---

## 7. "이걸 고치려면 어디를 보나요?"

| 하고 싶은 일 | 볼 곳 |
| :--- | :--- |
| 건물 위치·이름·색 변경 | `apps/web/src/world/zones.ts` |
| 건물 외관 변경 | `components/three/CozyBuildings.tsx` |
| 실내 인테리어 변경 | `StudyCafeInterior.tsx`, `SpaceThemedInteriors.tsx` |
| 아바타 의상·색상 추가 | `world/avatarCatalog.ts` → `PastelAvatar.tsx` |
| 광장에 앉을 자리 추가 | `world/plazaSeats.ts` (+ 충돌은 `zones.ts`의 `PLAZA_OBSTACLES`) |
| 공간별 기능 UI 수정 | `components/hud/`의 해당 모달 |
| 새 API 추가 | `server/src/routes/`에 라우터 작성 → `app.ts`에 등록 → `web/src/lib/api.ts`에서 호출 |
| DB에 저장 항목 추가 | `prisma/schema.prisma` 수정 → `npm run prisma:push --workspace=apps/server` |
| 실시간으로 공유할 정보 추가 | `server/src/rooms/TownRoom.ts`(상태·메시지) + `web/src/lib/useTownMultiplayer.ts` |
| 게임 규칙 수정 | `apps/web/src/games/` |
| 로그인 규칙(아이디·비밀번호 조건) | `server/src/services/authService.ts` |

---

## 8. 사용 기술 요약

| 영역 | 기술 |
| :--- | :--- |
| 화면 | React 18, TypeScript, Vite, Tailwind CSS 4, Framer Motion |
| 3D | Three.js, React Three Fiber, drei, postprocessing |
| 실시간 | Colyseus 0.15 (WebSocket), WebRTC(음성) |
| 서버 | Node.js 22, Express 4 |
| 데이터 | PostgreSQL 16 + Prisma 6, Redis 7(선택) |
| 품질 | Vitest, ESLint, Playwright(E2E), GitHub Actions |
