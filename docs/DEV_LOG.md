# MellowTown 개발 일지 (`DEV_LOG.md`)

> 이 문서는 **AI에게 전적으로 맡겨 개발하는 전 과정을 개발자가 직접 복기하고 학습할 수 있도록** 남기는 실시간 작업 기록입니다.

---

## [2026-12-08 14:46] Issue #0 & Issue #1 기반 구축 — 설계서 · 자율 스킬 · Docker · 파스텔 3D 광장

### 1. 목표
- `D:\dev\metaverse` 경로에 신규 메타버스 프로젝트 **MellowTown** 초기 구축
- 영상 1(`c7Nt3q24PVY`)의 **AI 자율 개발 워크플로우**와 영상 2(`63KXcMZrwso`)의 **웹 3D 메타버스 아키텍처**를 프로젝트 구조 안에 내재화
- React Three Fiber 기반의 **파스텔 코지 컨셉** 3D 광장 및 5개 공간(스터디카페, 영화관, 오락실, 카페, 노래방) 프로토타입 생성

### 2. 사용한 스킬 / 프롬프트 전략
1. **설계 먼저 (`Day Shift`)**: 코드를 쓰기 전에 `docs/00_MASTER_DESIGN.md`와 `docs/ISSUES.md`를 먼저 작성해 모든 공간의 데이터 스키마·아트 디렉션·완료 조건(Finish Condition)을 고정했습니다.
2. **에이전트 헌법 + 스킬 분리 (`AGENTS.md` + `.agents/skills/`)**:
   - Antigravity가 작업 디렉터리를 인식할 때 자동으로 읽는 `AGENTS.md`에 디자인 톤(파스텔 컬러 팔레트, 둥근 3D 형태)과 안전 경계(`npm run verify` 필수, 파괴적 명령 금지)를 정의했습니다.
   - 반복 절차는 `.agents/skills/verify-gate`, `issue-autopilot`, `dev-journal`로 분리해 필요할 때만 컨텍스트에 로드(Progressive Disclosure)되도록 설계했습니다.
3. **신뢰 기반 (`Earn the trust before the loop`)**:
   - 구현 초기부터 `npm run verify` (`typecheck` + `lint` + `test` + `build`)와 `.github/workflows/verify.yml`을 세팅했습니다.
   - 3D 좌표 경계 및 존 판정(`zones.ts`), 서버 입력 정제(`townUtils.ts`)처럼 핵심 순수 로직을 먼저 분리해 Vitest 단위 테스트(`zones.test.ts`, `townUtils.test.ts`)를 작성했습니다.

### 3. 핵심 기술 결정 (Why)
- **React 18 + React Three Fiber v8 + Drei v9**: React 컴포넌트 단위로 5개 공간을 분리하기 좋고, 추후 AI에게 `"Issue #2 구현해줘"`처럼 공간별로 쪼개 맡길 때 파일 충돌을 최소화할 수 있습니다.
- **Desktop Docker (PostgreSQL 16 + Redis 7)**:
  - 팔복메타(영상 2)가 실시간 광장에 집중했다면, MellowTown은 **공부 기록·영화 취향·오락실 랭킹·노래방 애창곡**을 영구 저장해야 하므로 PostgreSQL + Prisma를 추가했습니다.
  - Redis 7은 추후 Colyseus 다중 서버 분산 처리(`Issue #7`)를 위해 함께 구성했습니다.
- **오버레이 HUD 방식**: 3D 캔버스 안에 복잡한 텍스트 입력창을 직접 구현하지 않고, 3D 광장 위에 반투명 파스텔 Glass UI 모달(`SpaceModal`, `AvatarCustomizerModal`)을 띄우는 하이브리드 구조를 택해 사용성과 개발 속도를 모두 확보했습니다.

### 4. 생성된 주요 파일
- **기획 & AI 워크플로우**: `AGENTS.md`, `.agents/skills/{verify-gate,issue-autopilot,dev-journal}/SKILL.md`, `docs/00_MASTER_DESIGN.md`, `docs/ISSUES.md`, `docs/AI_DEV_GUIDE.md`, `docs/decision-log.tsv`
- **인프라 & CI**: `package.json`, `docker-compose.yml`, `.env.example`, `.gitignore`, `.github/workflows/verify.yml`
- **서버 (`apps/server`)**: `prisma/schema.prisma`, `src/index.ts`, `src/rooms/TownRoom.ts`, `src/rooms/townUtils.ts`, `src/rooms/townUtils.test.ts`
- **웹 3D (`apps/web`)**: `src/world/zones.ts`, `src/world/zones.test.ts`, `src/components/three/{BlossomPlaza,CozyBuildings,PastelAvatar,MetaverseCanvas}.tsx`, `src/components/hud/{SpaceModal,AvatarCustomizerModal}.tsx`, `src/App.tsx`

### 5. 검증 결과 (현재 상태)
- **파일 생성 완료**, 단 `d:\Dev\AICC` 워크스페이스 세션의 터미널 샌드박스 정책(외부 경로 쓰기 제한 및 네트워크 차단)으로 인해 `npm install` 및 `npm run verify`는 이 세션에서 완료되지 못했습니다.
- **다음 액션**: Antigravity에서 `D:\dev\metaverse` 폴더를 새 워크스페이스로 연 뒤 `npm install` → `npm run verify`를 실행해 베이스라인 통과를 확인하고 `Issue #2`로 넘어갑니다.

### 6. 개발자 복기 포인트
- **"왜 계속 권한을 물어봤는가?"**: 현재 IDE 창이 `d:\Dev\AICC`에 열려 있어서, 그 바깥 폴더(`D:\dev\metaverse`)에 파일을 쓸 때마다 보안 확인이 떴습니다. **새 프로젝트 폴더(`D:\dev\metaverse`)를 직접 워크스페이스로 열면** 권한 확인 없이 AI가 훨씬 매끄럽게 파일을 수정하고 테스트까지 바로 실행할 수 있습니다.
- 다음 단계에서는 `docs/AI_DEV_GUIDE.md`에 있는 5줄 프롬프트를 그대로 복사해 `Issue #2 (스터디카페)`부터 AI에게 맡겨보시면 됩니다!


---

## [2026-12-08 15:03] Issue #0 ~ #7 전체 기능 구현 · Docker 연동 · 최종 검증 완료

### 1. 목표
- `docs/ISSUES.md`의 `Issue #0 ~ #7` 완료 조건(Finish Condition)을 모두 충족하고, PostgreSQL + Redis 실연동 및 `npm run verify` 100% 통과 달성

### 2. 구현 요약 (5개 파스텔 코지 공간 + 멀티플레이어 + 인프라)
1. **인프라 & 광장 고도화 (`Issue #0`, `Issue #1`)**
   - 로컬 PC 기존 PostgreSQL(5432)·Redis(6379)와의 포트 충돌을 피해 Docker 포트를 `5433`(PostgreSQL)·`6380`(Redis)으로 분리하고 Prisma 스키마 동기화 완료
   - 중앙 분수대 및 5개 건물 AABB 충돌 방지(`resolveWorldMovement`), 돌길·가로등·벚꽃 잎 애니메이션 추가
