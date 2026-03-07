import json
from collections.abc import Mapping

import pytest
from app.config import get_settings
from app.main import app
from fastapi.testclient import TestClient


@pytest.fixture(autouse=True)
def _test_safety_defaults(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("APP_REPLAY_DIR", str(tmp_path / "replay"))
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("OLLAMA_API_KEY", raising=False)

    get_settings.cache_clear()
    try:
        yield
    finally:
        get_settings.cache_clear()


def _parse_sse_events(raw_text: str) -> list[dict[str, object]]:
    events: list[dict[str, object]] = []
    for chunk in raw_text.split("\n\n"):
        chunk = chunk.strip()
        if not chunk:
            continue
        data_lines = [
            line[len("data: ") :] for line in chunk.splitlines() if line.startswith("data: ")
        ]
        if not data_lines:
            continue
        events.append(json.loads("\n".join(data_lines)))
    return events


def _run_streaming_agent_call(
    client: TestClient, question: str
) -> tuple[int, Mapping[str, str], list[dict[str, object]]]:
    with client.stream("POST", "/agent/run", json={"question": question}) as response:
        raw_text = "".join(response.iter_text())
        headers = response.headers
        status_code = response.status_code

    return status_code, headers, _parse_sse_events(raw_text)


def test_health() -> None:
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}


def test_version() -> None:
    with TestClient(app) as client:
        response = client.get("/version")
        assert response.status_code == 200
        body = response.json()
        assert body["protocol_version"] == "v1"
        assert "version" in body


def test_agent_run_streams_required_event_types() -> None:
    with TestClient(app) as client:
        status_code, headers, events = _run_streaming_agent_call(client, "Summarize sales trends")

        assert status_code == 200
        assert headers["content-type"].startswith("text/event-stream")
        assert events, "Expected at least one SSE event"

        event_types = [event["type"] for event in events]

        assert "thinking_start" in event_types
        assert "thinking_end" in event_types
        assert "tool_call_start" in event_types
        assert "tool_call_result" in event_types
        assert "final_answer" in event_types

        assert any(t in event_types for t in ("artifact_table", "artifact_plot"))


def test_agent_run_event_protocol_shape() -> None:
    with TestClient(app) as client:
        _, _, events = _run_streaming_agent_call(client, "Show revenue by segment")

        required_keys = {"protocol_version", "event_id", "run_id", "timestamp", "type", "payload"}
        assert events, "Expected streamed events"

        for event in events:
            assert required_keys.issubset(event.keys())
            assert event["protocol_version"] == "v1"


def test_replay_load_run_contains_saved_events() -> None:
    with TestClient(app) as client:
        _, _, events = _run_streaming_agent_call(client, "Need replayable output")
        assert events

        run_id = str(events[0]["run_id"])
        replay_service = app.state.replay_service
        loaded = client.portal.call(replay_service.load_run, run_id)
        assert len(loaded) >= len(events)
