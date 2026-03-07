from typing import Any

from pydantic import BaseModel, Field


class AgentRunCommand(BaseModel):
    question: str = Field(min_length=1, max_length=10_000)
    metadata: dict[str, Any] = Field(default_factory=dict)
