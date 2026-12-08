---
name: dev-journal
description: >-
  Document every milestone, prompt strategy, technical decision, and verification result in
  docs/DEV_LOG.md and docs/decision-log.tsv so the developer can learn and review how the AI built the project.
---

# Dev Journal Skill

개발자가 AI 자율 개발 과정을 학습하고 복기할 수 있도록 **전 과정을 투명하게 기록**하는 스킬입니다.

## 기록 대상 파일
1. `docs/decision-log.tsv` (한눈에 보는 의사결정 로그 — TSV 형식)
   - 컬럼: `timestamp	issue	phase	action	outcome	summary`
2. `docs/DEV_LOG.md` (사람이 읽기 좋은 상세 개발 일지 — Markdown)

## `docs/DEV_LOG.md` 엔트리 작성 템플릿
새 단계/이슈를 마칠 때마다 아래 형식으로 상단 또는 하단에 시간순으로 추가합니다:

```markdown
## [YYYY-MM-DD HH:MM] Step/Issue 제목
- **목표**: 무엇을 만들었는가
- **사용한 스킬/프롬프트 전략**: 어떤 규칙(`AGENTS.md`)과 스킬(`.agents/skills/*`)이 어떻게 작동했는가
- **핵심 기술 결정 (Why)**: 왜 이 라이브러리/구조/패턴을 선택했는가
- **변경 파일**: 생성/수정된 주요 경로
- **검증 결과**: `npm run verify` 결과 (typecheck / lint / test / build)
- **개발자 복기 포인트**: AI 자율 개발에서 눈여겨볼 점이나 다음 지시 팁
```
