from contextlib import asynccontextmanager
from typing import Any, cast

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.agent.adapter import AgentAdapter
from app.api.routes import router
from app.application.run_agent import RunAgentUseCase
from app.config import get_settings
from app.services.artifact_service import ArtifactService
from app.services.replay_service import ReplayService


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.output_dir.mkdir(parents=True, exist_ok=True)

    artifact_service = ArtifactService()
    replay_service = ReplayService(
        enabled=settings.replay_enabled and settings.env == "dev",
        root_dir=settings.replay_dir,
    )
    await replay_service.setup()

    adapter = AgentAdapter(artifact_service=artifact_service, settings=settings)
    run_agent_use_case = RunAgentUseCase(agent_gateway=adapter, replay_store=replay_service)

    app.state.run_agent_use_case = run_agent_use_case
    app.state.artifact_service = artifact_service
    app.state.replay_service = replay_service
    yield
    # Future cleanup hooks for DB pools, queues, and workers go here.


app = FastAPI(title=get_settings().app_name, lifespan=lifespan)
app.add_middleware(
    cast(Any, CORSMiddleware),
    allow_origins=get_settings().cors_allow_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
app.mount(
    "/output", StaticFiles(directory=str(get_settings().output_dir), check_dir=False), name="output"
)
