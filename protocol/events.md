# Event Protocol (v1)

This document is the source of truth for backend/frontend event contracts used by the run stream (`POST /agent/run`, SSE).

## Transport

- Endpoint: `POST /agent/run`
- Response media type: `text/event-stream`
- SSE event name: `message`
- Each SSE `data:` line contains one JSON event object.

## Base Event Shape

Every event MUST include:

```json
{
  "protocol_version": "v1",
  "event_id": "string",
  "run_id": "string",
  "timestamp": "RFC3339 datetime",
  "type": "event_type",
  "payload": {}
}
```

Field definitions:

- `protocol_version`: currently fixed to `"v1"`
- `event_id`: unique event identifier
- `run_id`: identifier shared by all events in a run
- `timestamp`: event emission time (`UTC` in backend)
- `type`: discriminator for payload shape
- `payload`: type-specific object

## Event Types

### `thinking_start`

```json
{
  "type": "thinking_start",
  "payload": {
    "message": "optional string or null"
  }
}
```

### `thinking_delta`

```json
{
  "type": "thinking_delta",
  "payload": {
    "text": "string"
  }
}
```

### `thinking_end`

```json
{
  "type": "thinking_end",
  "payload": {
    "summary": "optional string or null"
  }
}
```

### `tool_call_start`

```json
{
  "type": "tool_call_start",
  "payload": {
    "tool_name": "string",
    "arguments": {}
  }
}
```

- `arguments` is an object (`dict[str, object]`).

### `tool_call_result`

```json
{
  "type": "tool_call_result",
  "payload": {
    "tool_name": "string",
    "success": true,
    "output": "optional: object | array | string | null"
  }
}
```

### `artifact_table` / `artifact_plot`

```json
{
  "type": "artifact_table",
  "payload": {
    "artifact": {
      "artifact_id": "string",
      "kind": "table | plot | file",
      "title": "string",
      "mime_type": "string",
      "url": "string or null",
      "inline_data": "object | array | string | null",
      "source_tool": "string",
      "created_at": "RFC3339 datetime"
    }
  }
}
```

Notes:

- `artifact_plot` uses the same payload shape with `type: "artifact_plot"`.
- Even though event types are `artifact_table` / `artifact_plot`, the embedded `artifact.kind` is still authoritative for artifact semantics.

### `final_answer`

```json
{
  "type": "final_answer",
  "payload": {
    "answer": "string",
    "artifact_ids": ["string"]
  }
}
```

### `error`

```json
{
  "type": "error",
  "payload": {
    "message": "string",
    "code": "optional string or null",
    "retryable": false
  }
}
```

## Lifecycle Expectations

Typical successful run lifecycle:

1. `thinking_start`
2. zero or more `thinking_delta`
3. optional tool phase:
   - `tool_call_start`
   - `tool_call_result`
   - optional artifact events (`artifact_table`, `artifact_plot`)
4. `thinking_end`
5. `final_answer`

Error lifecycle:

- An `error` event can be emitted when the run fails.
- If `error` is emitted, `final_answer` is not guaranteed.

Ordering guarantees:

- Events are emitted in-order per run.
- Events from different runs must not share the same `run_id`.

## Versioning Policy

- `protocol_version` is explicit in every event.
- Current version: `v1`.
- Backward-compatible additions in `v1`:
  - adding new optional fields to existing payloads
  - adding new event types (consumers should ignore unknown types if configured to be forward-compatible)
- Breaking changes require a new protocol version (`v2`), with side-by-side transition support during migration.

## Compatibility Contract (Backend/Frontend)

- Backend emits the canonical shape defined in `backend/app/domain/events.py`.
- Frontend consumes the same discriminated event union in `frontend/lib/agent/events.ts`.
- Any protocol changes must update both files and this document in the same PR.

## Examples

See concrete streams:

- `protocol/examples/simple-run.ndjson`
- `protocol/examples/tool-run.ndjson`
- `protocol/examples/artifact-run.ndjson`