2. **민트 스터디카페 (`Issue #2`)**
   - `POST/GET /api/study`, `GET /api/study/stats` 및 순수 통계 엔진(`computeStudyStats`: 일간·주간·과목 비중·연속 학습일) 구현
   - 뽀모도로(25분/5분)·스톱워치 타이머, 과목·메모·집중도 저장, 주간 막대 그래프 및 `📚 열공 중` 아바타 상태 배지 연동
3. **베리 파스텔 오락실 (`Issue #3`)**
   - 60fps Canvas 슈팅 엔진(`pastelShooter.ts`: 웨이브·콤보 배수·피버 타임·파워업·스크린 셰이크) + Web Audio API 효과음(음소거 지원)
   - `POST /api/arcade/scores`, `GET /api/arcade/leaderboard` 하이스코어 명예의 전당 구현
4. **스트로베리 마카롱 카페 (`Issue #4`)**
   - `TownRoom` 실시간 아바타·음료·채팅·말풍선·감정 이모지(`❤️`, `✨`, `👏`, `💃`) 동기화
   - 초대 링크(`/?room=...`) 공유 및 WebRTC P2P 음성 채팅 시그널링(`rtc_offer`, `rtc_answer`, `rtc_ice`) 구현
5. **피치 블라썸 영화관 (`Issue #5`)**
   - `GET /api/movies/search`(TMDB 키 미설정 시 내장 한국어 큐레이션 자동 폴백), `POST/GET /api/movies/preferences`, `GET /api/movies/recommendations`
   - `보고 싶어요/봤어요/별점/한줄평` 기반 장르 가중치 추천 엔진 및 추천 이유 표시
6. **스타라이트 노래방 (`Issue #6`)**
   - `TownRoom` 공유 예약 큐 실시간 동기화, 안전한 유튜브 ID 파싱(`extractYoutubeVideoId`) 및 `youtube-nocookie.com` 임베드
   - `POST /api/karaoke/logs`, `GET /api/karaoke/favorites`로 곡별 부른 횟수·선호 키·메모 누적 및 '내 애창곡 TOP' 제공
7. **Redis 분산 확장 & 프로덕션 Docker (`Issue #7`)**
   - `REDIS_URL` 설정 시 `RedisDriver`·`RedisPresence`로 Colyseus 부팅(`colyseusOptions.ts`)
   - `/health` 엔드포인트에서 PostgreSQL·Redis 실연결 상태 반환 및 `apps/server/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.prod.yml` 구성

### 3. 검증 결과
- **`npm run verify`**: `typecheck` (web/server) + `lint` (0 errors, 0 warnings) + `test` (Web 8개 + Server 20개 = **총 28개 테스트 통과**) + `build` (web/server) 100% 통과
- **실서버 통합 확인**: Docker PostgreSQL(`5433`)·Redis(`6380`) 기동 상태에서 서버 부팅 후 `/health` 응답 `{"ok":true,"db":true,"redis":true}` 확인

### 4. 보안 체크리스트
- `.env`는 `.gitignore`에 포함되어 있으며 `docker-compose.prod.yml`은 `POSTGRES_PASSWORD` 미설정 시 에러로 중단되도록 구성(하드코딩 방지)
- 유튜브 URL 및 아바타 닉네임·채팅 입력값은 서버·클라이언트 양쪽에서 길이 제한 및 정규식(`extractYoutubeVideoId`)으로 검증
- 추후 외부 공개 배포 시에는 HTTPS/WSS 적용, JWT 기반 인증 도입, 로컬 개발용 Docker DB 비밀번호 교체가 필요합니다.


---

## [2026-12-08 15:23] 모바일 퍼스트 & 우주 부양 섬 3D 리뉴얼 + 브라우저 실화면 QA

### 1. 개선 배경 (사용자 피드백 반영)
- 기존 평면 잔디·고정 카메라·PC 기준 HUD에서 벗어나, **모바일 터치(가상 조이스틱 + 핀치 줌/드래그 회전)**를 기본으로 **우주 공간에 떠 있는 파스텔 섬**으로 전면 개편

### 2. 주요 변경 사항
- **외부 라이브러리 추가**: `@react-three/postprocessing` + `postprocessing` (Bloom 네온 글로우 & Vignette), `framer-motion` (모바일 하단 액션/채팅 애니메이션)
- **우주 부양 섬 (`FloatingSpaceIsland.tsx`)**: GLSL 성운 스카이 돔, 3D 별빛·반짝임, 고리 행성·달·위성 크리스탈 섬 4개, 하단 크리스탈 암석 & 별빛 폭포, 둘레 랜턴·난간, 해시 기반 잔디 텍스처 적용
- **60fps 이동 & 카메라 (`MetaverseCanvas.tsx`, `PastelAvatar.tsx`, `movementMath.ts`, `VirtualJoystick.tsx`)**:
  - `useFrame` 내 `setState` 제거 → `Group` ref 직접 갱신 + 팔/다리 스윙 애니메이션으로 부드러운 60fps 이동 구현
  - `OrbitControls` 확대/축소(`minDistance: 5.5`, `maxDistance: 110`)·자유 회전·패닝 및 카메라 기준 방향 이동(`cameraRelativeMovement`), `[섬 전체보기 / 추적뷰]` 전환 버튼 추가
  - 모바일 하단 가상 조이스틱(`VirtualJoystick`) 및 가로 스크롤 빠른 이동 바 적용
- **5개 랜드마크 건물 리뉴얼 (`CozyBuildings.tsx`)**: 각 건물이 중앙 광장 포털 패드를 정면으로 바라보도록 정렬하고 유리 온실(스터디), 전구 마키(영화관), 네온 아케이드(오락실), 테라스 파라솔·마카롱(카페), 미러볼 네온 링(노래방)으로 고도화

### 3. 검증 결과
- 브라우저 실화면 QA (`390×844` 모바일 & `1280×720` 데스크톱): 콘솔/페이지 에러 0건, Z-fighting 제거 및 모바일 전체뷰 프레이밍 검증
- `npm run verify`: 웹 11개 + 서버 20개 = **31개 테스트**, `typecheck`, `lint`, `build` 모두 통과


---

## [2026-12-08 15:44] 리얼 모던 시티 (Real Modern City) PBR · HDRI · GLTF/GLB 전면 업그레이드

### 1. 목표
- "직접 그린 블록 느낌에서 벗어나 **리얼 모던 시티** 3D 실사 느낌으로 바꿔달라"는 사용자 요청 반영

### 2. 핵심 구현 & 에셋 파이프라인
- **HDRI & 영화적 톤매핑 (`MetaverseCanvas.tsx`)**: Polyhaven 야경 HDRI(`/assets/hdri/city_night_1k.hdr`) 환경광 + `ACESFilmicToneMapping` + `Bloom`/`Vignette` 튜닝
- **실사 PBR 지면 & 반사 분수 (`FloatingSpaceIsland.tsx`, `usePbrMaterialProps.ts`)**:
  - Polyhaven CC0 1K PBR 맵(`diff` + `nor` + `arm`)을 아스팔트 차도·보도블록 중앙 광장·콘크리트 데크에 적용
  - `MeshReflectorMaterial` 거울 반사 분수대, 반중력 코어, 유리 난간, 주변 부양 고층 마천루 타워 배치
