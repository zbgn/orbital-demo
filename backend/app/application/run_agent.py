import asyncio
from collections.abc import AsyncIterator
from dataclasses import dataclass
from uuid import uuid4

from app.application.commands import AgentRunCommand
from app.domain.events import AgentEvent, make_error_event
from app.domain.ports import AgentGateway, ReplayStore
from app.domain.run import new_run_context


@dataclass(slots=True)
class RunHandle:
    run_id: str
    cancel_event: asyncio.Event


@dataclass(slots=True)
class RunStream:
    run_id: str
    events: AsyncIterator[AgentEvent]


class RunAgentUseCase:
    """Application use case that owns run lifecycle and cancellation."""

    def __init__(self, *, agent_gateway: AgentGateway, replay_store: ReplayStore) -> None:
        self._agent_gateway = agent_gateway
        self._replay_store = replay_store
        self._runs: dict[str, RunHandle] = {}

    async def start_run(self, request: AgentRunCommand) -> RunStream:
        run_id = uuid4().hex
        ctx = new_run_context(run_id)
        self._runs[run_id] = RunHandle(run_id=run_id, cancel_event=ctx.cancel_event)

        async def event_gen() -> AsyncIterator[AgentEvent]:
            try:
                async for event in self._agent_gateway.run(request, ctx):
                    if ctx.cancel_event.is_set():
                        break
                    await self._replay_store.save_event(event)
                    yield event
            except Exception as exc:  # defensive boundary
                error = make_error_event(
                    run_id=run_id, message=str(exc), code="agent_runtime_error"
                )
                await self._replay_store.save_event(error)
                yield error
            finally:
                self._runs.pop(run_id, None)

        return RunStream(run_id=run_id, events=event_gen())

    async def cancel_run(self, run_id: str) -> None:
        handle = self._runs.get(run_id)
        if handle is None:
            return
        handle.cancel_event.set()
