# Uddol — developer task runner. Copy to repo root as `Makefile`.
# Requires: uv (0.12+), Node 26 / npm 11 (see .nvmrc), GNU make.

SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help setup install-api install-web api api-mock web api-test api-lint \
        typecheck lint build check e2e clean

help: ## List available targets
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z_-]+:.*## / {printf "  \033[1m%-14s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

setup: install-api install-web ## Install backend (locked) + frontend dependencies

install-api: ## Sync backend venv from uv.lock
	cd backend && uv sync --frozen

install-web: ## Install frontend deps from package-lock.json
	npm ci

api: ## Run FastAPI dev server on :8000 (mode from backend/.env, default mock)
	cd backend && uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

api-mock: ## Run FastAPI dev server on :8000 in mock mode (OTP 1234, no live calls)
	cd backend && FLYBOOKING_MODE=mock uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

web: ## Run Next.js dev server on :3200
	npm run dev

api-test: ## Backend test suite (pytest)
	cd backend && uv run --frozen pytest

api-lint: ## Backend lint + format check (ruff)
	cd backend && uv run --frozen ruff check . && uv run --frozen ruff format --check .

typecheck: ## Frontend typecheck (next typegen + tsc)
	npm run typecheck

lint: ## Frontend lint (eslint)
	npm run lint

build: ## Frontend production build
	npm run build

check: api-lint api-test typecheck lint ## Everything CI runs, minus the build and E2E

e2e: ## Playwright smoke suite (starts mock API :8000 + Next dev :3200 — stop local servers first)
	@# The Playwright config refuses to reuse existing servers so it can never hit live mode.
	npm run test:e2e

clean: ## Remove build/test caches (keeps node_modules and backend/.venv)
	rm -rf .next backend/.pytest_cache backend/.ruff_cache backend/.mypy_cache coverage playwright-report test-results
	find backend -type d -name __pycache__ -prune -exec rm -rf {} +
