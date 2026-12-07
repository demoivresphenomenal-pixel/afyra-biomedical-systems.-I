from functools import lru_cache
from typing import Any

import jwt
from jwt import PyJWKClient, PyJWTError
from jwt.exceptions import PyJWKClientConnectionError

from app.core.config import Settings


class IdentityConfigurationError(RuntimeError):
    pass


class IdentityProviderUnavailable(RuntimeError):
    pass


@lru_cache(maxsize=8)
def _jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(
        jwks_url,
        cache_jwk_set=True,
        lifespan=300,
        timeout=5,
    )


def verify_access_token(token: str, settings: Settings) -> dict[str, Any]:
    """Verify an asymmetric provider JWT. Claims never grant AFYRA facility roles."""
    if not settings.auth_issuer or not settings.auth_jwks_url:
        raise IdentityConfigurationError("identity_provider_not_configured")

    algorithms = [
        item.strip()
        for item in settings.auth_allowed_algorithms.split(",")
        if item.strip()
    ]
    if not algorithms or any(item not in {"ES256", "RS256"} for item in algorithms):
        raise IdentityConfigurationError("unsupported_jwt_algorithm_configuration")

    try:
        signing_key = _jwks_client(settings.auth_jwks_url).get_signing_key_from_jwt(token)
    except PyJWKClientConnectionError as exc:
        raise IdentityProviderUnavailable("identity_signing_keys_unavailable") from exc

    claims = jwt.decode(
        token,
        signing_key.key,
        algorithms=algorithms,
        issuer=settings.auth_issuer,
        audience=settings.auth_audience,
        leeway=settings.auth_clock_skew_seconds,
        options={
            "require": ["exp", "iat", "sub", "iss", "aud"],
            "verify_signature": True,
            "verify_exp": True,
            "verify_iat": True,
            "verify_iss": True,
            "verify_aud": True,
        },
    )
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.strip():
        raise PyJWTError("missing_subject")
    return claims
