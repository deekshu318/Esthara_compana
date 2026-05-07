#!/bin/bash
set -e

# Wait for database if needed (optional but good practice)
echo "Running database migrations..."
cd /app/backend
alembic upgrade head

echo "Starting server..."
cd /app
exec uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-7860}
