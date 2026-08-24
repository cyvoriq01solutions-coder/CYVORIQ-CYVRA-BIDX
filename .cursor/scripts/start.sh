#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

# Start PostgreSQL if not already accepting connections.
if ! pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
  if command -v pg_ctlcluster >/dev/null 2>&1; then
    sudo pg_ctlcluster 16 main start
  else
    sudo service postgresql start
  fi
fi

for _ in $(seq 1 30); do
  if pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
  echo "PostgreSQL failed to become ready on 127.0.0.1:5432" >&2
  exit 1
fi

# Ensure local dev role and database exist (idempotent).
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='cyvra'" | grep -q 1 \
  || sudo -u postgres psql -c "CREATE USER cyvra WITH PASSWORD 'cyvra_dev_password' CREATEDB;"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='cyvra_bidx'" | grep -q 1 \
  || sudo -u postgres psql -c "CREATE DATABASE cyvra_bidx OWNER cyvra;"

npm run db:migrate:deploy
