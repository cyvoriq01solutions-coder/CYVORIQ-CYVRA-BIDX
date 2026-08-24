#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

npm install

if [[ ! -f .env ]]; then
  cat > .env <<'EOF'
DATABASE_URL=postgresql://cyvra:cyvra_dev_password@127.0.0.1:5432/cyvra_bidx?schema=public
DIRECT_URL=postgresql://cyvra:cyvra_dev_password@127.0.0.1:5432/cyvra_bidx?schema=public
NODE_ENV=development
PORT=4000
CORS_ORIGIN=http://localhost:5173
JWT_ACCESS_SECRET=change-me-access-dev-only
JWT_REFRESH_SECRET=change-me-refresh-dev-only
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL_DAYS=30
VITE_API_URL=http://localhost:4000
EOF
fi

npm run db:generate
