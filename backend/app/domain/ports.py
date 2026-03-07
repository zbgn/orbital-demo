from collections.abc import AsyncIterator
from pathlib import Path
from typing import Protocol

from app.application.commands import AgentRunCommand
from app.domain.artifacts import Artifact, ArtifactKind
from app.domain.events import AgentEvent
from app.domain.run import RunContext


class AgentGateway(Protocol):
    def run(self, request: AgentRunCommand, ctx: RunContext) -> AsyncIterator[AgentEvent]: ...


class ArtifactRepository(Protocol):
    async def register_inline(
        self,
        *,
        kind: ArtifactKind,
        title: str,
        mime_type: str,
        inline_data: dict | list | str,
        source_tool: str,
    ) -> Artifact: ...

    async def register_url(
        self,
        *,
        kind: ArtifactKind,
        title: str,
        mime_type: str,
        url: str,
        inline_data: dict | list | str | None = None,
        source_tool: str,
    ) -> Artifact: ...

    async def register_generated_file(
        self,
        *,
        kind: ArtifactKind,
        title: str,
        mime_type: str,
        file_path: Path,
        inline_data: dict | list | str | None = None,
        source_tool: str,
    ) -> Artifact: ...

    async def get(self, artifact_id: str) -> Artifact | None: ...

    async def get_file_path(self, artifact_id: str) -> Path | None: ...


class ReplayStore(Protocol):
    async def setup(self) -> None: ...

    async def save_event(self, event: AgentEvent) -> None: ...

    async def load_run(self, run_id: str) -> list[AgentEvent]: ...