- **리얼 모던 5개 건물 & 실사 GLTF 소품 (`CozyBuildings.tsx`)**:
  - 반사 커튼월 유리(`meshPhysicalMaterial`)·알루미늄 기둥·월넛 우드 바닥 조합 + 내부 실사 소품(`classic_laptop_1k.gltf`, `Sofa_01_1k.gltf`, `CoffeeCart_01_1k.gltf`, `Lantern_01_1k.gltf`, `modular_street_seating_1k.gltf`) 배치
- **리얼 휴머노이드 아바타 (`PastelAvatar.tsx`)**:
  - Three.js 골격 리깅 휴머노이드(`Xbot.glb`) + `SkeletonUtils.clone` 인스턴스 분리 + `idle`/`walk` 실제 골격 애니메이션 크로스페이드 + 의상 컬러 커스터마이징

### 3. 검증 결과
- 브라우저 실화면 QA (`1280×720` 데스크톱 & `390×844` 모바일): 콘솔/페이지 에러 0건, `/assets/*` 50개 리소스 모두 HTTP 200 로드, 바닥 HDRI 반사 눈부심 완화
- `npm run verify`: 웹 11개 + 서버 20개 = **총 31개 테스트**, `typecheck`, `lint`, `build` 100% 통과


---

## [2026-12-08 15:56] 아바타 교체(`Michelle.glb`) · `Pretendard` 폰트 · 3D/HUD 겹침 및 바닥 정리

### 1. 개선 사항 (사용자 피드백 반영)
- **여성 휴머노이드 아바타 (`PastelAvatar.tsx`)**: 차가운 메탈 로봇(`Xbot.glb`) 메쉬를 스타일리시한 여성 캐릭터(`Michelle.glb`)로 교체하고, `SkeletonUtils.retargetClip` + 월드 본 축 오프셋 정렬 + `.bones[...]` 트랙명 정규화로 `idle`/`walk` 골격 애니메이션을 콘솔 에러 없이 완벽 연동했습니다.
- **폰트 업그레이드 (`index.html`, `index.css`)**: 시스템 기본 폰트(맑은 고딕) 폴백 대신 `Pretendard Variable` 웹폰트와 `-webkit-font-smoothing: antialiased`를 적용했습니다.
- **화면 겹침 & 시각 결함 제거 (`App.tsx`, `CozyBuildings.tsx`, `FloatingSpaceIsland.tsx`)**:
  - 3D `<Html>` 태그에 `zIndexRange={[5, 0]}` 적용 및 모달 오픈 시 숨김 처리, 평소에는 축약 간판(`스터디`·`영화관`·`오락실`·`카페`·`노래방`)만 표시해 중앙 시야 겹침 제거
  - 모바일(`390×844`) 상단 필(`1명`, `전체뷰`, `프로필`) `whitespace-nowrap shrink-0` 적용으로 1줄 정렬 보장
  - 광장 바닥 흰 사각형 반사 및 벤치 폴리곤 깨짐을 깔끔한 월넛 우드·스틸 벤치 및 분수 받침으로 교체

### 2. 검증 결과
- 브라우저 실화면 QA (`1280×720` & `390×844`): 콘솔/페이지 에러 0건, `Michelle` 직립 대기 자세(`idle`) 및 깔끔한 광장·HUD 확인
- `npm run verify`: 웹 11개 + 서버 20개 = **31개 테스트**, `typecheck`, `lint`, `build` 100% 통과


---

## [2026-12-08 16:03] 소규모 밀도 최적화 · 근접 음성 채팅 · 광장 공유 놀거리(스크린/주사위/OX/낙서)

### 1. 핵심 설계 포인트 반영
1. **좁고 아늑한 밀도 (`zones.ts`, `FloatingSpaceIsland.tsx`, `CozyBuildings.tsx`)**
   - 광장 반경을 `21.5m → 13.0m`(보행 반경 `11.6m`)로 압축하고 중앙 월넛 우드 데크·에디슨 스트링 조명·소파·커피카트·랜턴이 한 시야에 오밀조밀하게 들어오도록 재구성했습니다.
2. **근접 음성 채팅 (`movementMath.ts`, `useTownMultiplayer.ts`)**
   - 아바타 간 거리에 따라 WebRTC 상대 음량을 실시간 감쇠(`computeProximityVolume`: `2.5m` 이내 100%, `11m` 이상 0%)하고 상단 바에 원터치 음성 토글을 배치했습니다.
3. **광장 내 바로 즐기는 '할 거리' (`TownRoom.ts`, `PlazaActivitiesModal.tsx`, `App.tsx`)**
   - **공유 스크린**: 광장 남측 대형 스크린에서 방 참여자 모두와 유튜브 영상/BGM 동시 감상
   - **주사위 굴리기 (`🎲`)**: 클릭 시 방 전체에 결과 브로드캐스트 & 아바타 말풍선 표시
   - **실시간 OX 퀴즈 (`⭕❌`)**: 광장 바닥 O/X 패드 또는 모달로 즉석 질문·실시간 집계
   - **같이 낙서하기 (`🎨`)**: Colyseus WebSocket으로 실시간 공유되는 협업 스케치 화이트보드

### 2. 검증 결과
- 브라우저 실화면 QA (`1280×720` & `390×844`): 콘솔/페이지 에러 0건, 주사위 버블 및 모바일 상단 바 1줄 정렬 확인
- `npm run verify`: 웹 12개 + 서버 21개 = **총 33개 테스트**, `typecheck`, `lint`, `build` 100% 통과


---

## [2026-12-08 16:07] 스터디카페 3D 실내 공간 전환 · 주변 공부 멤버 · 백색소음

### 1. 목표
- "스터디카페에 들어가면 실제 스터디카페처럼 주위에 공부하는 사람들이 있고 작은 백색소음이 있는 3D 공간으로 전환되었으면 좋겠다"는 요청 구현

### 2. 주요 변경 사항
- **3D 스터디카페 실내 (`StudyCafeInterior.tsx`, `MetaverseCanvas.tsx`)**:
  - 월넛 우드 바닥·창밖 야경/별빛·책장·커피 카트·소파·황동 스탠드가 켜진 6개 1인/공용 책상 구성
  - 주변 책상에 앉아 노트북으로 공부하는 멤버 4명(민지·서연·지훈·유진, 미세 호흡/타이핑 모션) 및 동시 열공 중인 온라인 친구 표시
- **Web Audio 백색소음 엔진 (`studyAmbience.ts`, `studyAmbience.test.ts`)**:
  - 외부 음원 의존 없이 Web Audio API로 3가지 부드러운 백색소음(`카페 소음` / `빗소리` / `도서관`) 실시간 합성 및 안전 게인 캡(`computeAmbientGain` 최대 `0.32`) 적용
