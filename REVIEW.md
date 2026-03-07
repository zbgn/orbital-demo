# REVIEW

Last updated: 2026-03-07
Reviewer: Staff Engineer (architecture + production readiness)

## Project Summary

This repository now delivers a complete web adaptation of the original CLI agent with:
- FastAPI SSE streaming backend and typed event protocol
- Next.js frontend with event-log-driven progressive trace rendering
- Table and Plotly artifact rendering in UI
- Replay persistence in dev
- Dockerized local environment and CI checks for backend/frontend/docker builds

Current state: functionally complete for the case scope, with a few production-hardening and repository-hygiene risks still open.

## Architecture Overview

The architecture is clean and scalable for a startup-grade v1:
- `backend/app/domain`: event/artifact/run contracts and ports
- `backend/app/application`: lifecycle orchestration (`RunAgentUseCase`)
- `backend/app/agent` + `backend/app/services`: integration adapters and infrastructure services
- `backend/app/api` + `backend/app/streaming`: transport adapter layer (HTTP + SSE)
- `frontend/lib/agent`: protocol schemas/parser, stream client, reducer, view-model mapping
- `frontend/components/agent`: reusable trace blocks (thinking, tools, artifacts, final answer, prompt)

Assessment: strong separation of concerns with clear boundaries between protocol, orchestration, and presentation.

## Acceptance Checklist

Legend: completed = implemented and evidenced in code; partial = scaffolded/incomplete; missing = absent.

### 1) Repository structure
- [x] `backend` present and clearly structured (completed)
- [x] `frontend` present and clearly structured (completed)
- [x] `protocol` present with docs and examples (completed)
- [x] DevOps/CI configuration present (`docker-compose.yml`, `.github/workflows/*`) (completed)
- [x] Clear module boundaries, especially backend layering (completed)
- [ ] Minimal unnecessary files (partial): root-level dependency artifacts/noise risk is high (`node_modules/` appears in repo working tree and should not be tracked at root).

### 2) Event protocol
- [x] Versioned base fields exist in runtime events (`protocol_version`, `event_id`, `run_id`, `timestamp`, `type`, `payload`) (completed)
- [x] Required event types implemented (completed)
- [x] `protocol/events.md` exists and documents contract, lifecycle, and versioning policy (completed)
- [x] Backend/frontend consistency is strong: backend discriminated union + frontend zod discriminated union parser (completed)

### 3) Backend quality
- [x] FastAPI backend present (`backend/app/main.py`, `backend/app/api/routes.py`) (completed)
- [x] SSE streaming implemented (`backend/app/streaming/sse.py`) (completed)
- [x] Typed event models + discriminated union (`backend/app/domain/events.py`) (completed)
- [x] Agent adapter layer cleanly isolates legacy CLI integration (`backend/app/agent/adapter.py`) (completed)
- [x] Run lifecycle + cancellation implemented (`backend/app/application/run_agent.py`) (completed)
- [x] Disconnect-triggered cancellation wiring present (completed)
- [x] Artifact logic isolated (`backend/app/services/artifact_service.py`) (completed)
- [x] Replay service implemented for dev (`backend/app/services/replay_service.py`) (completed)
- [x] Tooling present and wired (`uv`, `ruff`, `ty`) with CI enforcement (completed)
- [x] Security regression tests for artifact URL/path controls exist (`backend/tests/test_security.py`) (completed)
- [ ] Execution sandboxing is not implemented (partial): policy documented, guardrails added, but no OS/container isolation of generated code path.

### 4) Frontend architecture
- [x] Next.js architecture present (`frontend/app`) (completed)
- [x] shadcn/ui component usage present (completed)
- [x] Event stream consumption implemented (`frontend/lib/agent/api.ts`) (completed)
- [x] Typed event model + runtime validation via zod (`frontend/lib/agent/events.ts`) (completed)
- [x] State derived from event log via reducer (`frontend/lib/agent/reducer.ts`) (completed)
- [x] Reusable trace components present (completed)
- [x] Progressive rendering includes interactive plot rendering via Plotly (`frontend/components/agent/plot-artifact.tsx`) (completed)
- [x] Table normalization supports both array-of-records and `{ columns, rows }` payload forms (`frontend/lib/agent/types.ts`) (completed)

### 5) DevOps
- [x] Backend and frontend Dockerfiles present, multi-stage, and non-root in prod (completed)
- [x] `docker-compose.yml` orchestrates backend/frontend with health dependency (completed)
- [x] `.env.example` present (completed)
- [x] CI workflows present (`ci.yml`, `docker-release.yml`) (completed)
- [x] CI validates lint/type/test/build and Docker builds (completed)

### 6) Developer experience
- [x] Root README explains setup and workflow (completed)
- [x] Makefile provides useful local commands (completed)
- [x] Frontend README now documents stream/reducer architecture and replay flow (completed)
- [x] Backend README now documents env vars, replay flow, and security policy baseline (completed)

### 7) Security considerations
- [x] Explicit safeguards for artifact exposure implemented and tested (URL/path normalization + local-only `/output` policy + mime/extension checks) (completed)
- [x] Security policy and current limits documented in backend README/adapter docstrings (completed)
- [ ] Full sandboxing of generated code execution remains missing (partial)
- [ ] Formal secret-management policy beyond env usage remains lightweight (partial)

## Strengths

- Contract maturity improved materially: `protocol/events.md` plus example NDJSON streams create a clear protocol governance baseline.
- Backend architecture remains a standout: domain/application/adapter boundaries are intentional and maintainable.
- Frontend now demonstrates stronger engineering rigor with zod runtime validation and event-log-centric state derivation.
- Artifact UX is now case-complete: interactive Plotly rendering and robust table payload normalization.
- Security posture moved from TODO-level to enforceable baseline controls with dedicated tests.
- CI and Docker setup are strong for a take-home and indicate production-oriented habits.

## Issues

1. Repository hygiene risk: root dependency artifacts.
- Root `.gitignore` does not protect against root `node_modules/` churn; large dependency artifacts appearing in git state can bloat PRs and degrade review quality.

2. Execution sandbox gap remains.
- Adapter-level guardrails protect artifact exposure, but generated code/tool execution is not isolated at OS/container policy level.

3. Security policy is still baseline, not enterprise-grade.
- No advanced content scanning, signed artifact chain, or hardened secret-management process documented.

## Improvements

1. Fix repo hygiene at root.
- Add/strengthen root `.gitignore` for `node_modules/` and platform metadata artifacts.

2. Add sandbox roadmap with staged controls.
- Define near-term controls (subprocess restrictions, readonly mounts, resource limits) and longer-term isolation strategy.

3. Add protocol conformance tests across backend/frontend boundaries.
- Introduce shared fixtures or contract tests that validate emitted events against documented protocol examples.

4. Expand security documentation for production posture.
- Add explicit secret handling, key rotation, and threat model assumptions.

## Final Evaluation

Overall verdict: **strong submission**.

Assessment against review goals:
- Functional completeness: **complete for case requirements**.
- Architecture cleanliness/scalability: **strong**.
- Production-mindedness: **good with meaningful baseline controls**, but sandboxing and repo hygiene need attention for production bar.
- Senior engineering judgment: **demonstrated** across protocol design, layering, and validation strategy.
- CTO technical review outcome: **would pass**, with follow-up actions on sandboxing depth and repository hygiene.

## Quality Gate Status

Current gate: **Pass (with minor risks)**

Open risks to close next:
- Root repository hygiene (`node_modules` and transient artifacts).
- Deeper sandbox/isolation controls for generated code execution.
