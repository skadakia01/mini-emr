#!/bin/sh
# Applies pending migrations, ensures the first admin exists, then starts the server.
set -e
echo "[entrypoint] applying database migrations"
npx prisma migrate deploy
echo "[entrypoint] bootstrapping first admin (no-op if one exists)"
node --experimental-strip-types --no-warnings prisma/bootstrap-admin.ts
echo "[entrypoint] starting Next.js on :${PORT:-3000}"
exec npx next start -p "${PORT:-3000}" -H "${HOSTNAME:-0.0.0.0}"
