# OP-007 Backend Foundation 02 — Identity and Trusted Facility Context

**Status:** Proposed implementation for synthetic development  
**Identity candidate:** Supabase Auth, asymmetric JWT/JWKS verification  
**Scope:** Verify caller identity and resolve trusted AFYRA facility membership.

## Trust boundaries

1. The identity provider proves the external subject by issuing a signed JWT.
2. FastAPI verifies the signature against configured JWKS, issuer, audience, expiry and issued-at claims. ES256 and RS256 are the only allowed algorithms by default.
3. JWT `sub` is used only as provider subject. Email, `role`, `app_metadata`, `user_metadata`, facility and organization claims are not authorization inputs.
4. AFYRA maps (`identity_provider`, `provider_subject`) to a pre-provisioned `users` row.
5. `X-Facility-ID` is only a selector. The database resolver must return an active membership for that exact facility.
6. The API sets `app.user_id` and `app.facility_id` with transaction-local `set_config(..., true)` on the same connection and transaction used for tenant-scoped queries.
7. The transaction ends after the request; tenant context is not left on a pooled connection.

## Database resolver

Migration `002_op007_identity_context.sql` creates:
- `op007_auth_resolver`: NOLOGIN, narrowly granted SELECT on users/memberships/facilities, BYPASSRLS only for the fixed resolver function.
- `op007_api`: NOLOGIN, NOBYPASSRLS group role with EXECUTE on the resolver.
- `resolve_active_membership(provider, subject, facility_id)`: SECURITY DEFINER, fixed search_path, returns only active roles for one selected facility and an enabled, pre-provisioned user. Multiple active roles are aggregated; revoked memberships are excluded.

Provision a local or deployment login role separately and grant it membership in `op007_api`. Example, executed by a database administrator with a locally chosen password that is never committed:\n\n\`\`\`sql\nCREATE ROLE op007_local_login LOGIN INHERIT NOBYPASSRLS PASSWORD 'choose-a-local-secret';\nGRANT op007_api TO op007_local_login;\n\`\`\`\n\nDo not give the API login role BYPASSRLS or use the postgres superuser for API runtime. Production grants on operational tables require a separate reviewed deployment script.

## Constraints

- No self-registration or automatic AFYRA user provisioning from JWT email/metadata.
- No facility membership inferred from a client-supplied facility ID.
- No role read from JWT claims.
- Disabled users and revoked memberships are denied.
- Identity verification or JWKS availability failures fail closed.
- Never log bearer tokens or full JWT claims.
- Supabase issuer and JWKS URL must come from the actual development project settings, not be guessed.
- No real patient data, production identity tenant or clinical use.

## Endpoint

`GET /api/v1/me` returns the AFYRA user ID, selected active facility and database-authoritative roles. It requires `Authorization: Bearer <access_token>` and `X-Facility-ID: <uuid>`.

## Acceptance

- Missing/invalid token denied.
- Missing facility selector denied.
- Forged JWT role/facility claims cannot override database membership.
- A user cannot select a facility without active membership.
- Tenant context is set transaction-locally only after membership verification.
- PostgreSQL integration test proves resolver returns only active membership rows.
