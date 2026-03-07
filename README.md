# Orbital Demo

Full-stack data analyst agent with real-time streaming.

You ask a question, the backend streams thinking/tool events over SSE, and the frontend renders trace + artifacts (tables/plots) as they arrive.

## Quick start

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`

## Useful commands

```bash
make install
make lint
make typecheck
make test
make docker-up
make docker-down
```

## Codebase map

- `backend/app/main.py`: composition root (FastAPI + wiring)
- `backend/app/api/`: HTTP routes and SSE endpoint (`POST /agent/run`)
- `backend/app/streaming/`: stream lifecycle helpers
- `backend/app/domain/`: core models/contracts
- `backend/app/application/`: run orchestration use cases
- `backend/app/services/` and `backend/app/agent/`: infrastructure adapters
- `frontend/app/page.tsx`: main UI entry
- `frontend/components/agent/`: chat, trace, and artifact UI blocks
- `frontend/hooks/use-agent-stream.ts`: live stream lifecycle
- `frontend/lib/agent/events.ts`: protocol validation/parsing
- `frontend/lib/agent/reducer.ts`: event-log driven UI state
- `protocol/events.md`: source of truth for event contract (`v1`)

## Design choices

- SSE over WebSockets: stream is server-to-client only, so SSE keeps transport simple and reliable.
- Typed event protocol: backend and frontend share a versioned contract (`v1`) to keep rendering deterministic.
- Artifact-first UI: tables/plots/files are explicit artifacts, not embedded blobs, which makes replay and rendering cleaner.

## Notes

- Architecture is intentionally hexagonal-ish on the backend so domain/use cases stay decoupled from transport.
- Artifacts are first-class (`table`, `plot`, `file`) and can be replayed from saved event streams in dev.