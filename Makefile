# Uddol — developer task runner (see README.md).
# Requires: uv (Python 3.14, see .python-version), Node 26 / npm 11 (see .nvmrc), GNU make.

SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help install api api-mock dev lint typecheck test test-e2e build check clean

help: ## List available targets
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "  \033[1m%-12s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install backend (uv sync --frozen) and frontend (npm ci) dependencies
	cd backend && uv sync --frozen
	npm ci

api: ## Run FastAPI on 127.0.0.1:8000 (mode from backend/.env; defaults to mock)
	cd backend && uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

api-mock: ## Run FastAPI on 127.0.0.1:8000 in mock mode (no provider calls)
	cd backend && FLYBOOKING_MODE=mock uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

dev: ## Run Next.js dev server on 127.0.0.1:3200
	npm run dev

lint: ## Lint backend (ruff) and frontend (eslint)
	cd backend && uv run --frozen ruff check . && uv run --frozen ruff format --check .
	npm run lint

typecheck: ## Frontend typecheck (next typegen + tsc)
	npm run typecheck

test: ## Backend test suite (pytest)
	cd backend && uv run --frozen pytest

test-e2e: ## Playwright E2E (needs mock API :8000 + Next dev :3200 running; see README)
	npm run test:e2e

build: ## Frontend production build
	npm run build

check: lint typecheck test ## Everything CI runs, minus build and E2E

clean: ## Remove build/test caches (keeps node_modules and backend/.venv)
	rm -rf .next backend/.pytest_cache backend/.ruff_cache backend/.mypy_cache coverage playwright-report test-results
	find backend -type d -name __pycache__ -prune -exec rm -rf {} +
