SHELL := /bin/sh

BACKEND_DIR := backend
FRONTEND_DIR := frontend

.PHONY: install backend-install frontend-install dev dev-backend dev-frontend lint format format-check typecheck test docker-build docker-up docker-down ci

install: backend-install frontend-install

backend-install:
	cd $(BACKEND_DIR) && uv sync --frozen --dev

frontend-install:
	cd $(FRONTEND_DIR) && npm ci

dev:
	docker compose up --build

dev-backend:
	cd $(BACKEND_DIR) && uv run uvicorn app.main:app --host 0.0.0.0 --port $${BACKEND_PORT:-8000} --reload

dev-frontend:
	cd $(FRONTEND_DIR) && npm run dev -- --hostname 0.0.0.0 --port $${FRONTEND_PORT:-3000}

lint:
	cd $(BACKEND_DIR) && uv run ruff check app tests
	cd $(FRONTEND_DIR) && npx @biomejs/biome lint .

format:
	cd $(BACKEND_DIR) && uv run ruff format app tests
	cd $(FRONTEND_DIR) && npx @biomejs/biome format --write .

format-check:
	cd $(BACKEND_DIR) && uv run ruff format --check app tests
	cd $(FRONTEND_DIR) && npx @biomejs/biome format .

typecheck:
	cd $(BACKEND_DIR) && uv run ty check app
	cd $(FRONTEND_DIR) && npm run typecheck

test:
	cd $(BACKEND_DIR) && uv run pytest -q

docker-build:
	docker compose build

docker-up:
	docker compose up --build

docker-down:
	docker compose down --remove-orphans

ci: lint format-check typecheck test
