#!/bin/bash
# Debug: Check environment
echo "Checking environment variables..."
if [ -z "$DATABASE_URL" ]; then
    echo "ERROR: DATABASE_URL is not set!"
else
    echo "DATABASE_URL is set (hiding for security)"
fi

echo "Running database migrations..."
cd /app/backend
alembic upgrade head || { echo "Alembic migrations failed!"; exit 1; }

echo "Database migrations completed successfully."
echo "Starting FastAPI server..."
cd /app
exec uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-7860}
