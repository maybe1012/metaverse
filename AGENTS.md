# MellowTown 프로젝트 AI 에이전트 규칙 (`AGENTS.md`)

이 저장소에서 작업하는 모든 AI 에이전트는 아래 규칙을 준수합니다.

## 1. 프로젝트 정체성 & 아트 디렉션
- **컨셉**: 파스텔 코지(Pastel Cozy) 감성의 예쁘고 아기자기한 웹 3D 메타버스 (`React Three Fiber` + `Colyseus` + `PostgreSQL` + `Redis`).
- **UI/3D 스타일**:
  - 날카로운 원색이나 어두운 사이버펑크 톤을 피하고, 크림(`#FFF7F0`), 딸기우유(`#FF9EBB`), 민트(`#9BE3C8`), 라벤더(`#C9B6F2`), 코코아(`#4A3B32`) 팔레트를 사용합니다.
  - 3D 오브젝트는 `RoundedBox`, `Capsule`, `Sphere`, `Cylinder` 등 부드러운 형태를 우선합니다.
  - UI 모달/HUD는 둥근 모서리(`rounded-3xl`), 부드러운 그림자, 반투명 유리 느낌으로 통일합니다.

## 2. 자율 개발 원칙 (Never Block on the Human & Verify First)
1. **설계서 우선 확인**: 구현 전 반드시 `docs/00_MASTER_DESIGN.md`와 `docs/ISSUES.md`에서 대상 이슈의 **완료 조건(Finish Condition)**을 확인합니다.
2. **모호성 처리**: 완료 조건이 명시되지 않은 요구사항은 임의로 큰 방향을 바꾸지 말고 사용자에게 질문하거나, 자율 루프 중이라면 가장 안전하고 단순한 기준을 `docs/decision-log.tsv`에 기록합니다.
3. **안전 경계**:
   - 되돌릴 수 있는 작업(코드 작성, 테스트 추가, 로컬 `npm run verify`, 브랜치 커밋)은 확인을 기다리지 말고 끝까지 진행합니다.
   - 되돌리기 어려운 작업(`git push --force`, 프로덕션 DB 초기화/삭제, 외부 배포)은 사용자 승인 없이 실행하지 않습니다.
4. **신뢰 검증 게이트 (`npm run verify`)**:
   - 작업 완료를 보고하기 전 반드시 `npm run verify` (`typecheck` + `lint` + `test` + `build`)를 실행해 **100% 통과**해야 합니다.
   - 기존 테스트를 삭제하거나 `skip` 처리해 통과시키는 행위를 금지합니다.

## 3. 개발 과정 기록 의무 (사용자 학습용 투명 기록)
- 의미 있는 기능 구현이나 아키텍처 결정을 내릴 때마다:
  1. `docs/decision-log.tsv`에 한 줄 요약을 남깁니다.
  2. `docs/DEV_LOG.md`에 **작업 배경, 적용한 스킬/프롬프트 전략, 주요 변경 파일, 검증 결과**를 한국어로 정리해 사용자가 AI 개발 과정을 복기할 수 있게 합니다.
