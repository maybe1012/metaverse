---
name: issue-autopilot
description: >-
  Autonomously implement a defined issue from docs/ISSUES.md end-to-end using an isolated
  branch/worktree, verify-gate checks, and decision/journal logging. Use when the user asks to
  work on an issue (e.g., "Issue #2 구현해줘" or autonomous /goal loop).
---

# Issue Autopilot Skill

영상 1(`c7Nt3q24PVY`)의 **Issue → Branch/Worktree → Implement → Verify → Log → Report** 파이프라인을 실행하는 스킬입니다.

## 사전 확인 (Start Checklist)
1. `docs/ISSUES.md`에서 목표 이슈의 **완료 조건(Finish Condition)**을 읽습니다.
2. `docs/00_MASTER_DESIGN.md`에서 관련 API·DB 스키마·3D/UI 스타일 규격을 확인합니다.
3. 현재 워킹 트리가 깨끗한지 확인하고, 이슈용 브랜치(예: `feat/issue-2-study-cafe`) 또는 `git worktree`를 사용합니다.

## 자율 구현 루프
1. **베이스라인 검증**: 구현 시작 전 `npm run verify`를 실행해 출발 상태가 정상인지 확인합니다.
2. **작은 단위 구현 (Small Increments)**:
   - DB/API 변경이 있으면 Prisma 스키마 및 서버 라우트·테스트부터 구현합니다.
   - 프론트엔드 3D 공간/HUD 모달을 파스텔 코지 스타일로 구현합니다.
   - 핵심 순수 로직에 대한 단위 테스트를 추가합니다.
3. **검증 게이트**: `verify-gate` 스킬 절차대로 `npm run verify`가 100% 통과할 때까지 수정·재검증합니다.
4. **이슈 상태 및 문서 업데이트**:
   - `docs/ISSUES.md`에서 해당 이슈 상태를 `[DONE]`으로 갱신합니다.
   - `dev-journal` 스킬 절차대로 `docs/decision-log.tsv`와 `docs/DEV_LOG.md`를 업데이트합니다.
5. **안전 규칙 (Never Block on the Human)**:
   - 되돌릴 수 있는 구현/테스트/로컬 커밋은 묻지 않고 끝까지 완수합니다.
   - 진짜 막혔을 때(예: 외부 API 키가 반드시 필요하거나 요구사항이 모순될 때)만 멈추고 정확한 사유를 보고합니다.
   - 기본 브랜치(`main`)에 사용자 확인 없이 강제 푸시하거나 덮어쓰지 않습니다.

## 완료 보고 형식
- 구현된 파일 목록 및 핵심 동작 요약
- `npm run verify` 실제 실행 결과(통과한 테스트 수 포함)
- `docs/decision-log.tsv`에 기록한 주요 의사결정
- 사용자가 브라우저/로컬에서 직접 확인하는 방법