- **비차단 스터디 HUD (`App.tsx`, `StudyCafeModal.tsx`)**:
  - 상단 `광장으로 나가기` · `백색소음 ON/OFF(카페/빗소리/도서관 + 볼륨)` · `기록 · 통계` 버튼
  - 하단 컴팩트 집중 타이머 바(`시작/잠시 쉬기`, `저장하기`)와 기존 PostgreSQL `StudySession` 저장 모달 연동

### 3. 검증 결과
- `npm run verify`: 웹 14개 + 서버 21개 = **총 35개 테스트**, `typecheck`, `lint`, `build` 100% 통과


---

## [2026-12-08 16:10] 아바타 자세·지표면 접지·애니메이션 정상화 (`HVGirl.glb` 네이티브 전환)

### 1. 원인 진단
- 기존 `Michelle.glb` + `Xbot.glb` 조합은 두 Mixamo GLB의 루트/본 바인드 축(`Character` 회전 및 다리 본 롤 각도)이 달라 `SkeletonUtils.retargetClip` 후에도 **상체가 땅을 보듯 앞으로 꺾이고 발이 뒤틀리며 공중에 뜨는 현상**이 발생했습니다.

### 2. 해결 및 구현 (`PastelAvatar.tsx`)
- 리타겟팅을 완전히 제거하고 자체 `Idle`·`Walking` 애니메이션을 포함한 여성 휴머노이드 `HVGirl.glb`를 적용했습니다.
- GLTF 스킨드 바운딩 박스/관절 계측을 통해 스케일(`0.074`, 약 `1.73m`)과 바닥 접지 오프셋(`y = +0.002`)을 보정하고 `+Z` 정면 방향을 이동 회전(`Math.atan2`)과 일치시켰습니다.
- 각 아바타 인스턴스마다 재질을 독립 클론해 `T-shirt` 파츠에만 사용자 선택 퍼스널 컬러(`profile.color`)가 깔끔하게 입혀지도록 구현하고, 미사용 `Michelle.glb` / `Xbot.glb` 파일을 제거했습니다.

### 3. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 14개 + 서버 21개 = **35개 통과**) + `build` 100% 통과


---

## [2026-12-08 16:13] 광장 SF 우주 정거장 테마 전환 (`Orbital Observation Hub`)

### 1. 목표
- "모던 시티 대신 광장 부분은 SF 우주 정거장 스타일이 더 어울릴 것 같다"는 요청에 맞춰, 기존의 콤팩트(`r = 13m`) 소규모 밀도·스터디카페 3D 실내·놀거리 기능은 유지하면서 광장 3D 공간과 건물 외관을 SF 우주 정거장으로 전면 재설계

### 2. 주요 변경 사항
- **우주 배경 · 행성 · 궤도 구조 (`FloatingSpaceIsland.tsx`)**:
  - `SpaceStationCosmosDome`: 딥스페이스 시안/바이올렛 성운 GLSL 돔 + 고리 행성(`OrbitingPlanetsHorizon`)·달 배치
  - `OrbitalRingArray`: 외곽을 천천히 회전하는 궤도 링 구조물, 태양광 패널 위성 릴레이 4기, 부유하는 셔틀 포드 3기 구현
  - `SpaceStationDeck` & `CentralHologramCore`: 티타늄 도킹 데크(방사형 금속 리브 + 시안 에너지 도관), 하부 이온 스러스터 코어, 중앙 미러 렌즈 위 3축 회전 홀로그램 자이로스코프 조형물
  - `HydroponicBioDome` 4기(유리 가압 바이오돔 + LED 성장 링)와 `StationPylonLights`, SF 라운지 벤치, 홀로그램 공유 스크린·OX 패드 적용
- **SF 섹터 모듈 5종 (`CozyBuildings.tsx`)**:
  - 기존 벽돌/우드 상점을 `SpaceModuleShell`(티타늄 도킹 받침·에어로스페이스 복합재 외벽·가압 에어락 출입구·플라즈마 트림·육각 홀로그램 포탈 패드)로 전환
  - 스터디 모듈(관측 유리 돔), 홀로 시네마(스크린 바이저), 심 아케이드(회전 통신 레이더), 궤도 라운지(솔라 루버), 보컬 스테이지(회전 음향 다면체)로 각 공간 정체성 차별화
- **조명 및 브랜딩 (`MetaverseCanvas.tsx`, `index.html`)**:
  - 타이틀을 `MellowTown — SF 우주 정거장 메타버스`로 변경하고, 쿨 스타라이트(`#E0F2FE`) + 바이올렛 림 포인트 라이트 + 시안 홀로그램 이동 리플로 톤 통일

### 3. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 14개 + 서버 21개 = **총 35개 통과**) + `build` 100% 통과


---

## [2026-12-08 16:16] 5개 공간별 3D 테마 실내 전환 · 바닥 아래 카메라 이동 제한

### 1. 목표
- "각각 공간에 들어가면 컨셉이 각각의 테마 형태로 변하는 것", 그리고 "화면 이동 시 바닥 아래까지 내려다보이지 않도록 제한"하는 요청 반영

### 2. 주요 변경 사항
- **5개 공간 모두 테마형 3D 실내 전환 (`SpaceThemedInteriors.tsx`, `MetaverseCanvas.tsx`, `App.tsx`)**:
  - `ThemedRoomBase` 공통 실내 셸 위에 공간별 전용 3D 장면을 구축했습니다:
    1. **영화관 (`CinemaInterior`)**: 딥 플럼 벨벳 상영관·와이드 글로우 스크린·앰버 통로 조명·벨벳 좌석·스낵 카트·주변 관람 멤버
    2. **오락실 (`ArcadeInterior`)**: 네온 그리드 바닥·컬러 CRT 아케이드 캐비닛·회전 홀로그램 링·게이밍 멤버
    3. **카페 (`CafeInterior`)**: 크림/허니우드 디저트 라운지·마카롱 유리 진열대·커피 카트·소파·원클릭 음료 들기
    4. **노래방 (`KaraokeInterior`)**: 회전 디스코 미러볼·이퀄라이저 LED 백월·원형 스포트라이트 무대·스탠딩 마이크·즉석 응원 이모지
    5. **스터디카페 (`StudyCafeInterior`)**: 기존 책상/주변 멤버/백색소음 엔진/집중 타이머 유지
  - 각 공간 입장 시 모달을 강제로 덮지 않고 3D 실내로 먼저 진입하며, 상·하단 비차단 HUD 또는 3D 오브젝트 클릭으로 영화 추천·슈팅 게임·수다/음성·노래방 예약 큐·학습 통계 모달을 열 수 있습니다.
- **카메라 바닥/수평선 아래 이동 차단 (`ClampedOrbitControls.tsx`, `MetaverseCanvas.tsx`, `StudyCafeInterior.tsx`)**:
  - 광장과 모든 실내 `OrbitControls`의 `maxPolarAngle`을 `Math.PI * 0.43`(약 `77°`) 이하로 제한하고, 매 프레임 `camera.position.y >= 1.55`(광장) / `>= 1.3`(실내) 및 `controls.target.y`/`x`/`z` 범위를 클램핑해 화면을 기울이거나 패닝해도 바닥 아래가 보이지 않도록 보완했습니다.

### 3. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 14개 + 서버 21개 = **총 35개 통과**) + `build` 100% 통과


