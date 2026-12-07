# OP-007 Backend Foundation 03 — Supabase Development E2E

**Status:** Preparation committed; live Supabase execution blocked pending connection and project creation.
**Environment:** Isolated development only. Synthetic identity and facility records only. No patient data.

## Objective

Prove the complete trust path using a real Supabase-issued access token:

1. Supabase Auth issues a signed access token.
2. AFYRA verifies its signature using the project's live JWKS, issuer, audience and time claims.
3. The verified `sub` maps to a pre-provisioned AFYRA `users` row.
4. The requested `X-Facility-ID` resolves to an active membership in AFYRA PostgreSQL.
5. Revoking that membership causes the same still-valid token to receive HTTP 403 from `/api/v1/me`.

This is identity/access-control verification only, not clinical validation.

## A. Create the isolated Supabase project

In the Supabase dashboard, create a new project dedicated to OP-007 development. Use a distinct project name such as `afyra-op007-dev`; do not reuse any production or personal project.

- Select a region from the regions actually offered by Supabase; prefer the lowest-latency available region for the Kenya development team.
- Use a unique, strong database password. Store it in a password manager or deployment secret store, never in Git or chat.
- Keep this project separate from any future staging/production project.
- Do not import production data or real patient information.
- Wait until project provisioning is complete before copying configuration values.

Record these non-secret identifiers:
- Project reference
- Project URL
- Auth issuer
- JWKS URL

Do not share the database password, Supabase secret/service-role key, access token, or signing private key.

## B. Obtain the exact issuer and JWKS URL

Use the newly created project's own dashboard and discovery endpoint. The standard Supabase Auth shape is:

- Issuer: `<PROJECT_URL>/auth/v1`
- JWKS: `<PROJECT_URL>/auth/v1/.well-known/jwks.json`

Treat these as endpoint shapes, not project-specific values. Copy the exact values from the project and verify the JWKS endpoint returns a JSON Web Key Set. Do not substitute the project URL alone for the issuer.

Check the issuer and key set without exposing credentials:

```bash
curl -fsS "$AUTH_JWKS_URL" | python -m json.tool
```

Confirm the JWKS contains the public key matching the algorithm/key ID used by the real access token. Do not publish tokens or decoded personal claims in CI logs.

## C. Configure the API

Set these variables in the isolated API runtime's secret/environment configuration. Keep `backend/.env.example` as a placeholder template; do not commit the real values.

```dotenv
APP_ENV=development
AUTH_PROVIDER_ID=supabase
AUTH_ISSUER=<exact-issuer-from-this-project>
AUTH_JWKS_URL=<exact-jwks-url-from-this-project>
AUTH_AUDIENCE=authenticated
AUTH_ALLOWED_ALGORITHMS=ES256,RS256
AUTH_CLOCK_SKEW_SECONDS=30
DATABASE_URL=<restricted-op007-api-login-connection-string>
```

The database login must inherit `op007_api`, be `NOBYPASSRLS`, and must not be the Supabase `postgres` role. Use a separate privileged migration/admin connection only to apply migrations and provision synthetic fixtures. Never put the service-role key or database admin password in the API runtime.

Apply migrations 001 and 002 to the isolated AFYRA application database using a privileged migration connection. The API runtime should use the restricted login described in Backend Foundation 02.

## D. Create one synthetic Supabase Auth identity

Create a single test user in the project's Auth user administration interface or with a trusted local admin workflow. Use a synthetic mailbox under the reserved `.invalid` domain, for example `op007.synthetic.user@example.invalid`, and mark it confirmed only for this isolated test if the Auth UI requires confirmation.

Copy the Auth user's immutable UUID (the JWT `sub`) from the Auth user record. Do not use email as the identity key. Never paste the access token or admin/service-role secret into this repository.

## E. Provision AFYRA synthetic organization, facility, user and membership

Edit `database/dev/003_op007_synthetic_identity_seed.sql` and replace only the explicit placeholder with the Auth user's UUID. Review the script, then execute it once against the isolated AFYRA development database with a privileged migration/admin connection.

The script creates:
- one synthetic bootstrap administrator used only as the membership grantor;
- one synthetic organization;
- one synthetic facility;
- one AFYRA user mapped to the Supabase provider subject;
- one active `midwife_nurse` membership for access-control testing.

It contains no patient or clinical records. Save the generated facility UUID from the script output; use it as `X-Facility-ID`.

## F. Real-token verification

Obtain a fresh access token by signing in as the synthetic Auth user through the Supabase Auth password-grant flow or a small local test client. Keep the token in a local shell variable or secret manager; never commit it or paste it into ChatGPT.

Call the actual running API:

```bash
curl -i "$API_BASE_URL/api/v1/me" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "X-Facility-ID: $SYNTHETIC_FACILITY_ID"
```

Expected before revocation: HTTP 200, with the provisioned AFYRA user UUID, selected facility UUID/name and `midwife_nurse` role. The response must not derive authorization from JWT role, email, app_metadata, user_metadata, organization_id or facility_id claims.

Also verify:
- no/invalid/expired token -> HTTP 401;
- missing `X-Facility-ID` -> HTTP 400;
- valid token but unknown or unassigned facility -> HTTP 403;
- JWKS/network outage -> fail closed with HTTP 503.

## G. Revoke membership and prove denial

Use the privileged database session to run the revocation statement in `database/dev/003_op007_revoke_synthetic_membership.sql`, substituting the synthetic Auth subject and facility UUID. The revocation must preserve the historical membership row.

Repeat the exact same `GET /api/v1/me` request with the same still-valid Supabase token and facility UUID.

Expected after revocation: **HTTP 403** with `active_facility_membership_required`. A fresh token must not restore access. Regranting access, if needed for another test, must create a new membership row through an authorized provisioning process; do not clear `revoked_at`.

## Acceptance evidence

Attach only sanitized evidence to the PR:
- project reference (not secrets);
- exact issuer and JWKS URL (non-secret);
- migration application result;
- sanitized HTTP status/body for pre-revocation 200 and post-revocation 403;
- timestamp and commit SHA;
- confirmation that the same still-valid token was used for both calls.

Do not attach bearer tokens, passwords, service-role keys, full Auth user exports, or patient data.

## Current execution boundary

The code branch can be prepared and CI-tested without a Supabase account. Creating the hosted project, obtaining its project-specific endpoints, applying the seed, and performing the real-token/revocation test require the Supabase integration to be connected and the project to be provisioned. Until then these acceptance items remain **NOT RUN**, not passed.
