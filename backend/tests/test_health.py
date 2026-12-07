from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


class FakeConnection:
    def execute(self, statement: str):
        assert statement == "SELECT 1"


class FakeConnectionContext:
    def __enter__(self):
        return FakeConnection()

    def __exit__(self, exc_type, exc, traceback):
        return False


class FakePool:
    def connection(self):
        return FakeConnectionContext()


class UnavailablePool:
    def connection(self):
        raise RuntimeError("database unavailable")


def test_liveness_does_not_depend_on_database():
    app = create_app(settings=Settings(app_env="test"), manage_pool=False)
    with TestClient(app) as client:
        response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json()["status"] == "alive"


def test_readiness_requires_database_configuration():
    app = create_app(settings=Settings(app_env="test"), manage_pool=False)
    with TestClient(app) as client:
        response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["detail"] == "database_not_configured"


def test_readiness_checks_database_connection():
    app = create_app(
        settings=Settings(app_env="test"),
        pool=FakePool(),
        manage_pool=False,
    )
    with TestClient(app) as client:
        response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json()["database"] == "reachable"


def test_readiness_fails_closed_when_database_is_unavailable():
    app = create_app(
        settings=Settings(app_env="test"),
        pool=UnavailablePool(),
        manage_pool=False,
    )
    with TestClient(app) as client:
        response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["detail"] == "database_unavailable"
