# OP-007 Build 02 — Governed Data Architecture & Synthetic Alert Simulation

**Status:** Draft engineering increment on feature branch  
**Data mode:** Synthetic data only  
**Clinical status:** Not approved for clinical use  
**Alert rule version:** OP007-PPH-SIM-0.1

## Interface and synthetic evaluator
- The Alerts · simulation tab is a provisional rule simulator only.
- Cumulative entered loss >= 500 mL produces a synthetic rule trigger.
- Cumulative entered loss >= 300 mL plus at least one configured observation comparison produces a synthetic rule trigger.
- Comparisons: pulse >100 bpm, systolic BP <100 mmHg, diastolic BP <60 mmHg, or shock index (pulse/systolic BP) >1 where both values exist and systolic BP is positive.
- The latest timestamped observation per parameter is selected. Missing observations remain missing.
- Observation freshness is **not assessed**. No freshness window has been approved, so the interface must not imply that stale data is handled.
- Input validation checks units and broad engineering input bounds. These are data-quality guardrails, not clinical reference ranges or diagnostic thresholds.
- Alert evaluator and input validation are separate ES modules with Node built-in automated tests.

## Clinical reference basis and limitations
1. WHO. Consolidated guidelines for the prevention, diagnosis and treatment of postpartum haemorrhage (2025): https://www.who.int/publications/i/item/9789240115637
2. Kenya Ministry of Health. Basic Obstetric Protocols (2026). The controlled source file, publication metadata, exact relevant sections/pages and locally approved interpretation remain to be verified.

The current comparisons are provisional software translations for synthetic tests. They are not a clinician-authored or validated clinical rule set. Qualified Kenyan maternity clinical governance must verify definitions, measurement methods, timing, observation freshness, exclusions, intended use, workflow fit and escalation language before any clinical activation.

## SQL schema and tenant integrity
- Every event-scoped child row carries facility_id and uses a composite foreign key to events(id, facility_id). This prevents cross-facility parent-child mismatches at the relational layer.
- RLS is enabled and forced for memberships and facility-scoped event tables. Policies bind access to transaction-local app.user_id and app.facility_id values and require an active membership. The API must set these values only after validating a signed identity-provider token and active membership.
- The application database role must not own tables, have BYPASSRLS, or possess DDL/TRUNCATE privileges. Direct browser-to-database access is prohibited.
- Organization, facility, user and protocol-catalog administration tables are not exposed through broad application grants; use narrow server-side operations.
- This migration is a fresh-schema development proposal. It has not been run against PostgreSQL, reviewed by a DBA, or tested for rollback/restore. Do not apply it to a production database.

## Event versioning, concurrency and idempotency contract
Every event-scoped mutation uses the following transaction contract:

1. The authenticated API derives user_id and facility_id from the verified session and confirms active membership.
2. The client supplies a UUID client_operation_id, event_id, entity_type, base_version and canonical JSON payload.
3. The API starts a database transaction and sets transaction-local app.user_id and app.facility_id.
4. Call begin_event_operation(...). The function inserts the globally unique operation receipt, locks the event row FOR UPDATE, checks that the event is open and that events.version equals base_version, then increments version exactly once.
5. Only an outcome of accepted permits the entity write. Insert/update the relevant measurement, observation, workflow, readiness or alert row and insert its audit event in the SAME transaction, with request_id equal to client_operation_id::text.
6. Call complete_event_operation(receipt_id, entity_id, response) before COMMIT.
7. A deferred constraint trigger rejects a transaction that attempts to commit a receipt still in processing state. Any failed mutation/audit/completion step must roll back the version increment and all writes.
8. If the client retries the same client_operation_id with the same user, facility, event, entity type and payload hash, the server returns the prior receipt/result without applying the mutation again. Reusing the UUID with a different payload or context returns idempotency_key_reuse and is rejected.
9. If base_version is stale, the function returns conflict and current_version; the attempted write is not applied. The client must preserve the proposed change for review and submit a new operation UUID only after resolving the conflict. Never silently last-write-wins for observations or measurements.
10. The version guard rejects direct event updates unless the transaction has passed through the version-check function. Event creation is a separate transaction with unique facility/event code and an initial audit entry.

