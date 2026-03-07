"""Compatibility re-export for event protocol models.

Domain owns the protocol models; this module keeps existing imports stable.
"""

from app.domain import events as _events

EventType = _events.EventType
ThinkingStartPayload = _events.ThinkingStartPayload
ThinkingDeltaPayload = _events.ThinkingDeltaPayload
ThinkingEndPayload = _events.ThinkingEndPayload
ToolCallStartPayload = _events.ToolCallStartPayload
ToolCallResultPayload = _events.ToolCallResultPayload
ArtifactPayload = _events.ArtifactPayload
FinalAnswerPayload = _events.FinalAnswerPayload
ErrorPayload = _events.ErrorPayload
BaseEvent = _events.BaseEvent
ThinkingStartEvent = _events.ThinkingStartEvent
ThinkingDeltaEvent = _events.ThinkingDeltaEvent
ThinkingEndEvent = _events.ThinkingEndEvent
ToolCallStartEvent = _events.ToolCallStartEvent
ToolCallResultEvent = _events.ToolCallResultEvent
ArtifactTableEvent = _events.ArtifactTableEvent
ArtifactPlotEvent = _events.ArtifactPlotEvent
FinalAnswerEvent = _events.FinalAnswerEvent
ErrorEvent = _events.ErrorEvent
AgentEvent = _events.AgentEvent
AGENT_EVENT_ADAPTER = _events.AGENT_EVENT_ADAPTER
make_error_event = _events.make_error_event

__all__ = [
    "AGENT_EVENT_ADAPTER",
    "AgentEvent",
    "ArtifactPayload",
    "ArtifactPlotEvent",
    "ArtifactTableEvent",
    "BaseEvent",
    "ErrorEvent",
    "ErrorPayload",
    "EventType",
    "FinalAnswerEvent",
    "FinalAnswerPayload",
    "ThinkingDeltaEvent",
    "ThinkingDeltaPayload",
    "ThinkingEndEvent",
    "ThinkingEndPayload",
    "ThinkingStartEvent",
    "ThinkingStartPayload",
    "ToolCallResultEvent",
    "ToolCallResultPayload",
    "ToolCallStartEvent",
    "ToolCallStartPayload",
    "make_error_event",
]
