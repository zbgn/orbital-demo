# Backend

FastAPI backend scaffold for real-time AI agent streaming with Server-Sent Events (SSE).

## Run

```bash
uv sync
uv run uvicorn app.main:app --reload
```

## Endpoints

- `GET /health`
- `GET /version`
- `POST /agent/run` (SSE stream)
- `GET /artifacts/{artifact_id}/content` (serves generated file artifacts)

## Architecture (Hexagonal)

- `app/domain`: core models and ports (artifacts, events, run context, interfaces)
- `app/application`: use cases that orchestrate lifecycle (`RunAgentUseCase`)
- `app/agent` and `app/services`: infrastructure adapters implementing domain ports
- `app/api` and `app/streaming`: inbound interface adapters (HTTP + SSE)

Composition root:

- `app/main.py` wires concrete adapters into `RunAgentUseCase`
- `app/api/routes.py` maps HTTP schemas into application commands

## Notes

- Event protocol is versioned (`protocol_version: "v1"`).
- Agent run lifecycle supports cancellation and cleanup on disconnect.
- Replay service can persist event streams in development.
- Artifacts are modeled as first-class entities for table/plot/file outputs.

## Environment variables

- `APP_ENV` (`dev` by default)
- `APP_NAME` (`orbital-backend`)
- `APP_VERSION` (`0.1.0`)
- `APP_REPLAY_ENABLED` (`true` in dev)
- `APP_REPLAY_DIR` (`.replay`)
- `APP_DATA_DIR` (default: `<repo>/data`)
- `APP_OUTPUT_DIR` (default: `<repo>/output`)
- `APP_CORS_ALLOW_ORIGINS` (JSON array, default: `["http://localhost:3000", "http://127.0.0.1:3000"]`)
- `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / `OLLAMA_API_KEY` (at least one required to use provider-backed agent runs)
- `OLLAMA_BASE_URL` (optional, e.g. `http://localhost:11434` outside Docker, `http://host.docker.internal:11434` from Docker)

## Replay Debug Flow

When replay is enabled in `dev`, each run is saved as NDJSON:

- Path pattern: `${APP_REPLAY_DIR}/{run_id}.ndjson`
- Each line is one versioned event payload (`protocol_version = "v1"`)

Quick inspection examples:

```bash
# list saved runs
ls .replay

# view one run
cat .replay/<run_id>.ndjson
```

Programmatic load path is available via `ReplayService.load_run(run_id)`.

## Security Policy (Baseline)

This take-home backend implements baseline enforceable controls for artifacts:

- Path handling:
	- Artifact files must resolve inside `APP_OUTPUT_DIR`.
	- Absolute paths and traversal outside `APP_OUTPUT_DIR` are rejected.
	- Artifact must exist as a regular file before URL artifact emission.
- URL handling:
	- Only local path URLs under `/output/` are allowed.
	- External schemes/hosts are rejected.
	- Query strings/fragments and traversal-like paths are rejected.
- Plot/file serving assumptions:
	- Backend serves generated artifacts via API endpoint (`/artifacts/{artifact_id}/content`).
	- Current contract allows plot artifacts as `.html` (`text/html`) and table artifacts as `.csv` (`text/csv`).
	- Frontend rendering is assumed to treat plot/file artifacts as trusted output from local tool execution in this case environment.

## Execution Sandbox Policy And Current Limits

- Generated code execution is currently delegated to the legacy `visualize` tool path.
- No OS/container-level sandbox is implemented inside backend runtime for this case.
- Baseline mitigation implemented here focuses on limiting post-execution artifact exposure (path + URL policy).

Non-goals for this take-home scope:

- Full code sandboxing/isolation engine
- Malware/content scanning pipeline for generated files
- Multi-tenant trust boundaries and per-user filesystem isolation

## Demo Storage Note

For this demo, artifact metadata and file-path mappings are kept in memory and files are read from local disk on request.
For production, use a database/object-storage backed artifact registry (with retention, integrity checks, and per-tenant authorization).
