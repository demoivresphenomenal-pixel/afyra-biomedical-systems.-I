# OP-007 Build 02 — Governed Data Architecture & Synthetic Alert Simulation

**Status:** Draft engineering increment on feature branch  
**Data mode:** Synthetic data only  
**Clinical status:** Not approved for clinical use  
**Alert rule version:** OP007-PPH-SIM-0.1

## What changed in this branch
- Adds an Alerts · simulation tab to the OP-007 local prototype.
- Evaluates cumulative entered blood loss >= 500 mL.
- Evaluates cumulative entered blood loss >= 300 mL plus at least one configured observation trigger.
- Configured observation comparisons: pulse >100 bpm, systolic BP <100 mmHg, diastolic BP <60 mmHg, or shock index (pulse / systolic BP) >1 when both values are present and systolic BP is positive.
- Uses the latest entered observation per parameter. Missing observations are not treated as normal.
- Shows measured inputs and rule IDs alongside synthetic triggers.
- Adds a proposed PostgreSQL relational schema for organizations, facilities, users, memberships, events, measurements, observations, workflow entries, readiness checks, protocol versions, alert instances, audit events and sync operations.

## Clinical reference basis
1. World Health Organization. Consolidated guidelines for the prevention, diagnosis and treatment of postpartum haemorrhage (2025). https://www.who.int/publications/i/item/9789240115637
2. Kenya Ministry of Health. Basic Obstetric Protocols (2026). The exact controlled document, publication metadata, relevant section/page and locally approved interpretation must be captured in the protocol register before release.

The conditions above are a preliminary software translation for synthetic testing. They are not a substitute for a clinician-authored rule specification. Before clinical activation, a qualified Kenyan maternity clinical governance group must verify source text, definitions, measurement methods, timing, observation freshness, exclusions, escalation wording and workflow fit; approve a versioned rule specification; and document sign-off.

## Deliberate exclusions
- No patient data, real facility data or clinical deployment.
- No clinical alert delivery, push notification, audible alarm or treatment recommendation.
- No authentication or server-backed persistence in this branch.
- No encryption claim for current browser-local records.
- No live offline synchronization.
- The proposed SQL migration has not been applied to a database and is not production-ready.
- No claim of regulatory approval, clinical validation, ISO certification or health-information exchange integration.

## Database design notes
- Identity credentials remain with a selected identity provider; the application stores provider subject references only.
- Every clinical/event record is facility-scoped. Server-side authorization must verify active membership on every read and write.
- The proposed append-only audit trigger is a guardrail, not a complete tamper-proof audit architecture. Database owners and privileged administrators can still alter infrastructure; use restricted roles, external log export/retention and monitoring.
- Use optimistic concurrency through events.version and idempotency through client_operation_id for safe retry.
- Never resolve concurrent edits with silent last-write-wins for clinical measurements. Preserve both submissions and create a reviewable conflict.
- Offline payloads must be encrypted on the device before real data is permitted. Device loss, shared-device access and local key lifecycle need threat assessment.
- Enable and FORCE PostgreSQL row-level security for all facility-scoped tables before institutional data is loaded. Policies must use verified server-side identity and be tested for cross-facility leakage.
- Apply encryption at rest through managed database/storage services, TLS in transit, encrypted backups, key rotation and secret management. Never put privileged database keys in frontend code.

## Role boundary proposal
| Role | Read | Create/update | Administrative rights |
|---|---|---|---|
| Facility administrator | Assigned facility | Operational metadata and membership requests | Manage facility users/roles; cannot alter audit history |
| Clinician | Assigned facility | Event observations, measurements and workflow records | No user administration |
| Midwife/nurse | Assigned facility | Event observations, measurements and workflow records | No user administration |
| Auditor | Explicitly assigned facility | No clinical record edits | Read audit trail and export permitted records |

Role names do not by themselves grant permission. Enforce least privilege and facility membership in server-side policy. Consider separate permissions for closing/reopening events, protocol management and export.

## Offline synchronization contract
1. Generate a stable UUID for every client operation.
2. Store queued operations in encrypted local storage only after device/key design is approved.
3. Send operations with user identity, facility context, client operation ID, entity ID and base version.
4. Server authenticates the session, verifies active membership, validates schema and authorization, then processes idempotently.
5. If the base version is current, commit the operation and audit record in one transaction.
6. If the base version is stale, mark conflict; retain both versions and require authorized review. Never silently overwrite a measurement or observation.
7. Retry transient network errors with bounded backoff; do not automatically retry authorization or validation failures.
8. Record sync status and last successful synchronization; show unsynced/conflicted records clearly.

## Required verification before a clinical pilot
- Security threat model and privacy impact assessment.
- Kenyan Data Protection Act / ODPC obligations and Digital Health Act / Digital Health Agency requirements assessed by qualified counsel/privacy lead.
- Intended-purpose and medical-device regulatory classification assessed with the relevant Kenyan regulator where applicable.
- Clinical protocol review and signed rule verification.
- Facility/county governance approval, data-sharing agreement and retention policy.
- Authentication/session tests, role matrix tests, cross-tenant isolation tests and account-revocation tests.
- Server validation, audit integrity, backup/restore and incident-response tests.
- Offline replay, duplicate submission, clock skew, conflict and device-loss tests.
- Usability testing with representative maternity staff using synthetic scenarios.
- Independent clinical safety review before any real patient data or alert use.

## Synthetic acceptance tests
1. Empty event: no trigger; interface explicitly says this does not indicate safety.
2. 299 mL: no blood-loss trigger.
3. 300 mL with no observation trigger: no combined trigger.
4. 300 mL plus pulse 101 bpm: combined synthetic trigger.
5. 300 mL plus systolic BP 99 mmHg: combined synthetic trigger.
6. 300 mL plus diastolic BP 59 mmHg: combined synthetic trigger.
7. 300 mL plus pulse 100 bpm and systolic BP 100 mmHg: no strict-greater/strict-less trigger.
8. 300 mL plus pulse 101 and systolic BP 100: shock index >1; combined trigger.
9. 500 mL with no observations: blood-loss trigger.
10. Remove the latest abnormal observation: evaluation recalculates from the latest remaining observation.
11. Missing observations remain explicitly missing, never inferred normal.
12. Reload page: synthetic event and alert evaluation remain reproducible from the local event record.

## Next engineering gate
Do not connect a live database or enable clinical alerts merely because the schema and simulator exist. First select hosting/database and identity provider, review their security/data residency/contract terms, implement server-side authorization and RLS, then complete verification and governance gates above.