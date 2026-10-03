#!/usr/bin/env bash
# Start local PostgreSQL and Redis when running outside Docker (e.g. cloud dev containers).
# Idempotent: safe to run repeatedly. Creates the `nexus` role/database on first run.
set -euo pipefail
if command -v service >/dev/null 2>&1; then
  service postgresql start >/dev/null 2>&1 || true
  service redis-server start >/dev/null 2>&1 || true
fi
for i in $(seq 1 30); do
  pg_isready -h localhost -p 5432 >/dev/null 2>&1 && break
  sleep 0.5
done
if command -v sudo >/dev/null 2>&1 && id postgres >/dev/null 2>&1; then
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='nexus'" | grep -q 1 || \
    sudo -u postgres psql -c "CREATE ROLE nexus WITH LOGIN SUPERUSER PASSWORD 'nexus';" >/dev/null
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='nexus'" | grep -q 1 || \
    sudo -u postgres psql -c "CREATE DATABASE nexus OWNER nexus;" >/dev/null
fi
redis-cli ping >/dev/null && echo "postgres + redis ready"
