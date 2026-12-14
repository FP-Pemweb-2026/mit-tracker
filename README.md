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

## Seed dan reset database MIT

Letakkan `data-do-not-commit.csv` dan `data-do-not-commit-pic.json` di root proyek. Keduanya berisi data pribadi dan tidak dimasukkan ke Git atau image Docker. File PIC berbentuk objek JSON yang memetakan nama kelompok ke NRP PIC, misalnya `{"Kelompok 1": "NRP_PIC"}`; seluruh Kelompok 1–29 harus memiliki PIC yang merupakan anggota kelompok pada CSV.

Jalankan `bun run --cwd apps/api prisma/seed.ts --validate` dari root proyek untuk memeriksa kedua file tanpa mengubah database. Gunakan `bun run --cwd apps/api db:seed` untuk mengisi atau memperbarui data. Password CSV hanya dipakai untuk pengguna baru. Seeder mempertahankan admin dan password pengguna yang sudah ada, lalu menghapus akun dan kelompok contoh lama. Jika data contoh masih dipakai oleh data lain, operasi dapat gagal dan transaksi akan dibatalkan.

**Reset akan menghapus seluruh isi database tujuan, termasuk pertemuan dan akun yang sudah ada.** Periksa `DATABASE_URL` container dan buat cadangan terlebih dahulu. Setelah versi API ini terpasang di server Docker, jalankan perintah berikut dari direktori server yang berisi kedua file.

```bash
docker cp data-do-not-commit.csv app-api:/app/data-do-not-commit.csv
docker cp data-do-not-commit-pic.json app-api:/app/data-do-not-commit-pic.json
docker exec -w /app/apps/api app-api bun run db:reset
```

Perintah ini memvalidasi CSV dan semua PIC sebelum reset. Jika validasi berhasil, perintah akan menghapus data, menjalankan migrasi, lalu mengisi ulang database. File yang disalin ke container akan hilang saat container dibuat ulang. Saat file seed tidak tersedia, startup Docker melewati seed otomatis.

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
