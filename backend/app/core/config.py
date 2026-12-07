from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. Secrets are supplied only through environment variables."""

    app_name: str = "AFYRA OP-007 API"
    app_env: str = "development"
    database_url: str | None = None
    db_pool_min_size: int = 1
    db_pool_max_size: int = 5

    auth_provider_id: str = "supabase"
    auth_issuer: str | None = None
    auth_jwks_url: str | None = None
    auth_audience: str = "authenticated"
    auth_allowed_algorithms: str = "ES256,RS256"
    auth_clock_skew_seconds: int = 30

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
