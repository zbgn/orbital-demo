from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.api.schemas import AgentRunRequest, HealthResponse, VersionResponse
from app.application.commands import AgentRunCommand
from app.application.run_agent import RunAgentUseCase
from app.config import Settings, get_settings
from app.streaming.sse import sse_response

router = APIRouter()


def get_run_agent_use_case(request: Request) -> RunAgentUseCase:
    return request.app.state.run_agent_use_case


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