---

## [2026-12-08 16:20] 스터디카페 360도 푸른 초원 전경 · 착석 공부/필기/딴생각 모션 · 살아있는 멤버 루틴

### 1. 목표
- "스터디카페 외부가 360도 푸른 초원이고, 의자에 앉아 책을 보며 필기하고 잠깐 딴생각도 하며, 다른 사람들도 공부하다 차를 마시거나 걸어 나갔다 돌아오는 실제 스터디카페 분위기" 구현

### 2. 주요 변경 사항
- **360도 푸른 초원 유리 온실 (`StudyCafeInterior.tsx`, `MetaverseCanvas.tsx`)**:
  - 어두운 야경 대신 맑은 하늘·흰 구름·사방 구릉 초원·둘레 나무·야외 우드 데크(`Meadow360World`)와 낮은 창틀의 360도 통유리 파빌리온(`StudyConservatoryArchitecture`)을 구축해 어느 각도로 회전해도 초원이 펼쳐집니다.
  - 책상 위에는 펼쳐진 책·필기 노트·펜·황동 램프·머그컵·노트북을 배치하고 햇살 조명을 맞췄습니다.
- **리얼 착석 공부/필기/딴생각/차 마시기 모션 (`PastelAvatar.tsx`)**:
  - `HVGirl.glb` 아바타에 `poseMode="study-seated"`를 추가해 의자에 앉은 다리 각도와 책상 위 팔 위치를 보정하고, 24초 주기로 **책 읽기/필기 → 창밖 초원 보며 딴생각 → 차 한 모금** 동작이 끊김 없이 이어지도록 본 애니메이션 오버레이를 구현했습니다.
- **살아있는 주변 공부 멤버 루틴 (`studySchedule.ts`, `studySchedule.test.ts`, `StudyCafeInterior.tsx`)**:
  - 민지·서연·지훈·유진 4명이 각각 다른 시차(`0s`, `11s`, `22s`, `33s`)로 `공부 → 차 한 모금 → 일어나 야외 초원 데크/커피 바로 외출 → 휴식 → 자리 복귀 착석` 순환 루틴(`evaluateCoStudierSchedule`)을 수행합니다.

### 3. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 16개 + 서버 21개 = **총 37개 통과**, 신규 `studySchedule.test.ts` 2건 포함) + `build` 100% 통과


---

## [2026-12-08 16:25] 착석 자세 정밀 보정 & 주변 공부 멤버 외형 개성화

### 1. 해결 내용
- **착석 자세 교정 (`PastelAvatar.tsx`)**:
  - 기존 로컬 오일러 곱셈으로 인해 의자에 앉았을 때 다리가 어긋나고 손이 책상(`y = 0.76`) 아래로 내려가던 문제를 아바타 기준 좌표계 회전(`rotateBoneAvatarAxis`)과 힙 높이(`SEATED_HIP_DROP_Y = -0.38`) 조정으로 해결해, 의자 위에 자연스럽게 앉고 양손이 책상 위 공책/책 높이에 맞도록 보정했습니다.
- **주변 멤버 개성화 (`DistinctCafePatron.tsx`, `StudyCafeInterior.tsx`)**:
  - 플레이어와 동일한 메쉬 복사본을 쓰던 주변 멤버 4명을 각각 완전히 다른 스타일로 분리했습니다:
    - **지훈**: 짧은 헤어 + 사각 안경 + 다크 후드티 + 치노 팬츠
    - **서연**: 단발 보브컷 + 별 헤어핀 + 크림 가디건 + 플리츠 스커트
    - **민지**: 올림머리(번) + 무선 헤드폰 + 민트 니트 + 데님
    - **유진**: 긴 웨이브 헤어 + 베레모 + 동글이 안경 + 라벤더 가디건
  - 각 멤버가 의자에 정자세로 앉아 필기·딴생각·차 마시기를 하다가 자연스럽게 걸어 나갔다 돌아옵니다.

### 2. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 16개 + 서버 21개 = **총 37개 통과**) + `build` 100% 통과


---

## [2026-12-08 16:28] 스터디카페 의자 다리·노트북 방향 교정 · 책상 5종 다변화 · 그래픽 디테일 고도화

### 1. 해결 내용
- **모든 의자에 지면 접지 다리/받침대 추가 (`DetailedCafeChair` in `StudyCafeInterior.tsx`)**:
  - 공중에 떠 있던 의자에 5발 크롬 스튜디오 회전 받침대(`swivel`), 4발 오크 우드 다리(`oak-four-leg`), 4발 메탈 비스트로 다리(`bistro-metal`), 팔걸이 포함 월넛 암체어(`walnut-armchair`)를 구현하고 바닥(`y = 0`)에 접지했습니다.
- **노트북 방향 정상화**:
  - `classic_laptop_1k.gltf` 지오메트리 계측으로 화면이 `+Z` 방향임을 확인해 기존 `Math.PI` 반전 회전을 제거하고 착석자 정면(`rotation = 0.14`)을 향하도록 바로잡았습니다.
- **책상/테이블 5종 다변화 & 입체 디테일 강화**:
  - **1인 집중 부스(`focus-booth`)**, **화이트 마블 원형 비스트로 테이블(`marble-round`)**, **스칸디나비아 트레슬 오크 데스크(`trestle-oak`)**, **월넛 스틸 프레임 데스크(`steel-walnut`)**, **창가 스튜디오 데스크(`window-studio`)**로 좌석 구성을 다변화했습니다.
  - 도자기 손잡이 머그컵, 테라코타 미니 화분, 스탠드 램프, 실내 러그·서까래·화분과 `ContactShadows`, `RoundedBox`/곡면 헤어로 고도화된 `DistinctCafePatron` 및 부드러운 수목·야생화로 전반적인 3D 완성도를 끌어올렸습니다.

### 2. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 16개 + 서버 21개 = **총 37개 통과**) + `build` 100% 통과


---

## [2026-12-08 16:32] 실사 Polyhaven 1K 가구 · 360도 초원 HDRI · 감성 라운지 스터디카페 전면 개편

### 1. 목표
- 딱딱한 교실식 일렬 책상 배열과 단순 도형 가구를 탈피하고, 실사 1K PBR 가구·조명과 실제 촬영된 360도 자연 초원 파노라마가 어우러진 감성 스터디카페 구축

### 2. 주요 변경 사항
- **실제 360° 초원 HDRI & 황금빛 햇살 (`MetaverseCanvas.tsx`, `StudyCafeInterior.tsx`)**:
  - Polyhaven `clarens_midday_1k.hdr`를 배경과 IBL 환경 반사로 동시 적용해 통유리 너머 실제 초원 언덕과 하늘이 펼쳐지고, 오후 햇살 사선 그림자 + 엠버 펜던트 포인트 라이트가 실내를 비춥니다.
- **Polyhaven 1K 실사 가구·소품 11종 도입**:
  - 테이블/책상(`WoodenTable_01`, `coffee_table_round_01`), 의자/바스툴(`GreenChair_01`, `ArmChair_01`, `bar_chair_round_01`, `Sofa_01`), 조명/책장/화분(`hanging_industrial_lamp`, `desk_lamp_arm_01`, `Shelf_01`, `potted_plant_02`, `CoffeeCart_01`, `Lantern_01`)을 배치했습니다.
