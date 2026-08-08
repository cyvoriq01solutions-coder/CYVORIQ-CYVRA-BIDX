#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  cp .env.example .env
fi

npm ci

npm run db:generate --workspace=apps/api

# Apply schema (creates migration history on first run if missing)
npm run db:migrate:deploy --workspace=apps/api
