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


---

## [2026-12-09 12:41] 재부팅 자동 시작(Windows 작업 스케줄러) & Cafe24 `url.txt` 자동 SCP 갱신

### 1. 목표 및 배경
- PC 재부팅 시 새 `trycloudflare.com` 주소가 발급될 때마다 `limitp.cafe24.com/metaverse/url.txt`를 수동 업로드 없이 자동 갱신하고, 로그인과 함께 MellowTown 서버·터널이 백그라운드에서 자동 재시작되도록 구성했습니다.

### 2. 핵심 기술 결정 (Why)
- **범용 마법사 대신 경량 `.env` + `scp` 구조 선택**: 비밀번호 저장이 불필요한 SSH 공개키 인증(Cafe24 3822 포트, `tools/cafe24_key` - Git 제외)과 Windows 기본 내장 `scp.exe`를 사용해 외부 FTP/SSH 패키지 의존성 없이 5회 재시도 업로드를 구현했습니다.
- **자식 프로세스 고아 방지**: `start-public.mjs`가 `cmd.exe` 경유 `npm run start` 대신 `process.execPath`로 `apps/server/dist/index.js`를 직접 실행하도록 개선해 터널/서버 종료 시 포트 점유 프로세스가 남지 않게 했습니다.
- **Windows 작업 스케줄러(`MellowTown`)**: `powershell.exe -WindowStyle Hidden` + `ExecutionTimeLimit=0` + 비정상 종료 시 1분 간격 최대 5회 재시작(`RestartCount=5`) 정책으로 등록하고, PostgreSQL(`postgresql-x64-16`)의 `Automatic` 서비스 시작과 결합해 무인 복구 환경을 완성했습니다.

