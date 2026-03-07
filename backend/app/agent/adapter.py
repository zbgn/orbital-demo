import asyncio
import importlib
import json
import os
import sys
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any
from urllib.parse import quote

from dotenv import load_dotenv

from app.agent.dataset_loader import load_datasets
from app.agent.trace_mapper import (
    extract_thinking_segments,
    extract_visualize_artifact,
    normalize_tool_args,
    to_thinking_deltas,
)
from app.application.commands import AgentRunCommand
from app.config import Settings
from app.domain.artifacts import ArtifactKind
from app.domain.events import (
    AgentEvent,
    ArtifactPayload,
    ArtifactPlotEvent,
    ArtifactTableEvent,
    FinalAnswerEvent,
    FinalAnswerPayload,
    ThinkingDeltaEvent,
    ThinkingDeltaPayload,
    ThinkingEndEvent,
    ThinkingEndPayload,
    ThinkingStartEvent,
    ThinkingStartPayload,
    ToolCallResultEvent,
    ToolCallResultPayload,
    ToolCallStartEvent,
    ToolCallStartPayload,
)
from app.domain.ports import ArtifactRepository
from app.domain.run import RunContext


class AgentAdapter:
    """Adapter boundary for integrating the existing PydanticAI agent.

    Security policy (baseline for this case):
    - Only static artifacts under `APP_OUTPUT_DIR` are exposed as URL artifacts.
    - Output paths are canonicalized and must resolve inside `APP_OUTPUT_DIR`.
    - Plot artifacts are served as `.html` and table artifacts as `.csv`.

    Execution sandbox policy (current limits):
    - Tool code execution remains delegated to the legacy CLI `visualize` tool.
    - No OS-level sandbox is implemented in this take-home backend.
    - This adapter limits exposure by refusing artifacts outside output policy.
    """

    def __init__(self, artifact_service: ArtifactRepository, settings: Settings) -> None:
        self._artifact_service = artifact_service
        self._settings = settings
        self._repo_root = Path(__file__).resolve().parents[3]

        # Ensure root-level modules (`agent/`) can be imported from backend runtime.
        repo_root_str = str(self._repo_root)
        if repo_root_str not in sys.path:
            sys.path.insert(0, repo_root_str)
        load_dotenv(self._repo_root / ".env", override=False)

    async def run(self, request: AgentRunCommand, ctx: RunContext) -> AsyncIterator[AgentEvent]:
        if not self._has_agent_credentials():
            async for event in self._fallback_run(request, ctx):
                yield event
            return

        datasets, dataset_info = await asyncio.to_thread(load_datasets, self._settings.data_dir)
        if not datasets:
            async for event in self._fallback_run(request, ctx):
                yield event
            return

        try:
            from pydantic_ai.messages import (
                ModelRequest,
                ModelResponse,
                TextPart,
                ToolCallPart,
                ToolReturnPart,
            )
        except Exception:
            async for event in self._fallback_run(request, ctx):
                yield event
            return

        try:
            agent_module = importlib.import_module("agent.agent")
            context_module = importlib.import_module("agent.context")
            create_agent = agent_module.create_agent
            agent_context_cls = context_module.AgentContext
        except Exception:
            async for event in self._fallback_run(request, ctx):
                yield event
            return

        yield ThinkingStartEvent(
            run_id=ctx.run_id, payload=ThinkingStartPayload(message="Starting")
        )

        if ctx.cancel_event.is_set():
            return

        runtime_context = agent_context_cls(datasets=datasets, dataset_info=dataset_info)
        agent = create_agent(dataset_info)
        result = await agent.run(request.question, deps=runtime_context)

        artifact_ids: list[str] = []
        emitted_any_thinking = False

        for msg in result.all_messages():
            if ctx.cancel_event.is_set():
                return

            if isinstance(msg, ModelResponse):
                for part in msg.parts:
                    if isinstance(part, TextPart):
                        thoughts, _ = extract_thinking_segments(part.content)
                        for thought in to_thinking_deltas(thoughts):
                            emitted_any_thinking = True
                            yield ThinkingDeltaEvent(
                                run_id=ctx.run_id,
                                payload=ThinkingDeltaPayload(text=thought),
                            )
                    elif isinstance(part, ToolCallPart):
                        yield ToolCallStartEvent(
                            run_id=ctx.run_id,
                            payload=ToolCallStartPayload(
                                tool_name=part.tool_name,
                                arguments=normalize_tool_args(part.args),
                            ),
                        )
            elif isinstance(msg, ModelRequest):
                for part in msg.parts:
                    if not isinstance(part, ToolReturnPart):
                        continue

                    output_text = str(part.content)
                    is_success = not output_text.lower().startswith("error")
                    yield ToolCallResultEvent(
                        run_id=ctx.run_id,
                        payload=ToolCallResultPayload(
                            tool_name=part.tool_name,
                            success=is_success,
                            output={"text": output_text},
                        ),
                    )

                    if part.tool_name != "visualize":
                        continue

                    hint = extract_visualize_artifact(output_text)
                    if hint is None:
                        continue

                    try:
                        artifact = await self._register_output_artifact(hint)
                    except ValueError:
                        # Invalid or unsafe artifact path: skip artifact emission.
                        continue

                    artifact_ids.append(artifact.artifact_id)

                    if artifact.kind == ArtifactKind.TABLE:
                        yield ArtifactTableEvent(
                            run_id=ctx.run_id,
                            payload=ArtifactPayload(artifact=artifact),
                        )
                    elif artifact.kind == ArtifactKind.PLOT:
                        yield ArtifactPlotEvent(
                            run_id=ctx.run_id,
                            payload=ArtifactPayload(artifact=artifact),
                        )

        answer_thinking, clean_answer = extract_thinking_segments(result.output)
        for thought in to_thinking_deltas(answer_thinking):
            emitted_any_thinking = True
            yield ThinkingDeltaEvent(run_id=ctx.run_id, payload=ThinkingDeltaPayload(text=thought))

        yield ThinkingEndEvent(
            run_id=ctx.run_id,
            payload=ThinkingEndPayload(
                summary="Reasoning complete" if emitted_any_thinking else None
            ),
        )
        yield FinalAnswerEvent(
            run_id=ctx.run_id,
            payload=FinalAnswerPayload(
                answer=clean_answer or result.output, artifact_ids=artifact_ids
            ),
        )

        # TODO(security): validate artifact payloads before emitting to clients.
        # TODO(security): enforce frontend-safe rendering policy for chart HTML.

    async def _register_output_artifact(self, hint: Any):
        output_root = self._settings.output_dir.resolve()
        joined = self._resolve_output_path(str(hint.relative_output_path).strip())
        try:
            rel_under_output = joined.relative_to(output_root)
        except ValueError as exc:
            msg = "Artifact path is outside APP_OUTPUT_DIR."
            raise ValueError(msg) from exc

        if not joined.is_file():
            msg = "Artifact file does not exist or is not a regular file."
            raise ValueError(msg)

        kind = ArtifactKind.PLOT if hint.kind == "plot" else ArtifactKind.TABLE
        expected_suffix = ".html" if kind == ArtifactKind.PLOT else ".csv"
        expected_mime = "text/html" if kind == ArtifactKind.PLOT else "text/csv"

        if joined.suffix.lower() != expected_suffix:
            msg = f"Unexpected artifact extension for {kind}: {joined.suffix}"
            raise ValueError(msg)

        if hint.mime_type != expected_mime:
            msg = f"Unexpected artifact mime_type for {kind}: {hint.mime_type}"
            raise ValueError(msg)

        rel_url = quote(rel_under_output.as_posix(), safe="/")
        url = f"/output/{rel_url}"
        inline_data = await self._load_plotly_inline_data(hint)

        return await self._artifact_service.register_url(
            kind=kind,
            title=hint.title,
            mime_type=expected_mime,
            url=url,
            inline_data=inline_data,
            source_tool="visualize",
        )

    async def _load_plotly_inline_data(self, hint: Any) -> dict[str, object] | None:
        if hint.kind != "plot":
            return None

        json_path = getattr(hint, "relative_plotly_json_path", None)
        if not json_path:
            return None

        output_root = self._settings.output_dir.resolve()
        resolved = self._resolve_output_path(str(json_path).strip())
        try:
            resolved.relative_to(output_root)
        except ValueError:
            return None

        if not resolved.is_file() or resolved.suffix.lower() != ".json":
            return None

        if resolved.stat().st_size > 2_000_000:
            return None

        try:
            raw = await asyncio.to_thread(resolved.read_text, "utf-8")
            parsed = json.loads(raw)
        except (OSError, ValueError, json.JSONDecodeError):
            return None

        if not isinstance(parsed, dict):
            return None

        return parsed

    def _resolve_output_path(self, raw_path: str) -> Path:
        path = Path(raw_path)
        return path.resolve() if path.is_absolute() else (self._repo_root / path).resolve()

    @staticmethod
    def _has_agent_credentials() -> bool:
        return bool(
            os.getenv("ANTHROPIC_API_KEY")
            or os.getenv("OPENAI_API_KEY")
            or os.getenv("OLLAMA_API_KEY")
        )

    async def _fallback_run(
        self, request: AgentRunCommand, ctx: RunContext
    ) -> AsyncIterator[AgentEvent]:
        yield ThinkingStartEvent(
            run_id=ctx.run_id, payload=ThinkingStartPayload(message="Starting")
        )

        for token in ["Analyzing question... ", "Selecting tools... ", "Preparing response..."]:
            if ctx.cancel_event.is_set():
                return
            await asyncio.sleep(0.15)
            yield ThinkingDeltaEvent(run_id=ctx.run_id, payload=ThinkingDeltaPayload(text=token))

        yield ToolCallStartEvent(
            run_id=ctx.run_id,
            payload=ToolCallStartPayload(
                tool_name="query_data", arguments={"question": request.question}
            ),
        )
        await asyncio.sleep(0.2)
        yield ToolCallResultEvent(
            run_id=ctx.run_id,
            payload=ToolCallResultPayload(
                tool_name="query_data",
                success=True,
                output={"rows": 3, "columns": ["segment", "revenue"]},
            ),
        )

        table = await self._artifact_service.register_inline(
            kind=ArtifactKind.TABLE,
            title="Revenue by Segment",
            mime_type="application/json",
            inline_data={
                "columns": ["segment", "revenue"],
                "rows": [["SMB", 120000], ["Mid-market", 240000], ["Enterprise", 500000]],
            },
            source_tool="query_data",
        )
        yield ArtifactTableEvent(run_id=ctx.run_id, payload=ArtifactPayload(artifact=table))

        plot = await self._artifact_service.register_inline(
            kind=ArtifactKind.PLOT,
            title="Revenue Bar Chart",
            mime_type="application/vnd.plotly+json",
            inline_data={"data": [], "layout": {"title": "Revenue by Segment"}},
            source_tool="visualize",
        )
        yield ArtifactPlotEvent(run_id=ctx.run_id, payload=ArtifactPayload(artifact=plot))

        yield ThinkingEndEvent(
            run_id=ctx.run_id, payload=ThinkingEndPayload(summary="Reasoning complete")
        )

        yield FinalAnswerEvent(
            run_id=ctx.run_id,
            payload=FinalAnswerPayload(
                answer="Enterprise leads revenue in this sample output.",
                artifact_ids=[table.artifact_id, plot.artifact_id],
            ),
        )
