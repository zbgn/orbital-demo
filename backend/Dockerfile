# syntax=docker/dockerfile:1.7

FROM python:3.12.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /workspace/backend
COPY --from=ghcr.io/astral-sh/uv:0.7.2 /uv /uvx /usr/local/bin/

FROM base AS deps
COPY backend/pyproject.toml backend/uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev

FROM base AS dev-deps
COPY backend/pyproject.toml backend/uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --dev

FROM base AS dev
ENV PATH="/workspace/backend/.venv/bin:${PATH}" \
    APP_ENV=dev \
    APP_REPLAY_ENABLED=true \
    APP_REPLAY_DIR=/workspace/backend/.replay \
    APP_DATA_DIR=/workspace/data \
    APP_OUTPUT_DIR=/workspace/output

COPY --from=dev-deps /workspace/backend/.venv /workspace/backend/.venv
COPY backend /workspace/backend
COPY agent /workspace/agent
RUN mkdir -p /workspace/data /workspace/output
EXPOSE 8000
CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

FROM base AS prod
ENV PATH="/workspace/backend/.venv/bin:${PATH}" \
    APP_ENV=prod \
    APP_REPLAY_ENABLED=false \
    APP_REPLAY_DIR=/workspace/backend/.replay \
    APP_DATA_DIR=/workspace/data \
    APP_OUTPUT_DIR=/workspace/output

RUN useradd --system --create-home --uid 10001 appuser
COPY --from=deps /workspace/backend/.venv /workspace/backend/.venv
COPY backend /workspace/backend
COPY agent /workspace/agent
RUN mkdir -p /workspace/data /workspace/output && chown -R appuser:appuser /workspace

USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
