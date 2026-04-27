FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libmagic1 \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml .
RUN pip install --no-cache-dir ".[full]"

COPY app/ app/
COPY yara_rules/ yara_rules/

CMD ["celery", "-A", "app.core.celery_app:celery", "worker", "--loglevel=info"]
