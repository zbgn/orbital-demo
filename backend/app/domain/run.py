import asyncio
from dataclasses import dataclass
from datetime import UTC, datetime


@dataclass(slots=True)
class RunContext:
    run_id: str
    cancel_event: asyncio.Event
    started_at: datetime


def new_run_context(run_id: str) -> RunContext:
    return RunContext(
        run_id=run_id,
        cancel_event=asyncio.Event(),
        started_at=datetime.now(UTC),
    )
