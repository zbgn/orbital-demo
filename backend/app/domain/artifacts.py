from datetime import UTC, datetime
from enum import StrEnum
from uuid import uuid4

from pydantic import BaseModel, Field


class ArtifactKind(StrEnum):
    TABLE = "table"
    PLOT = "plot"
    FILE = "file"


class Artifact(BaseModel):
    artifact_id: str = Field(default_factory=lambda: uuid4().hex)
    kind: ArtifactKind
    title: str
    mime_type: str
    url: str | None = None
    inline_data: dict | list | str | None = None
    source_tool: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
