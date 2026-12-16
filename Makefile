.DEFAULT_GOAL := help

ifeq ($(OS),Windows_NT)
SHELL := cmd.exe
PYTHON := .venv\Scripts\python.exe
PIP := .venv\Scripts\pip.exe
RM_RF := $(PYTHON) -c "import shutil,sys; [shutil.rmtree(p, ignore_errors=True) for p in sys.argv[1:]]"
ENSURE_ENV := if not exist .env copy .env.example .env
else
PYTHON := .venv/bin/python
PIP := .venv/bin/pip
RM_RF := rm -rf
ENSURE_ENV := [ -f .env ] || cp .env.example .env
endif

.PHONY: help setup run run-bg stop logs dev-api dev-web test test-back test-front test-e2e test-email lint build check docker-up docker-down clean

help: ## Show available short commands
	@$(PYTHON) -c "import re; lines=open('Makefile',encoding='utf-8').read().splitlines(); [print(f'  make {m.group(1):<14} {m.group(2)}') for l in lines if (m:=re.match(r'^([a-zA-Z0-9_-]+):.*?##\s*(.*)$$', l))]"

setup: ## Create .venv, install backend & frontend dependencies
	python -m venv .venv
	$(PIP) install -r backend/requirements.txt
	cd frontend && npm install

dev-api: ## Run FastAPI backend locally on http://localhost:8080
	$(PYTHON) -c "import os,subprocess,sys; from dotenv import dotenv_values; env={**os.environ, **dotenv_values('.env')}; raise SystemExit(subprocess.call([sys.executable, '-m', 'uvicorn', 'app.main:app', '--reload', '--host', '127.0.0.1', '--port', '8080'], cwd='backend', env=env))"

dev-web: ## Run Vite frontend dev server (proxies /api to :8080)
	cd frontend && npm run dev

test: test-back test-front ## Run backend pytest and frontend vitest suites

test-back: ## Run backend pytest suite
	cd backend && ..\$(PYTHON) -m pytest -q

test-front: ## Run frontend Vitest unit & component tests
	cd frontend && npm test

test-e2e: build ## Build frontend and run Playwright E2E tests
	cd frontend && npx playwright test --reporter=list

test-email: ## Send real SMTP test email using .env settings
	$(PYTHON) scripts/test_email.py

lint: ## Run frontend oxlint
	cd frontend && npm run lint

build: ## Type-check and build frontend bundle
	cd frontend && npm run build

check: test-back test-front lint build ## Run all tests, lint, and production build

run: ## Build and run full project in Docker on http://localhost:8080
	@$(ENSURE_ENV)
	docker compose up --build

run-bg: ## Build and run full project in Docker in background
	@$(ENSURE_ENV)
	docker compose up --build -d

stop: docker-down ## Stop Docker container

logs: ## Tail Docker container logs
	docker compose logs -f

docker-up: run

docker-down: ## Stop Docker container
	docker compose down

clean: ## Remove local build/test artifacts
	$(RM_RF) backend/data backend/.pytest_cache frontend/dist frontend/test-results frontend/playwright-report
