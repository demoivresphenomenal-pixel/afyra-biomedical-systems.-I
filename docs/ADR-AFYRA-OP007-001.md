# ADR-AFYRA-OP007-001 — OP-007 Backend Architecture Baseline

**Status:** Approved baseline for synthetic development  
**Decision date:** 2026-12-07  
**Scope:** OP-007 backend foundation and subsequent controlled implementation

## Decisions

1. PostgreSQL is the selected relational database engine.
2. Supabase PostgreSQL is the leading managed development candidate, not an approved production location for identifiable health data.
3. Supabase Auth is the preferred initial identity candidate, conditional on a later security and deployment review. Identity integration is not part of Backend Foundation 01.
4. FastAPI provides a versioned REST API. Browser clients do not connect directly to privileged database credentials.
5. Authorization uses facility-scoped RBAC, active memberships, resource-level checks and PostgreSQL RLS.
6. Deploy the frontend, API, database and identity service as separate components.
7. Preserve event versioning, idempotency receipts, audit records and transaction-level mutation integrity from OP-007 Build 02.
8. Start with a modular monolith. Do not introduce microservices before a demonstrated requirement.

## Backend Foundation 01 scope

- FastAPI application factory and runtime configuration.
- PostgreSQL connection pool using environment-supplied connection details.
- Liveness and database-readiness endpoints.
- Container definition.
- Automated unit tests and PostgreSQL-backed CI verification.
- Synthetic data only.

## Explicit exclusions

No identity provider integration, login flow, clinical endpoints, event mutation API, live patient data, production database, production hosting or clinical alert activation is included in Foundation 01.

## Security constraints

- Never commit secrets or real connection strings.
- Do not expose privileged database credentials to browser code.
- Use a restricted application database role for subsequent API data access; it must not own protected tables or bypass RLS.
- Database transaction-local identity and facility context must be set only after server-side token validation and membership resolution.
- Production data residency, cross-border processing, retention, backup/restore and privacy review remain release gates.

## Acceptance criteria

- The API starts without requiring an external identity provider.
- Liveness responds independently of database availability.
- Readiness returns success only when PostgreSQL is reachable.
- Readiness fails closed when the database is missing or unavailable.
- CI applies the existing OP-007 migration to a disposable PostgreSQL 16 service and runs the backend tests.
- No live patient data or production service is used.
