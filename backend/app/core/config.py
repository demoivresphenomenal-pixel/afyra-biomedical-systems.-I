from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. Secrets are supplied only through environment variables."""

    app_name: str = "AFYRA OP-007 API"
    app_env: str = "development"
    database_url: str | None = None
    db_pool_min_size: int = 1
    db_pool_max_size: int = 5

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
