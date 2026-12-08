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
