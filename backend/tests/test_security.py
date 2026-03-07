from pathlib import Path

import pytest
from app.agent.adapter import AgentAdapter
from app.agent.trace_mapper import VisualizeArtifactHint
from app.config import Settings
from app.domain.artifacts import ArtifactKind
from app.services.artifact_service import ArtifactService, _validate_artifact_url


def test_validate_artifact_url_allows_local_output_path() -> None:
    assert _validate_artifact_url("/artifacts/abc123/content") == "/artifacts/abc123/content"


@pytest.mark.parametrize(
    "url",
    [
        "https://evil.example/file.html",
        "/artifacts/../secrets.txt",
        "/artifacts/abc123/content?token=abc",
        "/other/revenue.html",
    ],
)
def test_validate_artifact_url_rejects_unsafe_urls(url: str) -> None:
    with pytest.raises(ValueError):
        _validate_artifact_url(url)


@pytest.mark.asyncio
async def test_register_output_artifact_rejects_path_outside_output_dir(tmp_path: Path) -> None:
    output_dir = tmp_path / "output"
    output_dir.mkdir(parents=True, exist_ok=True)

    settings = Settings(data_dir=tmp_path / "data", output_dir=output_dir)
    service = ArtifactService()
    adapter = AgentAdapter(artifact_service=service, settings=settings)

    # Align adapter root to our tmp test root so traversal check is deterministic.
    adapter._repo_root = tmp_path  # noqa: SLF001

    hint = VisualizeArtifactHint(
        kind="plot",
        title="Unsafe",
        mime_type="text/html",
        relative_output_path="../README.md",
    )

    with pytest.raises(ValueError):
        await adapter._register_output_artifact(hint)  # noqa: SLF001


@pytest.mark.asyncio
async def test_register_output_artifact_enforces_extension_and_mime(tmp_path: Path) -> None:
    output_dir = tmp_path / "output"
    output_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = output_dir / "chart.csv"
    artifact_path.write_text("a,b\n1,2\n", encoding="utf-8")

    settings = Settings(data_dir=tmp_path / "data", output_dir=output_dir)
    service = ArtifactService()
    adapter = AgentAdapter(artifact_service=service, settings=settings)
    adapter._repo_root = tmp_path  # noqa: SLF001

    hint = VisualizeArtifactHint(
        kind="plot",
        title="Wrong Type",
        mime_type="text/html",
        relative_output_path="output/chart.csv",
    )

    with pytest.raises(ValueError):
        await adapter._register_output_artifact(hint)  # noqa: SLF001


@pytest.mark.asyncio
async def test_register_output_artifact_accepts_valid_output_file(tmp_path: Path) -> None:
    output_dir = tmp_path / "output"
    output_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = output_dir / "chart.html"
    artifact_path.write_text("<html></html>", encoding="utf-8")

    settings = Settings(data_dir=tmp_path / "data", output_dir=output_dir)
    service = ArtifactService()
    adapter = AgentAdapter(artifact_service=service, settings=settings)
    adapter._repo_root = tmp_path  # noqa: SLF001

    hint = VisualizeArtifactHint(
        kind="plot",
        title="Safe Plot",
        mime_type="text/html",
        relative_output_path="output/chart.html",
    )

    artifact = await adapter._register_output_artifact(hint)  # noqa: SLF001

    assert artifact.kind == ArtifactKind.PLOT
    assert artifact.url == f"/artifacts/{artifact.artifact_id}/content"