The global unique client_operation_id spans all mutation entity types. The database deferred audit constraint requires an audit_events row with matching facility_id, event_id and request_id before an applied receipt can commit. Each child table also has a unique client_operation_id as a second duplicate barrier. The receipt payload is retained for deterministic duplicate comparison and operational troubleshooting; do not put patient identifiers or sensitive data in it while the system is synthetic-only.

## Membership lifecycle
- Membership rows are historical grants, not a single mutable user/facility/role slot.
- At most one active membership per user, facility and role is enforced by a partial unique index.
- Revocation sets revoked_at and revoked_by; it does not delete the grant.
- Rejoining after revocation inserts a new membership row with a new ID and fresh grant metadata. Do not clear revoked_at on the historical row.
- Role changes revoke the old role grant and create a new grant in one controlled administrative transaction.
- Membership administration must be a server-side privileged workflow with actor authorization and audit logging. A user's own membership row does not grant authority to grant/revoke other users.

## Observation validation contract
The frontend and database enforce matching parameter/unit pairs and engineering input bounds:

| Parameter | Required unit | Input bounds |
|---|---|---:|
| Pulse rate | bpm | 20–300 |
| Systolic blood pressure | mmHg | 30–300 |
| Diastolic blood pressure | mmHg | 10–200 |
| Respiratory rate | /min | 1–100 |
| Temperature | °C | 25–45 |
| Oxygen saturation | % | 0–100 |
| Other | User-supplied, 1–16 chars | -100,000–100,000 |

These broad bounds catch malformed values only. They are not clinical normal ranges, alert thresholds, or advice. Backend request validation must repeat the checks; never rely on browser validation alone.

## Protocol JSON schema and approval lifecycle
Version 1 protocol JSON has exactly this top-level shape:
```json
{
  "schemaVersion": "1",
  "rules": [
    {
      "code": "RULE_CODE",
      "description": "Human-readable rule description",
      "condition": {
        "metric": "blood_loss_ml",
        "operator": "gte",
        "value": 500
      }
    }
  ]
}
```
Allowed metrics: blood_loss_ml, pulse_rate_bpm, systolic_bp_mmhg, diastolic_bp_mmhg, shock_index. Allowed operators: gt, gte, lt, lte, eq. SQL enforces required keys, types, allowed metric/operator values and numeric condition values. The backend must additionally validate against a version-controlled JSON Schema (Draft 2020-12) before persistence, reject unknown fields, enforce rule-code uniqueness and validate metric-specific units/value semantics.

Protocol status may be draft, clinical_review, approved_for_synthetic_test or retired. Clinical approval status is deliberately absent. A transition to approved_for_synthetic_test requires an immutable approval record with named reviewer, reviewer role, evidence reference, rationale and timestamp. Approval records are append-only. The API must verify reviewer authorization independently; a caller-supplied role string is not proof of authority. Retired versions cannot be reactivated; create a new version instead.

## Audit integrity
- Audit rows are append-only at the trigger layer for UPDATE, DELETE and TRUNCATE.
- The API must restrict audit INSERT to trusted server transactions and include actor, facility, event, request ID, entity, action and appropriate before/after snapshots.
- The database application role must not own the table, bypass triggers, or have DDL/TRUNCATE privileges.
- Export audit records to separately controlled, monitored retention storage. Database-owner compromise remains outside the protection of ordinary triggers.

## Offline and sync boundary
No offline synchronization is implemented. A future sync service must use stable operation UUIDs, encrypted local storage only after device/key design approval, server-side membership checks, schema validation, the same transaction/idempotency/version contract, explicit conflict preservation and bounded retry. No silent last-write-wins.

## Automated verification
Run:
```bash
node --test tests/op007-build02.test.mjs
npm install
npm run build
```
GitHub Actions workflow `.github/workflows/op007-build02.yml` runs the synthetic tests and Vite production build on pull requests and pushes to the feature/main branches.

## Deliberate exclusions and next gate
- No patient or live facility data; no clinical use.
- No clinical alert delivery, notifications, alarms, diagnosis or treatment recommendations.
- No authentication provider, backend API or live database connected yet.
- No encryption, regulatory compliance, clinical validation or certification claim.
- No clinical alert activation or live protocol approval path.
- Next: run CI, browser-based functional/responsive/accessibility QA, and a PostgreSQL migration test in an isolated disposable database. Only after these gates should database and identity-provider selection begin.