- **비대칭 감성 카페 동선 (`studySchedule.ts`, `DistinctCafePatron.tsx`, `StudyCafeInterior.tsx`)**:
  - 북측 **창가 메도우 바 카운터**(서연 바스툴 착석), 중앙 우측 **사선(`-14°`) 커뮤널 우드 테이블**(플레이어·민지 마주 앉기), 좌측 **리넨 러그 위 소파·암체어 독서 코너**(유진 착석), 서측 **원형 비스트로 창가석**(지훈 착석), 동측 **에스프레소 바 & 원목 책장 월**로 자연스럽게 분리했습니다.

### 3. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 16개 + 서버 21개 = **총 37개 통과**) + `build` 100% 통과


---

## [2026-12-08 16:36] 실시간 3D 아바타 드레스룸 확장 · 배경 NPC 이름표 제거

### 1. 해결 내용
- **배경 NPC 이름표 제거 (`DistinctCafePatron.tsx`, `SpaceThemedInteriors.tsx`)**:
  - 스터디카페·영화관·오락실·카페·노래방의 배경 NPC 머리 위에 뜨던 고정 이름표를 모두 제거해 실제 접속 유저의 닉네임만 깔끔하게 구분되도록 정리했습니다.
- **본 부착 3D 착용 아이템 & 풀 파츠 컬러 커스터마이징 (`PastelAvatar.tsx`, `api.ts`)**:
  - `HVGirl.glb`의 `mixamorig:Head`·`mixamorig:Spine2` 본에 `createPortal`로 3D 악세사리(`ribbon`, `cat-ears`, `star-pin`, `headphones`, `beret`, `glasses`)와 등 장식(`backpack`, `wings`)을 직접 부착해 걷고 앉을 때도 자연스럽게 따라 움직이도록 구현했습니다.
  - 상의(`T-shirt`)뿐 아니라 헤어(`hair`), 눈동자(`iris`/`iris dark`), 하의(`short`), 신발(`brown`) 5개 파츠 색상을 모두 독립 변경할 수 있습니다.
- **실시간 360° 3D 아바타 드레스룸 (`AvatarCustomizerModal.tsx`)**:
  - 왼쪽에 드래그·자동회전 3D `<Canvas>` 프리뷰 스테이지를 배치해 변경사항을 즉시 확인하고, `🎲 랜덤 코디 뽑기`, `캠퍼스 룩·시티 힙스터·파리 아틀리에·스타라이트 요정` 원클릭 프리셋, 3개 카테고리 탭(`헤어·눈`, `상하의·신발`, `악세사리`)을 제공합니다.

### 2. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 16개 + 서버 21개 = **총 37개 통과**) + `build` 100% 통과


---

## [2026-12-08 20:47] 아바타 본 이름(`mixamorig`)·걷기 전환 수정 & Phase 2 보강 작업 계획서 수립

### 1. 원인 진단 및 수정 (`PastelAvatar.tsx`)
- **본 바인딩 누락 해결**: Three.js `GLTFLoader`가 GLB 노드 이름의 콜론(`:`)을 제거해 `mixamorig:Head` → `mixamorigHead`로 로드하는 동작 때문에 기존 `boneMap`이 비어 있던 문제를 `obj.name.replace(/:/g, '')` 정규화로 수정해, 3D 머리/등 착용템(`createPortal`)과 착석 공부·필기·딴생각·차 마시기 본 애니메이션이 정상 적용되도록 복구했습니다.
- **걷기(`Walking`) 전환 안정화**: `Idle` ↔ `Walking` 블렌딩 시 `setEffectiveTimeScale(1)`·`setEffectiveWeight(1)` + `crossFadeTo(target, 0.16, false)`로 전환해 반복 이동 시에도 다리/팔 보행 모션이 누락되지 않도록 개선했습니다.

### 2. Phase 2 보강 작업 계획서 추가 (`docs/ISSUES.md`)
- 추후 연속 개발을 위해 `Issue #8`(아바타 보행·착석 정밀화 & 실내 자유 이동), `Issue #9`(영화관·오락실·카페·노래방 실사 1K 가구 고도화), `Issue #10`(SF 광장 PBR 디테일·인터랙션), `Issue #11`(모바일·PC 조작감 & 멀티플레이어 안정성), `Issue #12`(Playwright E2E 회귀 검증)를 추가했습니다.

### 3. 검증 결과
- `npm run verify`: `typecheck` + `lint` + `test`(웹 16개 + 서버 21개 = **총 37개 통과**) + `build` 100% 통과


---

## [2026-12-08 21:25] Phase 2 전체 완주 (Issue #8 ~ #12): 실내 자유 이동 · 4개 테마 실사화 · Playwright E2E 시각 QA

### 1. 주요 구현 사항
1. **Issue #8 — 실내 자유 보행 & 아바타 풀 파츠 영구·실시간 동기화**
   - `IndoorPlayerRig.tsx` 및 `clampIndoorPosition`(`movementMath.ts`)을 도입해 스터디카페뿐 아니라 영화관·오락실·카페·노래방 모든 실내에서 바닥 클릭·WASD·조이스틱 보행 및 의자/소파 클릭 착석·자동 기립이 동작합니다.
   - `schema.prisma`, `TownRoom.ts`, `profile.ts`, `useTownMultiplayer.ts`, `api.ts`에 `appearanceJson`을 추가해 `hairColor`, `bottomColor`, `shoeColor`, `eyeColor`, `backGear`까지 PostgreSQL과 멀티플레이어 방에 실시간 동기화합니다.
   - `PastelAvatar.tsx`의 `미니 백팩` 높이를 어깨선 뒤로 자연스럽게 내리고 피부 톤(`#EED0BE`)을 부드럽게 보정했습니다.
2. **Issue #9 — 영화관·오락실·카페·노래방 4개 공간 Polyhaven 1K 실사화**
   - `SpaceThemedInteriors.tsx`의 4개 공간을 Polyhaven 1K 실사 가구(`ArmChair_01`, `Sofa_01`, `GreenChair_01`, `bar_chair_round_01`, `CoffeeCart_01`, `Shelf_01`, `potted_plant_02`, `hanging_industrial_lamp`), PBR 우드/콘크리트 질감, `ContactShadows` 및 이름표 없는 배경 NPC로 전면 업그레이드했습니다.
3. **Issue #10 & #11 — SF 우주 정거장 PBR 디테일·프레이밍 & 모바일 UX**
   - `FloatingSpaceIsland.tsx`, `CozyBuildings.tsx`, `MetaverseCanvas.tsx`에 아스팔트·콘크리트 PBR 맵, `ContactShadows`를 적용하고, 5개 우주 모듈 간판 높이와 광장 초기 카메라(`[0, 8.6, 15.6]`) 및 공유 스크린 키오스크 위치를 화면 안에 온전히 들어오도록 조정했습니다.
   - `VirtualJoystick.tsx` 터치 이벤트 격리, `apps/web/index.html` SVG 파비콘 추가(404 제거), 모바일(`390×844`) 상단 공간 퀵바 5종 폭 맞춤 및 1탭 즉시 입장을 적용했습니다.
