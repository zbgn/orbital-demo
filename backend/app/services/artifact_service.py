from posixpath import normpath
from urllib.parse import urlparse

from app.domain.artifacts import Artifact, ArtifactKind


def _validate_artifact_url(url: str) -> str:
    """Allow only normalized, local static URLs under `/output/`.

    This blocks external links and traversal-style paths.
    """
    parsed = urlparse(url)
    if parsed.scheme or parsed.netloc:
        msg = "Artifact URL must be a local path under /output/."
        raise ValueError(msg)

    if parsed.query or parsed.fragment:
        msg = "Artifact URL must not contain query string or fragment."
        raise ValueError(msg)

    if "\\" in parsed.path:
        msg = "Artifact URL must use forward slashes."
        raise ValueError(msg)

    normalized = normpath(parsed.path)
    if not normalized.startswith("/output/"):
        msg = "Artifact URL must start with /output/."
        raise ValueError(msg)

    if "/../" in f"{normalized}/" or normalized.endswith("/.."):
        msg = "Artifact URL path traversal is not allowed."
        raise ValueError(msg)

    return normalized


class ArtifactService:
    def __init__(self) -> None:
        self._artifacts: dict[str, Artifact] = {}

    async def register_inline(
        self,
        *,
        kind: ArtifactKind,
        title: str,
        mime_type: str,
        inline_data: dict[str, object] | list[object] | str,
        source_tool: str,
    ) -> Artifact:
        artifact = Artifact(
            kind=kind,
            title=title,
            mime_type=mime_type,
            inline_data=inline_data,
            source_tool=source_tool,
        )
        self._artifacts[artifact.artifact_id] = artifact
        return artifact

    async def register_url(
        self,
        *,
        kind: ArtifactKind,
        title: str,
        mime_type: str,
        url: str,
        inline_data: dict[str, object] | list[object] | str | None = None,
        source_tool: str,
    ) -> Artifact:
        safe_url = _validate_artifact_url(url)
        artifact = Artifact(
            kind=kind,
            title=title,
            mime_type=mime_type,
            url=safe_url,
            inline_data=inline_data,
            source_tool=source_tool,
        )
        self._artifacts[artifact.artifact_id] = artifact
        return artifact

    async def get(self, artifact_id: str) -> Artifact | None:
        return self._artifacts.get(artifact_id)
