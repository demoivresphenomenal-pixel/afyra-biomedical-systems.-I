from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.core.config import Settings
from app.core.security import verify_access_token


@pytest.fixture
def signing_material(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()

    class FakeJwksClient:
        def get_signing_key_from_jwt(self, token):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr("app.core.security._jwks_client", lambda url: FakeJwksClient())
    return private_key


def make_token(private_key, **overrides):
    now = datetime.now(timezone.utc)
    claims = {
        "sub": "synthetic-provider-subject",
        "iss": "https://identity.example.invalid/auth/v1",
        "aud": "authenticated",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    claims.update(overrides)
    return jwt.encode(claims, private_key, algorithm="RS256")


def settings():
    return Settings(
        app_env="test",
        auth_issuer="https://identity.example.invalid/auth/v1",
        auth_jwks_url="https://identity.example.invalid/.well-known/jwks.json",
        auth_audience="authenticated",
        auth_allowed_algorithms="RS256",
    )


def test_valid_signed_token_is_verified(signing_material):
    token = make_token(signing_material)
    claims = verify_access_token(token, settings())
    assert claims["sub"] == "synthetic-provider-subject"


def test_wrong_audience_is_rejected(signing_material):
    token = make_token(signing_material, aud="anon")
    with pytest.raises(jwt.InvalidAudienceError):
        verify_access_token(token, settings())


def test_expired_token_is_rejected(signing_material):
    old = datetime.now(timezone.utc) - timedelta(hours=1)
    token = make_token(signing_material, iat=old, exp=old + timedelta(minutes=1))
    with pytest.raises(jwt.ExpiredSignatureError):
        verify_access_token(token, settings())


def test_hs256_is_not_allowed(signing_material):
    bad_settings = settings().model_copy(update={"auth_allowed_algorithms": "HS256"})
    with pytest.raises(Exception, match="unsupported_jwt_algorithm_configuration"):
        verify_access_token("not-a-token", bad_settings)
