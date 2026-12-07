import os

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


DATABASE_URL = os.getenv("DATABASE_URL")


@pytest.mark.skipif(not DATABASE_URL, reason="DATABASE_URL is only set in PostgreSQL CI")
def test_api_connects_to_postgres_and_reports_ready():
    settings = Settings(
        app_env="test",
        database_url=DATABASE_URL,
        db_pool_min_size=1,
        db_pool_max_size=2,
    )
    app = create_app(settings=settings)
    with TestClient(app) as client:
        response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "reachable"}
