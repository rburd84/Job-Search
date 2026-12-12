FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

# Install dependencies first for Docker layer caching
COPY pyproject.toml uv.lock* README.md ./
RUN uv sync --no-install-project --no-dev

# Copy application source and Alembic config
COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app
COPY tests ./tests

RUN uv sync --no-dev

EXPOSE 8000

CMD ["sh", "-c", "uv run alembic upgrade head &amp;&amp; uv run uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]


