4. **Issue #12 — Playwright E2E 자동 검증 & 실렌더링 스크린샷 QA (`scripts/e2e-verify.mjs`)**
   - 헤드리스 Chromium(`playwright-core` + SwiftShader WebGL)으로 데스크톱(`1280×720`) 및 모바일(`390×844`) 전 공간(광장, 드레스룸, 스터디카페, 영화관, 오락실, 카페, 노래방) 스크린샷 11장을 직접 검사해 발견한 시각 결함(영화관·OX 플로팅 라벨 세로 줄바꿈, 스터디카페 북동쪽 책장 뒷면 노출 및 전방 기둥 시야 가림, 노래방 소파 NPC 공중 착석 및 무대 버튼 이름표 겹침, 모바일 상단 칩 잘림)을 모두 수정 후 재검증했습니다.

### 2. 검증 결과
- **`npm run test:e2e`**: 데스크톱(`1280×720`) + 모바일(`390×844`) 전 동선 통과 (`E2E verification passed: 0 console errors, 0 page errors, mobile overflow=false`)
- **`npm run verify`**:
  - `typecheck` (`web` + `server`): **PASS**
  - `lint` (`web` + `server`): **PASS** (0 errors, 0 warnings)
  - `test`: Web **17 tests (5 files)** + Server **21 tests (11 files)** = **총 38 tests 100% PASS**
  - `build` (`vite build` + `tsc`): **PASS**


---

## [2026-12-09 09:53] 스터디카페 개방화 & 심 아케이드 3종 스트레스 해소 게임 + 고정 NPC 제거

### 1. 사용자 피드백 반영 내역
- **스터디카페 개방형 테라스 (`StudyCafeInterior.tsx`, `MetaverseCanvas.tsx`)**:
  - 사방 불투명·반투명 유리창(`glassWallPanels`)과 남측 난간 유리 패널을 모두 제거하고 `clarens_midday_1k.hdr` 배경 블러(`backgroundBlurriness={0}`)를 해제해 답답함 없는 360° 초원 전망으로 개선했습니다.
- **심 아케이드 NPC 제거 & 3종 게임기 이름표 (`SpaceThemedInteriors.tsx`)**:
  - 왼쪽 게임기를 고정 점유하던 배경 NPC(`PATRON_PRESETS.arcadeA`)를 제거하고, 실제로 접속한 다른 유저(`friendsInArcade`)만 빈 자리에 착석하도록 수정했습니다.
  - 게임기 3대 상단에 각각 **🚀 별빛 슈팅 / 🔨 두더지 팡팡 / 🫧 버블 톡톡** 라벨을 부착하고 클릭 시 해당 게임이 바로 열리도록 연결했습니다.
- **스트레스 해소 미니게임 3종 확장 (`stressGames.ts`, `arcadeAudio.ts`, `ArcadeModal.tsx`, `ArcadeGameModal` UI)**:
  1. `🚀 별빛 슈팅`: 기존 60fps 파스텔 탄막 슈팅 + 피버 모드
  2. `🔨 두더지 팡팡!`: 30초 동안 튀어나오는 야근·버그·마감 두더지 & 보너스 왕관을 두드리는 3×3 콤보 게임 (폭탄 회피·타격음 `bonk`)
  3. `🫧 버블 톡톡!`: 25초 동안 5×5 파스텔 버블과 한 줄 클리어 `★` 별 버블을 음계 올라가는 효과음(`pop(combo)`)과 함께 연타로 터뜨리는 힐링 러시

### 2. 검증 결과
- **Playwright 실화면 QA**: `study_open_air.png`, `arcade_trio.png`, `arcade_mole_modal.png`, `arcade_bubble_modal.png` 직접 검사 및 탭 전환 시 그리드 DOM 키 분리 보완 완료
- **`npm run verify`**: `typecheck` + `lint` (0 warnings/errors) + `test` (웹 **20 tests** + 서버 **21 tests** = **총 41 tests PASS**) + `build` 100% 통과


---

## [2026-12-09 10:09] 오락실 3종 게임 리뉴얼: 2030 여성 취향 감성 · 승부욕(사망 리스크·등급 티어) 강화

### 1. 피드백 반영 및 리뉴얼
1. **개발자 용어 전면 삭제 → 공감되는 달콤·라이프스타일 테마**
   - `버그·야근·마감·에러` 대신 `야식·늦잠·지각·충동구매·칼로리·월요병`, 디저트(`체리 → 딸기 → 탕후루 → 마카롱 → 도넛 → 크로플 → 케이크 → 홀케이크 → 로얄 티아라👑`), 보석/딸기 시간보너스로 전면 교체했습니다.
