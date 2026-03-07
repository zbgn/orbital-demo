import asyncio
from pathlib import Path

from app.domain.events import AGENT_EVENT_ADAPTER, AgentEvent


class ReplayService:
    """
    Development replay service:
    - save event streams to NDJSON by run_id
    - reload streams for local debugging and UI replay
    """

    def __init__(self, *, enabled: bool, root_dir: Path) -> None:
        self._enabled = enabled
        self._root_dir = root_dir

    async def setup(self) -> None:
        if not self._enabled:
            return
        await asyncio.to_thread(self._root_dir.mkdir, parents=True, exist_ok=True)

    async def save_event(self, event: AgentEvent) -> None:
        if not self._enabled:
            return
        file_path = self._root_dir / f"{event.run_id}.ndjson"
        line = event.model_dump_json() + "\n"
        await asyncio.to_thread(self._append_line, file_path, line)

    async def load_run(self, run_id: str) -> list[AgentEvent]:
        if not self._enabled:
            return []
        file_path = self._root_dir / f"{run_id}.ndjson"
        if not file_path.exists():
            return []
        lines = await asyncio.to_thread(file_path.read_text, "utf-8")
        events: list[AgentEvent] = []
        for raw in lines.splitlines():
            if not raw.strip():
                continue
            events.append(AGENT_EVENT_ADAPTER.validate_json(raw))
        return events

    @staticmethod
    def _append_line(file_path: Path, line: str) -> None:
        with file_path.open("a", encoding="utf-8") as f:
            f.write(line)
