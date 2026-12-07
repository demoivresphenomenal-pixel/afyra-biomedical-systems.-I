from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Any, Callable
from uuid import UUID

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from jwt import PyJWTError
from psycopg_pool import ConnectionPool

from app.core.config import Settings, get_settings
from app.core.security import (
    IdentityConfigurationError,
    IdentityProviderUnavailable,
    verify_access_token,
)


@dataclass(frozen=True)
class AuthContext:
    user_id: UUID
    facility_id: UUID
    roles: tuple[str, ...]
    facility_name: str
    provider_subject: str
    connection: Any


def create_app(
    settings: Settings | None = None,
    pool: Any | None = None,
    manage_pool: bool = True,
    token_verifier: Callable[[str, Settings], dict[str, Any]] | None = None,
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
        version="0.2.0",
        description="AFYRA OP-007 backend. Synthetic development only; no patient data or clinical use.",
        lifespan=lifespan,
    )
    application.state.token_verifier = token_verifier or verify_access_token

    def current_context(
        request: Request,
        authorization: str | None = Header(default=None),
        x_facility_id: UUID | None = Header(default=None),
    ):
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(
                status_code=401,
                detail="bearer_token_required",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if x_facility_id is None:
            raise HTTPException(status_code=400, detail="x_facility_id_required")

        token = authorization[7:].strip()
        if not token:
            raise HTTPException(
                status_code=401,
                detail="bearer_token_required",
                headers={"WWW-Authenticate": "Bearer"},
            )
        try:
            claims = request.app.state.token_verifier(token, runtime_settings)
        except IdentityConfigurationError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except IdentityProviderUnavailable as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except PyJWTError as exc:
            raise HTTPException(
                status_code=401,
                detail="invalid_access_token",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc
        except Exception as exc:
            raise HTTPException(status_code=503, detail="identity_verification_unavailable") from exc

        subject = claims.get("sub")
        if not isinstance(subject, str) or not subject.strip():
            raise HTTPException(status_code=401, detail="invalid_token_subject")

        db_pool = getattr(request.app.state, "db_pool", None)
        if db_pool is None:
            raise HTTPException(status_code=503, detail="database_not_configured")

        with db_pool.connection() as connection:
            with connection.transaction():
                selected = connection.execute(
                    """
                    SELECT resolved_user_id, resolved_facility_id,
                           resolved_roles, resolved_facility_name
                    FROM public.resolve_active_membership(%s, %s, %s)
                    """,
                    (
                        runtime_settings.auth_provider_id,
                        subject,
                        x_facility_id,
                    ),
                ).fetchone()

                if selected is None or UUID(str(selected[1])) != x_facility_id:
                    raise HTTPException(status_code=403, detail="active_facility_membership_required")

                user_id = UUID(str(selected[0]))
                facility_id = UUID(str(selected[1]))
                roles = tuple(str(role) for role in selected[2])
                facility_name = str(selected[3])

                connection.execute(
                    """
                    SELECT
                      set_config('app.user_id', %s, true),
                      set_config('app.facility_id', %s, true)
                    """,
                    (str(user_id), str(facility_id)),
                )
                yield AuthContext(
                    user_id=user_id,
                    facility_id=facility_id,
                    roles=roles,
                    facility_name=facility_name,
                    provider_subject=subject,
                    connection=connection,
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

    @application.get("/api/v1/me", tags=["identity"])
    def me(context: AuthContext = Depends(current_context)) -> dict[str, Any]:
        return {
            "user_id": str(context.user_id),
            "facility_id": str(context.facility_id),
            "facility_name": context.facility_name,
            "roles": list(context.roles),
        }

    return application


app = create_app()