2. **신규 1호기: `🍓 스위트 머지` ([sweetMerge.ts](file:///d:/Dev/metaverse/apps/web/src/games/sweetMerge.ts))**
   - 2D 원형 충돌·반발·연쇄 콤보 물리 엔진으로 같은 디저트를 합쳐 `로얄 티아라(👑)`를 만드는 퍼즐이며, 상단 위험선을 `2.2초` 넘치면 즉시 게임 오버가 됩니다.
3. **2호기 리뉴얼: `💖 매직 하트 슈팅` ([pastelShooter.ts](file:///d:/Dev/metaverse/apps/web/src/games/pastelShooter.ts))**
   - 적이 실제로 파스텔 탄막(`enemyBullets`)을 발사하고, 적을 놓쳐 하단 방어선을 돌파당해도 하트가 깎이도록 해 실제 사망·회피 긴장감을 구현했습니다.
4. **3호기 & 승부욕 티어 시스템 ([stressGames.ts](file:///d:/Dev/metaverse/apps/web/src/games/stressGames.ts), [ArcadeModal.tsx](file:///d:/Dev/metaverse/apps/web/src/components/hud/ArcadeModal.tsx))**
   - `🎀 럭키 팡팡!`: `+1.5초🍓`, `다이아💎`, 빈칸 실수 콤보 초기화(-0.4초), `💣폭탄` 3회 터치 시 즉시 게임 오버.
   - 5단계 등급 티어(`🌱 브론즈 베베 → 🎀 실버 리본 → 💖 골드 스위트 → 💎 다이아 프린세스 → 👑 로얄 멜로우 퀸`) 및 1위 역전까지 남은 점수 표시로 재도전 욕구를 자극합니다.

### 2. 검증 결과
- **Playwright 실화면 QA**: `arcade_trio_v2.png`, `arcade_merge_modal.png`, `arcade_shooter_modal.png` 정상 렌더링 확인
- **`npm run verify`**: `typecheck` + `lint` + `test` (웹 **22 tests** + 서버 **21 tests** = **총 43 tests PASS**) + `build` 100% 통과


---

## [2026-12-09 10:13] 광장 주변 위성 제거 · 광활한 우주 전경 · 3종 원거리 우주선 추가

### 1. 사용자 피드백 반영 ([FloatingSpaceIsland.tsx](file:///d:/Dev/metaverse/apps/web/src/components/three/FloatingSpaceIsland.tsx))
- **궤도 위성·링·정지 캡슐 제거**: 정거장 주변 시야를 가리던 회전 링(`OrbitalRingArray`)과 4개 박스 위성·3개 캡슐 포드를 모두 삭제하고, `Stars(count=3600)`를 보강해 광활한 성운 우주 배경이 한눈에 펼쳐지도록 정리했습니다.
- **서로 다른 디자인의 원거리 비행 우주선 3종 (`DistantSpacecraftTraffic`)**:
  1. **개인용 우주선 (`PrivateStarCoupeModel`)**: 꺾인 델타익 날개·유선형 기수·버블 캐노피·트윈 이온 엔진을 갖춘 쿠페형 우주선이 먼 지평선(`z ≈ -46m`)을 여유롭게 횡단합니다.
  2. **유람용 우주선 (`LuxuryCruiseLinerModel`)**: 2단 전망 데크와 황금빛 파노라마 창문 띠, 좌우 크루저 포드를 단 대형 여객선이 깊고 느린 궤도(`z ≈ -58m`)를 따라 순항합니다.
  3. **전투용 요격기 (`StealthInterceptorModel`)**: 다크 티타늄 스텔스 델타익과 붉은 애프터버너 불꽃을 뿜으며 26초 주기로 6.5초간만 먼 하늘(`z ≈ -52m`)을 날아갑니다.

### 2. 검증 결과
- **Playwright 실화면 QA (`plaza_overview_ships.png`)**: 위성 없는 깔끔한 우주 전경 및 원거리 `PrivateStarCoupeModel` 비행 확인 후 고도 미세 보정
- **`npm run verify`**: `typecheck` + `lint` (0 warnings/errors) + `test` (웹 **22 tests** + 서버 **21 tests** = **총 43 tests PASS**) + `build` 100% 통과


---

## [2026-12-09 10:31] 광장 바닥 O/X 원판 정리 → 남측 비스트로 테라스 라운지 가든 조성

### 1. 사용자 피드백 반영 ([FloatingSpaceIsland.tsx](file:///d:/Dev/metaverse/apps/web/src/components/three/FloatingSpaceIsland.tsx))
- **평상시 O/X 바닥 원판·텍스트 숨김**: 어수선하던 `⭕ O` / `❌ X` 상시 표시를 없애고, **`OX 퀴즈`가 실제로 시작될 때(`Boolean(oxQuestion)`)만** 중앙 통로에 동적으로 나타나도록 정리했습니다.
- **실사 1K 테라스 비스트로 라운지 배치**: 기존 O/X 원판 자리에 Polyhaven 1K `coffee_table_round_01`, `Lantern_01`, `ArmChair_01`, `potted_plant_02`를 좌·우 대칭으로 배치해 광장 앞쪽 공간의 시각적 완성도를 높였습니다.

### 2. 검증 결과
- **Playwright 실화면 QA (`plaza_garden_terraces.png`)**: `O/X` 라벨 제거·비스트로 테라스 라운지·원거리 전투기 비행 장면 모두 정상 렌더링 확인
- **`npm run verify`**: `typecheck` + `lint` (0 warnings/errors) + `test` (웹 **22 tests** + 서버 **21 tests** = **총 43 tests PASS**) + `build` 100% 통과


---

## [2026-12-09 11:22] 새 Windows PC 단독 서버 이전 준비 (단일 포트 `npm run start` 통합 모드)

### 1. 변경 내용
- **통합 정적 서빙 + API + Colyseus 단일 포트 (`[app.ts](file:///d:/Dev/metaverse/apps/server/src/app.ts)`, `package.json`)**:
  - `npm run build` 후 `npm run start` 실행 시 Express(`3001` 포트)가 `apps/web/dist` 정적 파일과 SPA 폴백(`/api`, `/health`, `/matchmake` 제외)까지 함께 서빙해 `cloudflared` 터널 1개만 연결해도 전체 서비스가 동작합니다.
  - `CLIENT_ORIGIN`을 쉼표 구분 다중 오리진으로 허용하도록 개선했습니다.
- **프론트엔드 동일 도메인 자동 연결 (`[api.ts](file:///d:/Dev/metaverse/apps/web/src/lib/api.ts)`)**:
  - 프로덕션 빌드에서 `VITE_API_URL`/`VITE_WS_URL`이 비어 있으면 현재 접속한 호스트(`window.location.origin`, `wss://...`)로 자동 연결됩니다.
- **예시 환경설정 보강 (`.env.example`)**: Windows 설치형 PostgreSQL 16 (`5432`) 및 단독 PC 서버용 설정 예시를 추가했습니다.

### 2. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` (0 warnings/errors) + `test` (웹 **22 tests** + 서버 **22 tests** = **총 44 tests PASS**, 정적 서빙 단위 테스트 추가) + `build` 100% 통과


---

## [2026-12-09 11:50] Cafe24 중계(`index.html`+`url.txt`) 호환 & `trycloudflare` 동적 주소 대응

### 1. 변경 내용
- **`.gitignore`**: 새 서버 PC에서 `D:\metaverse\tools\cloudflared.exe`를 복사해 두어도 Git에 추적되지 않도록 `tools/`와 `*.exe`를 추가했습니다.
- **`[app.ts](file:///d:/Dev/metaverse/apps/server/src/app.ts)`**:
  - `GET /ping.css` (`text/css`, `Cache-Control: no-store`)를 추가해 Cafe24 중계 페이지가 서버 생존 여부를 먼저 체크할 수 있게 했습니다.
  - `x-forwarded-host`/`host`와 일치하는 동일 호스트 Origin(`trycloudflare.com` 등 동적 터널 주소 변경 시에도 동일)의 API/WebSocket 요청을 자동 허용하도록 CORS를 보강했습니다.

### 2. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` + `test` (**44 tests PASS**) + `build` 100% 통과


---

## [2026-12-09 12:06] 독립 실행용 Cafe24 중계 파일(`index.html`, `url.txt`) 및 `npm run start:public` 추가

### 1. 추가된 파일
- **[deploy/cafe24/index.html](file:///d:/Dev/metaverse/deploy/cafe24/index.html)** & **[deploy/cafe24/url.txt](file:///d:/Dev/metaverse/deploy/cafe24/url.txt)**:
  - Cafe24 `limitp.cafe24.com/metaverse/` 폴더에 그대로 업로드하는 MellowTown 전용 중계 페이지입니다.
  - `url.txt`를 읽어 `/ping.css` 생존 확인 후 `?room=...` 초대 파라미터까지 보존해 `trycloudflare.com` 주소로 이동시키며, 서버 종료 시 한국어 대기 안내를 표시합니다.
- **[scripts/start-public.mjs](file:///d:/Dev/metaverse/scripts/start-public.mjs)** (`npm run start:public`):
  - 백엔드·웹 통합 서버(`npm run start`)와 `tools/cloudflared.exe`를 한 번에 실행하고, 생성된 `https://*.trycloudflare.com` 주소를 자동으로 `deploy/cafe24/url.txt`에 저장 및 클립보드에 복사합니다.

### 2. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` + `test` (**44 tests PASS**) + `build` 100% 통과
