# Monorepo Starter (Bun + Turborepo + Docker)

Full-stack TypeScript monorepo built with **Bun Workspaces**, **Turborepo**, **Next.js + Tailwind CSS + shadcn/ui**, **Express + Prisma + Redis**, and layered **Docker Compose** infrastructure.

## Structure

```text
.
├── apps/
│   ├── web/                    # Frontend (Next.js App Router, Tailwind CSS, shadcn/ui, TS)
│   └── api/                    # Backend (Express, Prisma v6, ioredis, TS on Bun)
├── docker/
│   ├── Dockerfile.be           # Production multi-stage image for apps/api
│   ├── Dockerfile.fe           # Production multi-stage standalone image for apps/web
│   ├── docker-compose.db.yml   # PostgreSQL 16 + Redis 7
│   ├── docker-compose.be.yml   # Backend container (:4000)
│   ├── docker-compose.fe.yml   # Frontend container (:3000)
│   └── docker-compose.yml      # Full stack (includes db, be, fe)
├── Makefile                    # Per-layer Docker deploy shortcuts
├── package.json                # Bun workspace root
├── turbo.json                  # Turborepo pipeline
└── .env.example                # Shared environment template
```

## Prerequisites

- [Bun](https://bun.sh/) `>= 1.2`
- [Docker](https://www.docker.com/) & Docker Compose v2+

## Local Development

1. Copy environment variables:
   ```bash
   make init-env
   ```
2. Install dependencies:
   ```bash
   bun install
   ```
3. Start database & cache (PostgreSQL + Redis):
   ```bash
   make deploy-db
   ```
4. Generate Prisma client & run dev servers:
   ```bash
   bun run db:generate
   bun run dev
   ```

Default ports:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000` (health check: `GET /health`)
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`

## Docker Deployment Commands

All Dockerfiles and Compose files live under `docker/`. Use `Makefile` to deploy independently per layer or all at once:

```bash
make deploy-db      # Start PostgreSQL & Redis
make deploy-be      # Build & deploy backend (apps/api)
make deploy-fe      # Build & deploy frontend (apps/web)
make deploy-all     # Build & deploy full stack (db + be + fe)

make stop-db        # Stop PostgreSQL & Redis
make stop-be        # Stop backend
make stop-fe        # Stop frontend
make stop-all       # Stop all services

make logs-db        # Tail DB & Redis logs
make logs-be        # Tail backend logs
make logs-fe        # Tail frontend logs
make status         # Show running containers
```

## Workspace Commands

```bash
bun run dev         # Start all apps in dev mode
bun run build       # Build all apps via Turborepo
bun run lint        # Run linters across workspaces
bun run typecheck   # Type-check all workspaces
bun run db:generate # Generate Prisma Client
```
