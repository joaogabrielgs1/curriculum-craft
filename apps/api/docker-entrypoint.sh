#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ]; then
  echo "[api] Running database migrations..."
  node apps/api/dist/db/migrate.js
fi

echo "[api] Starting CurriculumCraft API..."
exec node apps/api/dist/server.js
