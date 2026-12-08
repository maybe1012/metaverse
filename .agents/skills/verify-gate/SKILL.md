---
name: verify-gate
description: >-
  Run the full verification gate (typecheck, lint, unit/integration tests, and production build)
  for MellowTown before completing any task or issue. Use whenever code, config, or schema files change.
---

# Verify Gate Skill

이 스킬은 영상 1(`c7Nt3q24PVY`)의 **"Earn the trust before the loop"** 원칙을 구현합니다.

## 실행 절차

1. 프로젝트 루트(`D:\dev\metaverse`)에서 통합 검증 명령을 실행합니다:
   ```bash
   npm run verify
   ```
2. `npm run verify`는 아래 4단계를 순차 실행합니다:
   - `typecheck`: `apps/web`과 `apps/server`의 TypeScript 타입 검사 (`tsc --noEmit`)
   - `lint`: ESLint 코드 품질 및 규칙 검사
   - `test`: Vitest 단위/통합 테스트 실행
   - `build`: 프로덕션 번들 빌드 확인
3. 어느 단계라도 실패하면:
   - 오류 로그를 분석해 원인을 수정합니다.
   - 테스트를 우회(`skip`)하거나 규칙을 끄는 대신 실제 원인을 고칩니다.
   - 다시 `npm run verify`를 실행해 모든 단계가 통과할 때까지 반복합니다.
4. 새 기능을 추가했다면, 해당 기능의 핵심 로직(예: 존 진입 판정, 공부 시간 계산, 추천 점수, 게임 콤보, 애창곡 집계)에 대한 **테스트를 최소 1개 이상 추가**한 뒤 `npm run verify`를 통과시킵니다.
