---
name: qa-testing-agents
description: Run the multi-agent QA pipeline (E2E/perf runner, visual screenshot critic, and security/static invariant auditor) for ATELIER VERGER.
---

# ATELIER VERGER — QA Testing Agents

Three specialized QA agents cover build/E2E gates, visual pixel inspection, and static/security invariants.

## Agent Roster

| Agent | Role | Owned Scope | Blocking Gate |
|---|---|---|---|
| `qa-e2e-runner` | Build, Typecheck & Playwright E2E Runner | `tests/e2e.spec.ts`, `tests/edge-cases.spec.ts`, `.antigravity/audit-report.md` | `npx tsc --noEmit`, `npm run build`, 48/48 Playwright tests pass (`1440x900`, `1280x720`, `390x844`), CLS `< 0.05`, 0 console/WebGL errors |
| `qa-visual-critic` | Rendered Screenshot & Layout Inspector | `tests/visual-audit.spec.ts`, `.antigravity/screenshots/*`, `.antigravity/audit-report.md` | Captures `/` and `/product/[slug]` screenshots across 3 viewports and inspects via `read_file` for framing, H1 split-layer occlusion, glass highlights, and mobile overflow |
| `qa-security-auditor` | Security & Architecture Invariant Auditor | Read-only audit across `src/` | Runs Snyk SAST (`snyk_code_scan`), checks zero `new THREE.*` or `setState` inside `useFrame`, `ssr: false` dynamic WebGL load, disposal, and `@media (hover: hover) and (pointer: fine)` cursor gating |

## Standard Verification Commands

```powershell
npx tsc --noEmit
npm run build
npx playwright test --reporter=list
```