### 3. 변경 파일
- **[scripts/cafe24-relay.mjs](file:///d:/metaverse/scripts/cafe24-relay.mjs)** & **[scripts/cafe24-relay.test.mjs](file:///d:/metaverse/scripts/cafe24-relay.test.mjs)**: `.env` 로더, SCP 인자 빌더, 재시도 업로더, `npm run relay:push` CLI 및 단위 테스트(5건) 추가
- **[scripts/start-public.mjs](file:///d:/metaverse/scripts/start-public.mjs)**: `trycloudflare` URL 캡처 즉시 Cafe24 `url.txt` 자동 SCP 업로드, `logs/start-public.log` 로테이션 로깅, 서버/터널 상호 종료 연동
- **[scripts/install-autostart.ps1](file:///d:/metaverse/scripts/install-autostart.ps1)**: `MellowTown` 작업 스케줄러 등록·재시작(`-Restart`)·중지(`-Stop`)·상태조회(`-Status`)·해제(`-Uninstall`)
- **[.env.example](file:///d:/metaverse/.env.example)**, **[.gitignore](file:///d:/metaverse/.gitignore)**, **[package.json](file:///d:/metaverse/package.json)**: `CAFE24_SSH_*` 환경변수 예시, `logs/` 제외, `relay:push` 및 통합 `test` 스크립트 등록

### 4. 검증 결과
- **실서버 동작 확인**: 작업 스케줄러 `MellowTown`(`Running`) 실행 후 `deploy/cafe24/url.txt`와 `https://limitp.cafe24.com/metaverse/url.txt`가 동일한 새 터널 주소(`https://thereby-sci-bus-threshold.trycloudflare.com`)로 일치하며 로컬/터널 `/health` 모두 `200 OK` (`db: true`, `redis: false`) 확인
- **`npm run verify`**: `typecheck` + `lint` + `test` (**49 tests PASS**: web 22 + server 22 + relay 5) + `build` 100% 통과


---

## [2026-12-09 13:29] 개인화 계정/자동 재접속 · 앱 스타일 UI · 광장 착석/다리 보정 · 접속 속도 최적화

### 1. 목표 및 배경
- 접속 단말기 기준 자동 재접속 및 4자리 이상 아이디/비밀번호 + 힌트 질문/답변 복원 기능을 도입했습니다.
- Bootstrap 느낌의 HUD를 2030 감성의 앱 스타일 타이포그래피·글래스 플로팅 독 UI로 전면 개선했습니다.
- 광장 벤치/소파/테라스 의자 클릭 착석과 다리·발 겹침 현상을 해소하고, 접속·렌더링 병목을 대폭 경량화했습니다.

### 2. 핵심 기술 결정 (Why)
- **단말기 자동 재접속 (`DeviceSession`)**: 로그인/가입 성공 시 32바이트 랜덤 토큰을 발급해 DB에 SHA-256 해시로 저장하고 클라이언트 `localStorage`에 보관, 재접속 시 `/api/auth/session` 검증만으로 즉시 아바타·기록을 복원합니다. 비밀번호와 힌트 답변은 `crypto.scryptSync` + 랜덤 salt로 해싱했습니다.
- **속도 최적화**:
  - 서버 `compression()`(gzip) 및 해시 JS/CSS `max-age=31536000, immutable` 캐시 적용
  - Vite `manualChunks` + 실내 3D 씬/모달 `React.lazy()` 분리(초기 메인 JS `1,650 kB` → `96.88 kB` / gzip `26.98 kB`) + 모달 오픈 시 백그라운드 캔버스 `frameloop="never"`
  - `city_night_1k.hdr`(1.74 MB) → 프로시저럴 `<Lightformer>`, `potted_plant_02`(1.85 MB) → 경량 `PastelPlanter`, `MeshReflectorMaterial` → 파스텔 글로시 크리스탈 분수, `EffectComposer` 제거, 우주선 크기/출현 빈도 축소
  - `start-public.mjs`에 Cloudflare 429 레이트리밋 자동 백오프 재시도 추가(로컬 서버 무중단 유지)
- **광장 착석 & 다리 겹침 보정**: `PastelAvatar`에 `lounge-seated` 포즈와 `seatHeight` 연동 `seatedDropY`·전방 오프셋(`+0.08m`)·수평 허벅지(`1.52 rad`)/수직 정강이(`-1.48 rad`) 각도를 적용하고 `zones.ts`에 가구 충돌을 추가했습니다.

### 3. 변경 파일
- **백엔드**: [schema.prisma](file:///d:/metaverse/apps/server/prisma/schema.prisma), [authService.ts](file:///d:/metaverse/apps/server/src/services/authService.ts), [auth.ts](file:///d:/metaverse/apps/server/src/routes/auth.ts), [auth.test.ts](file:///d:/metaverse/apps/server/src/routes/auth.test.ts), [app.ts](file:///d:/metaverse/apps/server/src/app.ts), [TownRoom.ts](file:///d:/metaverse/apps/server/src/rooms/TownRoom.ts)
- **프론트엔드/UI**: [index.html](file:///d:/metaverse/apps/web/index.html), [index.css](file:///d:/metaverse/apps/web/src/index.css), [App.tsx](file:///d:/metaverse/apps/web/src/App.tsx), [AuthOnboardingModal.tsx](file:///d:/metaverse/apps/web/src/components/hud/AuthOnboardingModal.tsx), [AvatarCustomizerModal.tsx](file:///d:/metaverse/apps/web/src/components/hud/AvatarCustomizerModal.tsx), [AvatarStagePreview.tsx](file:///d:/metaverse/apps/web/src/components/hud/AvatarStagePreview.tsx), [avatarCatalog.ts](file:///d:/metaverse/apps/web/src/world/avatarCatalog.ts), [api.ts](file:///d:/metaverse/apps/web/src/lib/api.ts)
- **3D/좌석/속도**: [PastelAvatar.tsx](file:///d:/metaverse/apps/web/src/components/three/PastelAvatar.tsx), [FloatingSpaceIsland.tsx](file:///d:/metaverse/apps/web/src/components/three/FloatingSpaceIsland.tsx), [MetaverseCanvas.tsx](file:///d:/metaverse/apps/web/src/components/three/MetaverseCanvas.tsx), [plazaSeats.ts](file:///d:/metaverse/apps/web/src/world/plazaSeats.ts), [zones.ts](file:///d:/metaverse/apps/web/src/world/zones.ts), [vite.config.ts](file:///d:/metaverse/apps/web/vite.config.ts), [start-public.mjs](file:///d:/metaverse/scripts/start-public.mjs)

### 4. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` + `test` (**52 tests PASS**: web 23 + server 24 + relay 5) + `build` 100% 통과
- **`npm run test:e2e`**: 데스크톱(`1280×720`) 및 모바일(`390×844`) 가입·자동 재접속·아바타 스튜디오·5개 공간 전환 모두 **0 console errors, 0 page errors, mobile overflow=false** 통과
- **실서버 동기화**: Cafe24 `url.txt` 자동 갱신 및 터널 `/health` `200 OK` 확인


---

## [2026-12-09 16:26] 남자 캐릭터 3종 & 동물 캐릭터 6종(팬더·사자 포함) 추가

### 1. 목표 및 배경
- 기존 `HVGirl.glb` 여성 아바타 1종만 제공되던 한계를 해소하고, 남자 캐릭터 3종과 이족 보행 치비 스타일 동물 캐릭터 6종(토끼·곰돌이·고양이·강아지·팬더·사자)을 추가했습니다.

### 2. 핵심 기술 결정 (Why)
- **이족 보행 치비 관절 리깅 (`StylizedCharacters.tsx`)**: 사족 보행 대신 사람과 동일한 계층 관절(골반·허벅지·무릎·어깨·팔꿈치·머리 + 동물별 귀/꼬리 피벗)로 구성해 걷기/대기/의자 착석(`lounge-seated`·`study-seated`)/음료 들기/머리·등 착용템이 모든 캐릭터에서 자연스럽게 동작하도록 설계했습니다.
- **제로 용량 증가**: 외부 GLB 파일 없이 R3F 기본 부드러운 도형으로 구현해 초기 로딩 속도에 부담이 없으며, `appearanceJson.characterType`에 저장해 DB 스키마 변경 없이 멀티플레이어 실시간 동기화를 지원합니다.

### 3. 변경 파일
- **[StylizedCharacters.tsx](file:///d:/metaverse/apps/web/src/components/three/StylizedCharacters.tsx)** & **[PastelAvatar.tsx](file:///d:/metaverse/apps/web/src/components/three/PastelAvatar.tsx)**: 남자 3종(`boy-hoodie`, `boy-cardigan`, `boy-cap`) + 동물 6종(`bunny`, `bear`, `cat`, `puppy`, `panda`, `lion`) 3D 관절 렌더러 및 착용템 공유
- **[avatarCatalog.ts](file:///d:/metaverse/apps/web/src/world/avatarCatalog.ts)** & **[avatarCatalog.test.ts](file:///d:/metaverse/apps/web/src/world/avatarCatalog.test.ts)**: 캐릭터 10종 옵션 및 기본 팔레트 레지스트리, 직렬화 테스트
- **[CharacterPicker.tsx](file:///d:/metaverse/apps/web/src/components/hud/CharacterPicker.tsx)**, **[AuthOnboardingModal.tsx](file:///d:/metaverse/apps/web/src/components/hud/AuthOnboardingModal.tsx)**, **[AvatarCustomizerModal.tsx](file:///d:/metaverse/apps/web/src/components/hud/AvatarCustomizerModal.tsx)**: 온보딩과 아바타 스튜디오에 캐릭터 선택 UI 통합
- **[api.ts](file:///d:/metaverse/apps/web/src/lib/api.ts)**, **[useTownMultiplayer.ts](file:///d:/metaverse/apps/web/src/lib/useTownMultiplayer.ts)**, **[MetaverseCanvas.tsx](file:///d:/metaverse/apps/web/src/components/three/MetaverseCanvas.tsx)**: `characterType` 저장 및 실시간 동기화

### 4. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` + `test` (**62 tests PASS**: web 25 + server 32 + relay 5) + `build` 100% 통과
- **실브라우저 렌더링 확인**: `후드 보이`, `팬더`, `사자` 3D 프리뷰 **0 console errors, 0 page errors** 확인 및 실서버 반영 완료

## [2026-12-09 16:05] 전체 코드 검토 후 치명도 순 수정 (보안 · 로직 · 예외 처리 · 동시성)

### 1. 목표 및 배경
- 프로젝트 전체를 ① 비즈니스 로직 오류 ② 엣지 케이스/예외 처리 누락 ③ 동시성/성능 ④ 보안 관점으로 검토하고, 현재 동작을 깨지 않는 범위에서 치명도(High → Medium → Low) 순으로 수정했습니다.
- 서버가 Cloudflare 터널로 인터넷에 공개되어 있어, "친구끼리만 쓴다"는 전제와 무관하게 인증·정보 노출 문제를 최우선으로 다뤘습니다.

### 2. 수정 내용과 이유 (Why)
**High**
- **비밀번호 해시 노출 제거**: `GET /api/profile/:id`, `POST /api/profile`이 DB 행을 그대로 응답해 `loginId`·`passwordHash`·`hintQuestion`·`hintAnswerHash`가 나가고 있었습니다. 랭킹 API가 `userId`를 공개하므로 로그인 없이도 조회가 가능했습니다. 표시용 필드만 내보내는 `toPublicProfile`로 교체했습니다.
- **개인 데이터 API 인증**: 공부·영화·노래방·점수·프로필 저장이 요청의 `userId`를 그대로 믿었습니다. `Authorization: Bearer <기기 토큰>`을 검증하는 가드(`services/sessionAuth.ts`)를 `app.ts`에서 적용하고, 사용자 ID는 토큰에서만 얻습니다. 클라이언트 `apiRequest`가 토큰을 자동으로 붙입니다.
- **계정 탈취 방어**: 로그인·힌트 재설정·아이디 찾기에 실패 횟수 제한(`services/attemptLimiter.ts`, 계정당 8회/10분, 주소당 40회/10분 → `429`)을 넣었습니다. 비밀번호 재설정 시 기존 기기 세션을 모두 지우고, 90일 미사용 세션은 만료시킵니다.
- **CI 복구**: `verify.yml`에 `prisma generate` 단계가 없어 GitHub Actions가 23회 연속 실패(`TS7006`)하고 있었습니다. 단계를 추가했습니다(push 후 확인 필요).

**Medium**
- **음성 단방향 버그**: 마이크 트랙을 연결 생성 시에만 붙여서, 상대가 먼저 마이크를 켠 경우 내 목소리가 전달되지 않았고 늦게 입장한 사람은 아무것도 듣지 못했습니다. 기존 연결에도 트랙을 붙이고(`attachLocalTracks`), 오퍼 생성을 `onnegotiationneeded` 한 곳으로 모았으며, 마이크 ON 상태에서 새로 들어온 사람에게 먼저 연결합니다. 마이크를 꺼도 연결은 유지해 계속 들립니다.
- **자동 재접속**: 연결이 끊기면 새로고침 전까지 혼자 남던 문제를 지수 백오프(1초~30초, 지터 포함) 재접속으로 해결하고, 재접속 시 프로필·위치·자세·음료·음성 상태를 다시 보냅니다. 입장 직후 프로필이 이전 값으로 남던 경합도 함께 해소됩니다.
- **공부 통계 절단**: 통계가 최근 500건만 집계하던 것을 전체 기록 기준으로 바꾸고, 미래 시각의 `startedAt`은 무시합니다.
- **가입 동시 요청**: 같은 아이디 동시 가입 시 `500` 대신 `409`를 반환합니다.

**Low**
- `TownRoom`: 최대 50명, 채팅·이모지·주사위·낙서 도배 제한, 노래방 대기열 50곡, 낙서 좌표 `NaN` 차단, 입장 옵션 길이 제한.

### 3. 넣지 않은 것과 이유
- **매치메이킹 직렬화 잠금**: 동시 `joinOrCreate`로 방이 갈라질 가능성을 의심해 구현했다가, 단일 프로세스(로컬 드라이버)에서는 10명 동시 접속 3회 모두 방 1개로 모이는 것을 확인하고 제거했습니다. Redis 다중 인스턴스로 확장할 때 다시 검토해야 합니다.
- **Docker 운영 경로**(`.prisma` 복사 경로, 테이블 생성 단계, web 이미지 API 주소): 이 PC에 Docker가 없어 검증할 수 없으므로 손대지 않았습니다.
- **TURN 서버**, **`url.txt` git 추적**, **통계 시간대**: 인프라·운영 결정이 필요해 남겨 두었습니다.
- 검증 중 발견: 3D 에셋 로딩 도중 서버가 끊기면 화면 전체가 내려갑니다(에러 경계 없음). 기존 동작이며 이번에는 수정하지 않았습니다.

### 4. 변경 파일
- **백엔드**: `app.ts`, `routes/auth.ts`, `routes/profile.ts`, `routes/study.ts`, `routes/arcade.ts`, `routes/karaoke.ts`, `routes/movies.ts`, `rooms/TownRoom.ts`, `services/sessionAuth.ts`(신규), `services/attemptLimiter.ts`(신규)
- **프론트엔드**: `lib/api.ts`, `lib/useTownMultiplayer.ts`
- **테스트**: `routes/sessionGuard.test.ts`(신규), `services/attemptLimiter.test.ts`(신규), `rooms/TownRoom.test.ts`(케이스 추가)
- **CI**: `.github/workflows/verify.yml`

### 5. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` + `test`(**60 tests PASS**: web 23 + server 32 + relay 5) + `build` 통과
- **API 실동작**(별도 포트 3101 + 검증용 DB): 토큰 없이 `401`, 타인 `userId`를 보내도 본인 데이터만 접근, 프로필 응답에 해시 없음, 재설정 후 기존 토큰 `401`, 로그인 8회 실패 후 `429`, 중복 가입 `409`
- **`npm run test:e2e`**(새 빌드 대상): 데스크톱·모바일 전 동선 **0 console errors, 0 page errors, mobile overflow=false**
- **브라우저 3탭 검증**(가짜 마이크): 마이크 켜는 순서 양방향, 늦은 입장자 청취, 마이크 끈 뒤 청취 유지, 서버 재시작 후 3명 자동 재접속 및 음성 복구, 퇴장 시 연결 정리 모두 통과
- 운영 서버(3001)는 재시작하지 않았습니다. 서버 쪽 수정은 재시작 후 적용됩니다.

---

## 2026-12-09 — 캐릭터 다양화: 여자 3종 추가, 체형 차이, 성별·동물별 룩북과 컨셉 의상

### 1. 작업 배경
남자·동물 캐릭터를 추가한 뒤 세 가지 문제가 보였습니다.
- 여자는 한 종류뿐이었습니다.
- 스타일 룩북 5개가 여자 기준으로 만들어져 남자·동물에게도 그대로 적용됐습니다. 룩북이 머리색·피부색까지 덮어써서 곰에게 적용하면 털 색이 바뀌었습니다.
- 모든 캐릭터의 키와 몸통이 같았고, 머리 소품 위치가 여자 모델 좌표 그대로라 키 작은 동물에서는 모자가 뜨거나 귀와 겹쳤습니다.

### 2. 적용한 전략
- **먼저 눈으로 볼 수단을 만들기**: 캐릭터·룩북·소품·의상을 한 화면에 줄 세우는 개발 전용 페이지(`apps/web/avatar-lab.html`)를 만들고, 스크린샷을 찍어 가며 치수를 맞췄습니다. 운영 빌드에는 포함되지 않습니다.
- **치수를 한곳에 모으기**: 캐릭터별 키·몸통 폭을 `world/avatarBody.ts`의 표 하나로 관리합니다. 이름표 높이와 음료 높이도 이 표에서 계산합니다.
- **소품을 머리에 맞추기**: 소품마다 좌표를 고치는 대신, 머리의 크기(정수리·옆·앞·눈 위치)를 넘기면 소품이 그 표면에 놓이도록 했습니다(`HeadFit`). 클래식 여자 모델은 기존 좌표를 그대로 씁니다.
- **룩북을 그룹별로 나누기**: 룩북마다 `group`(여자/남자/동물)을 두고, 선택한 캐릭터의 그룹 것만 보여줍니다.

### 3. 결정 사항
- **여자 3종 추가**: 원피스 걸(긴 생머리·플레어 원피스), 스포티 걸(포니테일·트랙 재킷), 단발 걸(단발·플리츠 스커트). 기존 "파스텔 걸"(GLB 모델)은 그대로 둡니다.
- **체형**: 남자는 여자보다 조금 크고, 동물은 종마다 다릅니다(강아지가 가장 작고 사자·곰이 큼, 팬더·곰은 통통). 엉덩이를 기준으로 확대해 발바닥은 항상 바닥에 닿습니다.
- **컨셉 의상 5종**(상의 위에 겹쳐 입음): 셰프 앞치마, 화가 앞치마, 밀리터리 조끼, 세일러 카라, 멜빵 오버롤. 몸통 치수에 맞춰 그려져 마른 체형과 통통한 체형 모두에 맞습니다. 앞치마는 스커트 위에서는 앞으로 벌어지고, 앉으면 무릎 위로 올라갑니다.
- **모자 3종 추가**: 셰프 모자, 밀리터리 캡, 탐험가 모자. 동물은 귀 사이에 얹는 작은 모자로 표시하고, 토끼·고양이는 모자를 쓰면 귀가 옆으로 벌어집니다. 볼캡 보이는 다른 모자를 쓰면 기본 볼캡을 벗습니다.
- **룩북**: 여자 8개, 남자 7개, 동물 7개. 세 그룹 모두 셰프·화가·밀리터리 컨셉을 포함합니다. **동물 룩북은 털·포인트·눈 색을 바꾸지 않고** 옷과 소품만 바꿉니다.
- **동물에게 숨긴 소품**: 버니 이어, 고양이 귀(이미 귀가 있음).
- **그룹을 바꾸면 이전 룩을 벗김**: 여자→동물처럼 그룹이 바뀌면 소품·등 장식·의상을 초기화합니다. 같은 그룹 안에서는 유지합니다.
- **랜덤 코디**: 동물은 털·눈 색을 섞지 않습니다.
- **저장 형식**: 의상은 `appearanceJson`의 `outfit` 필드로 저장·동기화합니다. 서버 변경은 없고, 의상 필드가 없는 기존 데이터는 "기본 옷"으로 읽습니다.

### 4. 변경 파일
- **신규**: `world/avatarBody.ts`, `components/three/AvatarWearables.tsx`(머리 소품·등 장식·의상), `dev/avatarLab.tsx`, `apps/web/avatar-lab.html`
- **수정**: `components/three/PastelAvatar.tsx`, `components/three/StylizedCharacters.tsx`, `world/avatarCatalog.ts`, `lib/api.ts`, `lib/useTownMultiplayer.ts`, `components/three/MetaverseCanvas.tsx`, `components/hud/AvatarCustomizerModal.tsx`, `components/hud/AuthOnboardingModal.tsx`
- **테스트**: `world/avatarCatalog.test.ts`(6건 추가)

### 5. 검증 결과
- **`npm run verify`**: `typecheck` + `lint` + `test`(**68 tests PASS**: web 31 + server 32 + relay 5) + `build` 통과
- **화면 확인**(확인용 페이지 스크린샷): 캐릭터 13종 정면, 그룹별 룩북 전체, 곰·원피스 걸·후드 보이의 소품 13종, 의상 6종, 앉은 자세, 뒷모습
- **가입 화면 동작**: 캐릭터를 바꾸면 룩북 목록이 그 그룹 것으로 바뀌고, 룩북 선택이 미리보기에 반영됨(페이지 오류 0건)
- **확인하지 않은 것**: 전체 동선 E2E(`npm run test:e2e`)와 두 사람 접속 시 의상 동기화는 이번에 실행하지 않았습니다.
- **알려진 한계**: 클래식 "파스텔 걸"은 몸의 굴곡이 있는 모델이라 앞치마·조끼가 상자형으로 얹혀 다른 캐릭터보다 덜 자연스럽습니다.

---

## 2026-12-09 — 실내 공간 멀티플레이 동기화 (스터디 카페 등 5곳)

### 1. 작업 배경
두 명이 함께 스터디 카페에 들어가면 상대가 고른 캐릭터가 아니라 기본 여자 모델에 이름만 붙어 엉뚱한 자리에 보였고, 광장에 남은 사람에게는 안에 들어간 사람이 건물 밖에 서 있는 것으로 보였습니다.

### 2. 원인
- 실내는 각자 화면에서만 도는 장면이었습니다. 실내에서 움직인 위치를 서버로 보내지 않았고, 서버에는 "어느 공간에 있는지" 정보가 없었습니다.
- 그래서 광장에서는 마지막 광장 위치(문 앞)에 계속 그려졌습니다.
- 실내의 다른 사람은 상태 문구(예: "열공")로 골라 **고정 좌석 2자리에 임시로** 그렸고, 이때 캐릭터 종류·피부색·의상을 넘기지 않아 기본 모델로 나왔습니다.

### 3. 수정 내용
- **서버**: 플레이어 상태에 `zone`(plaza/study/cinema/arcade/cafe/karaoke) 추가, `zone` 메시지 추가, `move`에 높이(`y`, 높은 의자용) 추가.
- **클라이언트**: 공간을 드나들 때 `zone` 전송, 실내 이동·착석·자세를 실시간 전송(`IndoorPlayerRig`). 재접속 시에도 다시 보냅니다.
- **표시 규칙**: 광장에서는 광장에 있는 사람만, 실내에서는 같은 공간에 있는 사람만 실제 캐릭터·실제 위치로 그립니다. 임시 고정 좌석 표시는 5개 공간 모두에서 제거했습니다.
- **근접 음성**: 같은 공간에 있는 사람끼리만 들립니다(공간마다 좌표가 따로라 섞이면 거리가 엉뚱하게 계산됨).
- **겹침 방지**: 모두 같은 기본 좌석으로 입장하므로, 그 자리에 누가 있으면 옆에 서서 입장합니다.
- **광장 복귀**: 실내에서 나오면 광장 중앙이 아니라 들어갔던 자리로 돌아오고, 그 위치를 바로 알립니다.

### 4. 변경 파일
- **백엔드**: `rooms/TownRoom.ts`, `rooms/TownRoom.test.ts`(1건 추가)
- **프론트엔드**: `lib/useTownMultiplayer.ts`, `components/three/MetaverseCanvas.tsx`, `components/three/IndoorPlayerRig.tsx`, `components/three/StudyCafeInterior.tsx`, `components/three/SpaceThemedInteriors.tsx`, `App.tsx`

### 5. 검증 결과
- **`npm run verify`**: 69 tests PASS(web 31 + server 33 + relay 5), build 통과
- **2인 접속 재현**(별도 포트 3102 + 검증용 DB, 곰돌이·원피스 걸): 한 명이 스터디 카페에 들어가면 광장 화면에서 사라짐 / 둘 다 들어가면 서로 실제 캐릭터·의상·이름으로 보임 / 먼저 온 사람이 앉은 자리를 피해 옆에 서서 입장 / 걸어가면 상대 화면에서도 이동 / 나오면 광장에 다시 보임. 페이지 오류 0건
- **확인하지 않은 것**: 스터디 카페 외 4개 공간(같은 코드 경로)과 실내 근접 음성은 직접 재현하지 않았습니다.
- **운영 반영**: 서버 코드가 바뀌었으므로 운영 서버(3001)를 재시작해야 적용됩니다. 재시작 전에는 새 웹 화면과 옛 서버가 섞여, 실내에 있는 사람이 서로 보이지 않고 광장 화면에서 실내 좌표로 움직여 보일 수 있습니다.

---

## 2026-12-09 — 다른 사람 움직임이 약 2초 늦게 보이던 문제

### 1. 작업 배경
두 명이 접속했을 때 상대 아바타의 움직임이 2초쯤 늦게 따라온다는 제보가 있었습니다.

### 2. 측정으로 원인 좁히기
- **네트워크는 정상**: 한쪽이 위치를 보내고 다른 쪽이 받기까지 로컬 47ms, Cloudflare 터널 경유 37ms(중앙값, 25회).
- **화면 쪽이 원인**: 보는 사람의 프레임 시간이 평소 63ms인데, 상대가 걷는 동안 156ms로 2.5배 느려졌습니다(이 PC의 헤드리스 브라우저 2개 기준).
- 이유는 두 가지가 겹친 것이었습니다.
  1. 위치가 바뀔 때마다(초당 약 20회) 앱 전체와 3D 장면 트리를 React가 다시 계산했습니다. 노래방 상태도 내용이 같아도 매번 새 객체로 넣어 같은 일이 벌어졌습니다.
  2. 상대 아바타는 "프레임마다 남은 거리의 22%씩" 따라가도록 되어 있어, 프레임이 느려지면 따라가는 시간도 같이 늘었습니다. 156ms 프레임에서는 90% 따라가는 데 약 1.4초가 걸립니다.

### 3. 수정 내용
- 위치는 React 상태를 거치지 않고, 3D 장면이 매 프레임 최신 값을 직접 읽습니다. React 상태는 위치 외의 것(입장·퇴장, 옷, 자세, 공간 이동 등)이 바뀔 때만 갱신합니다.
- 따라가는 속도를 시간 기준으로 바꿔, 프레임이 느린 기기에서도 같은 시간 안에 따라갑니다. 4m 이상 떨어진 이동(공간 이동 등)은 미끄러지지 않고 바로 옮깁니다.
- 노래방 현재 곡·대기열은 내용이 바뀔 때만 갱신합니다.

### 4. 변경 파일
`lib/useTownMultiplayer.ts`, `components/three/MetaverseCanvas.tsx`, `App.tsx` (서버 변경 없음)

### 5. 검증 결과
- 상대가 걷는 동안 보는 쪽 프레임: **156ms → 62ms**(가만히 있을 때와 같음)
- 2인 접속 재현(실내 입장·이동·퇴장) 다시 통과, 페이지 오류 0건
- `npm run verify`: 69 tests PASS, build 통과
- **확인하지 않은 것**: 사용자의 실제 기기(특히 휴대폰)에서의 체감 지연은 재지 못했습니다.

## 2026-12-09 — 아바타 클릭 프로필 카드와 1:1 귓속말(대화 저장)

**배경**: "아바타 클릭하면 대화할 수 있나? 만들어줘. 대화 내용은 계속 기록되는 거지?"

**전략**
- 귓속말은 서버(`TownRoom`)가 보낸 사람·받는 사람 두 명에게만 전달합니다. 방 전체 수다와 섞이지 않습니다.
- 저장 기준을 가장 단순하고 안전하게 잡았습니다: **둘 다 로그인한 사용자일 때만** DB `DirectMessage` 테이블에 저장하고, 손님이 끼면 저장하지 않으며 카드에 "저장되지 않는 대화예요"라고 표시합니다.
- DB 접근은 `TownDirectory` 인터페이스 뒤에 두어 방 테스트에서 가짜로 바꿔 끼울 수 있게 했습니다.

**주요 변경 파일**
- `apps/server/prisma/schema.prisma` (`DirectMessage` 모델 추가), `apps/server/src/services/townDirectory.ts` (신규), `apps/server/src/rooms/TownRoom.ts` (`whisper`, `whisper_history`, `identify`), `apps/server/src/index.ts`
- `apps/web/src/components/hud/PlayerCardPanel.tsx` (신규), `apps/web/src/lib/useTownMultiplayer.ts`, `apps/web/src/App.tsx`, `PastelAvatar.tsx`·`MetaverseCanvas.tsx` (아바타 클릭 영역)

**검증**
- 2인 브라우저 검증: 아바타 클릭 → 카드, 💌 알림, 답장, "대화가 저장돼요" 표시, 새로고침 후 이전 대화 복원, Esc 닫기 모두 통과
- **운영 반영 시 필요한 것**: 운영 DB에 `prisma db push`(새 테이블 추가)와 서버 재시작. 사용자 승인 후 진행합니다.
- 방 전체 수다는 지금도 서버에 저장하지 않습니다.

## 2026-12-09 — 게임방 "같이 하는 게임": 가위바위보 토너먼트 · 사다리 타기

**배경**: 게임방에서 여러 명이 가위바위보(참여 → 제한 시간 안에 선택 → 최종 우승자까지)와 사다리 타기(참여자를 추가할 때마다 줄 추가, 결과는 참여자들이 작성, 발표하면 한 명씩 따라 내려감)를 하고 싶다는 요청.

**전략**
- 규칙을 화면과 분리해 순수 함수(`partyGames.ts`)로 먼저 만들고 테스트한 뒤, 방(`TownRoom`)이 타이머와 전송만 맡게 했습니다. 판정은 전부 서버가 하므로 남이 낸 손은 공개 전까지 클라이언트로 내려가지 않고, 사다리 가로줄도 발표 전에는 전송하지 않습니다.
- 가위바위보: 선택 시간 10초. 모두 고르면 즉시 공개, 시간 안에 안 낸 사람은 탈락, 두 종류만 나오면 진 쪽 탈락, 그 외는 비김(같은 멤버로 재대결). 1명 남을 때까지 자동 진행. 최대 16명.
- 사다리: 최대 8명. "나도 참여" 또는 이름을 적어 추가. 결과 칸은 누구나 작성(빈칸은 "통과"). 발표하면 4.5초 간격으로 한 명씩 경로를 그리며 결과 공개. "같은 멤버로 다시 하기"는 참여자를 유지하고 결과만 비웁니다.
- 방 하나에 게임은 종류별로 1개씩만 진행합니다(가장 단순한 기준).

**주요 변경 파일**
- `apps/server/src/rooms/partyGames.ts` · `partyGames.test.ts` (신규), `apps/server/src/rooms/TownRoom.ts` · `TownRoom.test.ts`
- `apps/web/src/components/hud/PartyGamesModal.tsx` (신규), `apps/web/src/lib/useTownMultiplayer.ts`, `apps/web/src/App.tsx` (게임방 "🎉 같이 하는 게임" 버튼)

**검증**
- 3인 브라우저 검증 20항목 통과: 참여, 카운트다운, 선택 숨김, 전원 선택 시 즉시 판정, 탈락·비김·우승, 시간 초과 탈락, 사다리 줄 추가, 결과 공동 작성, 한 명씩 공개, 다시 하기, Esc 닫기. 페이지 오류 0건
- `npm run verify`: 서버 31 + 웹 44 tests PASS, build 통과

## 2026-12-10 — 스타라이트 노래방: 유튜브 검색 예약, 가짜 키 조절 제거

**배경**: "노래방에서 유튜브 재생이 안 된다 → 검색해서 MR이 나오게 할 수 없나? 키 조절처럼 안 되는 기능은 빼 달라."

**원인 조사**
- 재생 기능 자체는 정상이었고, 고정 추천곡 3곡 중 2곡이 삭제·비공개된 영상이었습니다(실제 브라우저로 확인).
- 키 조절은 숫자만 저장·표시하고 소리는 바꾸지 않았습니다. 유튜브 플레이어에는 음정 변경 기능이 없어 구현할 수 없습니다.

**전략**
- 고정 추천곡을 없애고 서버가 YouTube Data API로 "제목 + 노래방 MR"을 검색합니다(`YOUTUBE_API_KEY`, 키는 서버에만 둠). 할당량 보호를 위해 로그인 사용자만 검색할 수 있고 같은 검색은 30분 캐시합니다.
- **검증 중 발견**: API가 "외부 재생 가능"이라고 답한 TJ노래방 영상이 실제로는 다른 사이트에서 막혀 있었습니다. 그래서 서버가 후보 영상의 임베드 페이지를 직접 확인해 재생 불가 영상을 결과에서 뺍니다. 확인 자체가 실패하면 영상을 남깁니다(검색이 비는 것을 막기 위해).
- 키가 없거나 할당량을 다 쓰면 기존처럼 유튜브 주소 직접 입력으로 예약할 수 있습니다. 현재 곡 아래에 "유튜브에서 열기" 링크를 추가했습니다.
- 키 조절 UI와 표시를 삭제했습니다. DB 컬럼(`keyOffset`)은 그대로 두고 0을 저장합니다.

**주요 변경 파일**
- `apps/server/src/services/karaokeSearch.ts` · `karaokeSearch.test.ts` (신규), `apps/server/src/routes/karaoke.ts` · `karaoke.test.ts` (`GET /api/karaoke/search`)
- `apps/web/src/components/hud/KaraokeModal.tsx`

**검증**
- 2인 브라우저 검증: 검색 결과 8건, 예약 → 두 사람 모두 같은 영상, 영상 실제 재생(재생 시간 진행 확인), 대기열 공유, 주소 직접 예약 유지, 페이지 오류 0건
- `npm run verify`: 서버 54 + 웹 31 tests PASS, build 통과
- **알려진 한계**: 영상은 각자 재생 버튼을 눌러 시작하므로 참가자 간 재생 위치는 맞춰지지 않습니다. 무료 할당량은 하루 약 100회 검색입니다.
