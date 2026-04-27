"""FastAPI application entry point."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.core.logging import setup_logging


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown events."""
    setup_logging()

    # Create tables (SQLite dev mode) or validate connection
    from app.adapters.db.session import init_db
    await init_db()

    yield

    # Shutdown
    from app.adapters.db.session import close_db
    await close_db()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ──────────────────────────────────────────────────────────────────
from app.api.v1.health import router as health_router  # noqa: E402
from app.api.v1.jobs import router as jobs_router  # noqa: E402
from app.api.v1.results import router as results_router  # noqa: E402

app.include_router(health_router)
app.include_router(jobs_router)
app.include_router(results_router)


# ── Prometheus metrics (simple) ──────────────────────────────────────────────
if settings.PROMETHEUS_ENABLED:
    try:
        from prometheus_client import (
            CONTENT_TYPE_LATEST,
            CollectorRegistry,
            Counter,
            Histogram,
            generate_latest,
            multiprocess,
        )
        from fastapi import Request, Response
        import time

        REGISTRY = CollectorRegistry()
        REQUEST_COUNT = Counter(
            "http_requests_total",
            "Total HTTP requests",
            ["method", "path", "status"],
            registry=REGISTRY,
        )
        REQUEST_DURATION = Histogram(
            "http_request_duration_seconds",
            "HTTP request duration",
            ["method", "path"],
            registry=REGISTRY,
        )

        @app.middleware("http")
        async def prometheus_middleware(request: Request, call_next):
            start = time.time()
            response = await call_next(request)
            duration = time.time() - start
            path = request.url.path
            REQUEST_COUNT.labels(request.method, path, response.status_code).inc()
            REQUEST_DURATION.labels(request.method, path).observe(duration)
            return response

        @app.get("/metrics", include_in_schema=False)
        async def metrics():
            return Response(
                content=generate_latest(REGISTRY),
                media_type=CONTENT_TYPE_LATEST,
            )
    except ImportError:
        pass  # prometheus_client not installed


@app.get("/", include_in_schema=False)
async def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
    }
