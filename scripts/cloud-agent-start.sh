#!/usr/bin/env bash
set -euo pipefail

# Ensure local Postgres is running (native install or snapshot base image).
if command -v pg_isready >/dev/null 2>&1; then
  if ! pg_isready -q 2>/dev/null; then
    if command -v pg_ctlcluster >/dev/null 2>&1; then
      sudo pg_ctlcluster 16 main start || sudo pg_ctlcluster 15 main start || true
    elif command -v service >/dev/null 2>&1; then
      sudo service postgresql start || true
    fi
  fi
fi

# Bootstrap dev database user/db on fresh environments (idempotent).
if command -v psql >/dev/null 2>&1 && pg_isready -q 2>/dev/null; then
  sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname = 'cyvra'" | grep -q 1 \
    || sudo -u postgres psql -c "CREATE USER cyvra WITH PASSWORD 'cyvra_dev_password' CREATEDB;"
  sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = 'cyvra_bidx'" | grep -q 1 \
    || sudo -u postgres psql -c "CREATE DATABASE cyvra_bidx OWNER cyvra;"
  sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE cyvra_bidx TO cyvra;" || true
fi

# Wait for Postgres when configured for localhost
if [[ -f /workspace/.env ]] && grep -q 'localhost:5432' /workspace/.env; then
  for _ in $(seq 1 30); do
    if pg_isready -q 2>/dev/null; then
      break
    fi
    sleep 1
  done
  if ! pg_isready -q 2>/dev/null; then
    echo "PostgreSQL is not ready on localhost:5432" >&2
    exit 1
  fi
fi
