from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse

from app.api.schemas import AgentRunRequest, HealthResponse, VersionResponse
from app.application.commands import AgentRunCommand
from app.application.run_agent import RunAgentUseCase
from app.config import Settings, get_settings
from app.services.artifact_service import ArtifactService
from app.streaming.sse import sse_response

router = APIRouter()


def get_run_agent_use_case(request: Request) -> RunAgentUseCase:
    return request.app.state.run_agent_use_case


def get_artifact_service(request: Request) -> ArtifactService:
    return request.app.state.artifact_service


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse()


@router.get("/version", response_model=VersionResponse)
async def version(settings: Annotated[Settings, Depends(get_settings)]) -> VersionResponse:
    return VersionResponse(version=settings.app_version, protocol_version=settings.protocol_version)


@router.post("/agent/run")
async def run_agent(
    body: AgentRunRequest,
    request: Request,
    use_case: Annotated[RunAgentUseCase, Depends(get_run_agent_use_case)],
):
    command = AgentRunCommand(question=body.question, metadata=body.metadata)
    run_stream = await use_case.start_run(command)

    async def on_disconnect() -> None:
        await use_case.cancel_run(run_stream.run_id)

    return sse_response(
        request=request,
        events=run_stream.events,
        on_disconnect=on_disconnect,
    )


@router.get("/artifacts/{artifact_id}/content")
async def get_artifact_content(
    artifact_id: str,
    settings: Annotated[Settings, Depends(get_settings)],
    artifact_service: Annotated[ArtifactService, Depends(get_artifact_service)],
):
    artifact = await artifact_service.get(artifact_id)
    if artifact is None:
        raise HTTPException(status_code=404, detail="Artifact not found")

    file_path = await artifact_service.get_file_path(artifact_id)
    if file_path is None:
        raise HTTPException(status_code=404, detail="Artifact file not found")

    resolved = file_path.resolve()
    output_root = settings.output_dir.resolve()

    try:
        resolved.relative_to(output_root)
    except ValueError as exc:
        raise HTTPException(status_code=403, detail="Artifact path not allowed") from exc

    if not resolved.is_file():
        raise HTTPException(status_code=404, detail="Artifact file missing")

    return FileResponse(path=resolved, media_type=artifact.mime_type, filename=resolved.name)
