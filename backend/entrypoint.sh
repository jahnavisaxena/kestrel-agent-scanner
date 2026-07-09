#!/bin/bash
set -e

echo "==> Kestrel: running database migrations..."
alembic upgrade head

echo "==> Kestrel: starting API server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
