from datetime import UTC, datetime
from enum import StrEnum
from typing import Annotated, Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from app.domain.artifacts import Artifact


class EventType(StrEnum):
    THINKING_START = "thinking_start"
    THINKING_DELTA = "thinking_delta"
    THINKING_END = "thinking_end"
    TOOL_CALL_START = "tool_call_start"
    TOOL_CALL_RESULT = "tool_call_result"
    ARTIFACT_TABLE = "artifact_table"
    ARTIFACT_PLOT = "artifact_plot"
    FINAL_ANSWER = "final_answer"
    ERROR = "error"


class ThinkingStartPayload(BaseModel):
    message: str | None = None


class ThinkingDeltaPayload(BaseModel):
    text: str


class ThinkingEndPayload(BaseModel):
    summary: str | None = None


class ToolCallStartPayload(BaseModel):
    tool_name: str
    arguments: dict[str, object]


class ToolCallResultPayload(BaseModel):
    tool_name: str
    success: bool
    output: dict[str, object] | list[object] | str | None = None


class ArtifactPayload(BaseModel):
    artifact: Artifact


class FinalAnswerPayload(BaseModel):
    answer: str
    artifact_ids: list[str] = Field(default_factory=list)


class ErrorPayload(BaseModel):
    message: str
    code: str | None = None
    retryable: bool = False


class BaseEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    protocol_version: Literal["v1"] = "v1"
    event_id: str = Field(default_factory=lambda: uuid4().hex)
    run_id: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))
    type: EventType


class ThinkingStartEvent(BaseEvent):
    type: Literal[EventType.THINKING_START] = EventType.THINKING_START
    payload: ThinkingStartPayload


class ThinkingDeltaEvent(BaseEvent):
    type: Literal[EventType.THINKING_DELTA] = EventType.THINKING_DELTA
    payload: ThinkingDeltaPayload


class ThinkingEndEvent(BaseEvent):
    type: Literal[EventType.THINKING_END] = EventType.THINKING_END
    payload: ThinkingEndPayload


class ToolCallStartEvent(BaseEvent):
    type: Literal[EventType.TOOL_CALL_START] = EventType.TOOL_CALL_START
    payload: ToolCallStartPayload


class ToolCallResultEvent(BaseEvent):
    type: Literal[EventType.TOOL_CALL_RESULT] = EventType.TOOL_CALL_RESULT
    payload: ToolCallResultPayload


class ArtifactTableEvent(BaseEvent):
    type: Literal[EventType.ARTIFACT_TABLE] = EventType.ARTIFACT_TABLE
    payload: ArtifactPayload


class ArtifactPlotEvent(BaseEvent):
    type: Literal[EventType.ARTIFACT_PLOT] = EventType.ARTIFACT_PLOT
    payload: ArtifactPayload


class FinalAnswerEvent(BaseEvent):
    type: Literal[EventType.FINAL_ANSWER] = EventType.FINAL_ANSWER
    payload: FinalAnswerPayload


class ErrorEvent(BaseEvent):
    type: Literal[EventType.ERROR] = EventType.ERROR
    payload: ErrorPayload


AgentEvent = Annotated[
    ThinkingStartEvent
    | ThinkingDeltaEvent
    | ThinkingEndEvent
    | ToolCallStartEvent
    | ToolCallResultEvent
    | ArtifactTableEvent
    | ArtifactPlotEvent
    | FinalAnswerEvent
    | ErrorEvent,
    Field(discriminator="type"),
]

AGENT_EVENT_ADAPTER = TypeAdapter(AgentEvent)


def make_error_event(run_id: str, message: str, code: str | None = None) -> ErrorEvent:
    return ErrorEvent(run_id=run_id, payload=ErrorPayload(message=message, code=code))
