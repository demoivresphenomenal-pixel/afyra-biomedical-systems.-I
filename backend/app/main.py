from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from psycopg_pool import ConnectionPool

from app.core.config import Settings, get_settings


def create_app(
    settings: Settings | None = None,
    pool: Any | None = None,
    manage_pool: bool = True,
) -> FastAPI:
    runtime_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        if pool is not None:
            application.state.db_pool = pool
        elif manage_pool and runtime_settings.database_url:
            db_pool = ConnectionPool(
                conninfo=runtime_settings.database_url,
                min_size=runtime_settings.db_pool_min_size,
                max_size=runtime_settings.db_pool_max_size,
                open=False,
            )
            db_pool.open()
            application.state.db_pool = db_pool
        else:
            application.state.db_pool = None

        try:
            yield
        finally:
            if pool is None and application.state.db_pool is not None:
                application.state.db_pool.close()

    application = FastAPI(
        title=runtime_settings.app_name,
        version="0.1.0",
        description=(
            "AFYRA OP-007 backend foundation. Synthetic development only; "
            "no patient data or clinical use."
        ),
        lifespan=lifespan,
    )

    @application.get("/health/live", tags=["health"])
    def live() -> dict[str, str]:
        return {"status": "alive", "environment": runtime_settings.app_env}

    @application.get("/health/ready", tags=["health"])
    def ready(request: Request) -> dict[str, str]:
        db_pool = getattr(request.app.state, "db_pool", None)
        if db_pool is None:
            raise HTTPException(status_code=503, detail="database_not_configured")
        try:
            with db_pool.connection() as connection:
                connection.execute("SELECT 1")
        except Exception as exc:
            raise HTTPException(status_code=503, detail="database_unavailable") from exc
        return {"status": "ready", "database": "reachable"}

    return application


app = create_app()
