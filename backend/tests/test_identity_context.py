from uuid import UUID

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.security import IdentityProviderUnavailable
from app.main import create_app


USER_ID = UUID("11111111-1111-4111-8111-111111111111")
FACILITY_ID = UUID("22222222-2222-4222-8222-222222222222")
OTHER_FACILITY_ID = UUID("33333333-3333-4333-8333-333333333333")


class FakeConnection:
    def __init__(self, memberships):
        self.memberships = memberships
        self.local_context = None
        self.requested_facility = None

    def execute(self, query, params=None):
        if "resolve_active_membership" in query:
            self.requested_facility = params[2]
            return self
        if "set_config('app.user_id'" in query:
            self.local_context = params
            return self
        raise AssertionError(f"Unexpected SQL: {query}")

    def fetchone(self):
        return next((row for row in self.memberships if row[1] == self.requested_facility), None)

    def transaction(self):
        return FakeTransaction()


class FakeTransaction:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class FakeConnectionManager:
    def __init__(self, connection):
        self.connection_value = connection

    def __enter__(self):
        return self.connection_value

    def __exit__(self, exc_type, exc, tb):
        return False


class FakePool:
    def __init__(self, connection):
        self.connection_value = connection

    def connection(self):
        return FakeConnectionManager(self.connection_value)


def fake_verifier(token, settings):
    if token != "valid-test-token":
        from jwt import InvalidTokenError
        raise InvalidTokenError("invalid test token")
    return {
        "sub": "provider-subject-123",
        "role": "service_role",
        "app_metadata": {"role": "platform_admin"},
        "facility_id": str(OTHER_FACILITY_ID),
    }


def make_app(memberships, verifier=fake_verifier):
    connection = FakeConnection(memberships)
    app = create_app(
        settings=Settings(app_env="test", auth_provider_id="supabase"),
        pool=FakePool(connection),
        manage_pool=False,
        token_verifier=verifier,
    )
    return app, connection


def request_me(client, token="valid-test-token", facility=FACILITY_ID):
    headers = {"X-Facility-ID": str(facility)}
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    return client.get("/api/v1/me", headers=headers)


def test_missing_bearer_token_is_rejected():
    app, _ = make_app([])
    with TestClient(app) as client:
        response = request_me(client, token=None)
    assert response.status_code == 401


def test_missing_facility_selector_is_rejected():
    app, _ = make_app([])
    with TestClient(app) as client:
        response = client.get("/api/v1/me", headers={"Authorization": "Bearer valid-test-token"})
    assert response.status_code == 400
    assert response.json()["detail"] == "x_facility_id_required"


def test_invalid_token_is_rejected():
    app, _ = make_app([])
    with TestClient(app) as client:
        response = request_me(client, token="invalid")
    assert response.status_code == 401


def test_jwks_outage_fails_closed_as_service_unavailable():
    def unavailable(token, settings):
        raise IdentityProviderUnavailable("identity_signing_keys_unavailable")

    app, _ = make_app([], verifier=unavailable)
    with TestClient(app) as client:
        response = request_me(client)
    assert response.status_code == 503


def test_database_membership_overrides_forged_jwt_role_and_facility():
    app, connection = make_app([(USER_ID, FACILITY_ID, ["clinician"], "Synthetic Facility A")])
    with TestClient(app) as client:
        response = request_me(client)
    assert response.status_code == 200
    assert response.json()["user_id"] == str(USER_ID)
    assert response.json()["facility_id"] == str(FACILITY_ID)
    assert response.json()["roles"] == ["clinician"]
    assert connection.local_context == (str(USER_ID), str(FACILITY_ID))


def test_user_cannot_select_facility_without_active_membership():
    app, connection = make_app([(USER_ID, FACILITY_ID, "clinician", "Synthetic Facility A")])
    with TestClient(app) as client:
        response = request_me(client, facility=OTHER_FACILITY_ID)
    assert response.status_code == 403
    assert connection.local_context is None
