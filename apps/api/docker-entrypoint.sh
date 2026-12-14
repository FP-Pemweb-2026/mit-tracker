#!/bin/sh
set -e

cd /app/apps/api

echo "[entrypoint] Waiting for PostgreSQL..."
MAX_RETRIES="${DB_WAIT_MAX_RETRIES:-15}"
RETRY_DELAY="${DB_WAIT_RETRY_DELAY:-2}"
ATTEMPT=1

until bun -e '
  import { PrismaClient } from "@prisma/client";
  const p = new PrismaClient();
  try {
    await p.$queryRaw`SELECT 1`;
  } finally {
    await p.$disconnect();
  }
' >/dev/null 2>&1; do
  if [ "$ATTEMPT" -ge "$MAX_RETRIES" ]; then
    echo "[entrypoint] PostgreSQL is not reachable after ${MAX_RETRIES} attempts."
    exit 1
  fi
  echo "[entrypoint] PostgreSQL not ready yet (attempt ${ATTEMPT}/${MAX_RETRIES}), retrying in ${RETRY_DELAY}s..."
  ATTEMPT=$((ATTEMPT + 1))
  sleep "$RETRY_DELAY"
done

echo "[entrypoint] Running Prisma migrations..."
set +e
MIGRATE_OUTPUT=$(bunx prisma migrate deploy 2>&1)
MIGRATE_EXIT=$?
set -e
echo "$MIGRATE_OUTPUT"

if [ "$MIGRATE_EXIT" -ne 0 ]; then
  if echo "$MIGRATE_OUTPUT" | grep -q "P3005"; then
    FIRST_MIGRATION=$(find prisma/migrations -mindepth 1 -maxdepth 1 -type d -exec basename {} \; | sort | head -n 1)
    if [ -n "$FIRST_MIGRATION" ]; then
      echo "[entrypoint] Detected P3005 (existing schema without _prisma_migrations). Baselining ${FIRST_MIGRATION}..."
      bunx prisma migrate resolve --applied "$FIRST_MIGRATION"
      bunx prisma migrate deploy
    else
      exit "$MIGRATE_EXIT"
    fi
  else
    exit "$MIGRATE_EXIT"
  fi
fi

if [ "${AUTO_SEED:-true}" = "true" ] && [ ! -f /app/data-do-not-commit.csv -o ! -f /app/data-do-not-commit-pic.json ]; then
  echo "[entrypoint] Seed files are missing; skipping automatic seed. Mount both local seed files to /app to enable it."
elif [ "${AUTO_SEED:-true}" = "true" ]; then
  if [ "${FORCE_SEED:-false}" = "true" ]; then
    echo "[entrypoint] FORCE_SEED=true — running seed..."
    bun run db:seed
  elif bun -e '
    import { PrismaClient } from "@prisma/client";
    const p = new PrismaClient();
    try {
      const count = await p.user.count();
      console.log(`[entrypoint] Existing users count: ${count}`);
      process.exit(count === 0 ? 0 : 1);
    } finally {
      await p.$disconnect();
    }
  '; then
    echo "[entrypoint] Users table is empty — running initial seed..."
    bun run db:seed
  else
    echo "[entrypoint] Skipping seed (users already present)."
  fi
fi

echo "[entrypoint] Starting API server..."
exec bun run src/index.ts
