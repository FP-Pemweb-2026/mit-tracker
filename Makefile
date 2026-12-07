ENV_FILE := $(if $(wildcard .env),.env,.env.example)
COMPOSE := docker compose --env-file $(ENV_FILE)
NETWORK := app-network

.PHONY: help init-env network \
	deploy-db deploy-be deploy-fe deploy-all \
	stop-db stop-be stop-fe stop-all \
	logs-db logs-be logs-fe status validate-docker

help:
	@echo "Available commands:"
	@echo "  make init-env         Copy .env.example to .env if not exists"
	@echo "  make deploy-db        Start PostgreSQL & Redis"
	@echo "  make deploy-be        Build & deploy backend (apps/api)"
	@echo "  make deploy-fe        Build & deploy frontend (apps/web)"
	@echo "  make deploy-all       Build & deploy full stack (db + be + fe)"
	@echo "  make stop-db          Stop PostgreSQL & Redis"
	@echo "  make stop-be          Stop backend"
	@echo "  make stop-fe          Stop frontend"
	@echo "  make stop-all         Stop all services"
	@echo "  make logs-db          Follow DB & Redis logs"
	@echo "  make logs-be          Follow backend logs"
	@echo "  make logs-fe          Follow frontend logs"
	@echo "  make status           Show status of all containers"
	@echo "  make validate-docker  Validate all Docker Compose configurations"

init-env:
	@if [ ! -f .env ]; then cp .env.example .env && echo "Created .env from .env.example"; else echo ".env already exists"; fi

network:
	@docker network inspect $(NETWORK) >/dev/null 2>&1 || docker network create $(NETWORK)

deploy-db: init-env network
	$(COMPOSE) -f docker/docker-compose.db.yml up -d

deploy-be: init-env network
	$(COMPOSE) -f docker/docker-compose.be.yml up -d --build

deploy-fe: init-env network
	$(COMPOSE) -f docker/docker-compose.fe.yml up -d --build

deploy-all: init-env network
	$(COMPOSE) -f docker/docker-compose.yml up -d --build

stop-db:
	$(COMPOSE) -f docker/docker-compose.db.yml down

stop-be:
	$(COMPOSE) -f docker/docker-compose.be.yml down

stop-fe:
	$(COMPOSE) -f docker/docker-compose.fe.yml down

stop-all:
	$(COMPOSE) -f docker/docker-compose.yml down

logs-db:
	$(COMPOSE) -f docker/docker-compose.db.yml logs -f

logs-be:
	$(COMPOSE) -f docker/docker-compose.be.yml logs -f

logs-fe:
	$(COMPOSE) -f docker/docker-compose.fe.yml logs -f

status:
	$(COMPOSE) -f docker/docker-compose.yml ps

validate-docker:
	$(COMPOSE) -f docker/docker-compose.db.yml config --quiet
	$(COMPOSE) -f docker/docker-compose.be.yml config --quiet
	$(COMPOSE) -f docker/docker-compose.fe.yml config --quiet
	$(COMPOSE) -f docker/docker-compose.yml config --quiet
	@echo "All Docker Compose files are valid."
