#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Environment builds run install before start — Postgres must be ready first.
"$(dirname "$0")/cloud-agent-start.sh"

if [[ ! -f .env ]]; then
  cp .env.example .env
fi

npm ci

npm run db:generate --workspace=apps/api

# Apply schema (creates migration history on first run if missing)
npm run db:migrate:deploy --workspace=apps/api
