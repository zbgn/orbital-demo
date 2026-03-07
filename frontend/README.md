# Orbital Frontend

Next.js App Router frontend for real-time AI agent trace rendering.

## Run

```bash
npm install
npm run dev
```

Default app URL: `http://localhost:3000`

Backend base URL is configured with:

- `NEXT_PUBLIC_AGENT_API_BASE_URL` (defaults to `http://localhost:8000`)

## Stream Flow

Live run flow:

1. UI submits prompt from `components/agent/prompt-box.tsx`
2. `hooks/use-agent-stream.ts` starts a run and creates `AbortController`
3. `lib/agent/api.ts` sends `POST /agent/run` and consumes SSE frames
4. Every parsed event is dispatched to the reducer
5. UI blocks re-render progressively from reducer state

Cancellation behavior:

- Starting a new run aborts the previous stream first
- Cancel button aborts current stream and transitions run state to `cancelled`

## Reducer + Event Log Architecture

Source of truth is the event log:

- Runtime protocol validation: `lib/agent/events.ts` (zod discriminated union)
- Event parser: `parseAgentEvent`
- State derivation: `lib/agent/reducer.ts`

`AgentRunState` is derived from `events` and includes:

- run lifecycle status
- thinking trace
- tool call timeline
- artifacts
- final answer
- error state

This keeps protocol handling cohesive and avoids scattered mutable UI state.

## Replay Mode Hook Point

Replay integration lives in `hooks/use-replay-stream.ts`.

- `startReplay(events, options)` replays saved event sequences
- It reuses the same reducer and state shape as live streaming
- Swap between live/replay by changing which hook powers `AgentChat`

## Artifact Rendering

Artifacts are first-class trace blocks:

- `components/agent/table-artifact.tsx`
- `components/agent/plot-artifact.tsx`

Table normalization (`lib/agent/types.ts`) supports both backend payload forms:

- array of records
- `{ columns, rows }` where rows can be arrays or objects

Plot rendering uses Plotly JSON (`react-plotly.js`) and does not rely on unsafe HTML rendering.

Artifact files are served through the frontend API proxy route:

- `GET /api/artifact-file?url=<encoded-backend-artifact-url>`
- The route proxies to backend artifact storage using `AGENT_API_INTERNAL_BASE_URL`
- UI components use this proxy for CSV preview fetches, plot iframe URLs, and file download links

## Key Paths

- `app/page.tsx` entry
- `components/agent/*` trace UI
- `hooks/use-agent-stream.ts` live stream lifecycle
- `hooks/use-replay-stream.ts` replay lifecycle
- `lib/agent/events.ts` protocol schemas + parser
- `lib/agent/reducer.ts` event-log state adapter
- `lib/agent/api.ts` streaming transport
