-- OP-007 Build 02 proposed PostgreSQL schema.
-- Apply only in a controlled development environment after architecture/security review.
-- Authentication credentials are owned by the selected identity provider, never stored here.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  facility_code text NOT NULL,
  display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, facility_code)
);
CREATE TABLE users (
  id uuid PRIMARY KEY,
  identity_provider text NOT NULL,
  provider_subject text NOT NULL,
  email text NOT NULL,
  display_name text,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (identity_provider, provider_subject)
);
CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  role text NOT NULL CHECK (role IN ('facility_admin','clinician','midwife_nurse','auditor')),
  granted_by uuid REFERENCES users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE (user_id, facility_id, role)
);
CREATE TABLE protocol_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol_code text NOT NULL,
  version_label text NOT NULL,
  source_title text NOT NULL,
  source_url text NOT NULL,
  source_published_on date,
  rules_json jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','clinical_review','approved_for_synthetic_test','approved_for_clinical_use','retired')),
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (protocol_code, version_label)
);
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  ward_code text NOT NULL,
  event_code text NOT NULL,
  started_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('open','closed')),
  protocol_version_id uuid REFERENCES protocol_versions(id),
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (facility_id, event_code)
);
CREATE TABLE measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id),
  value numeric(10,2) NOT NULL CHECK (value > 0),
  unit text NOT NULL CHECK (unit = 'mL'),
  method text NOT NULL,
  measured_at timestamptz NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  client_operation_id uuid UNIQUE
);
CREATE TABLE observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id),
  parameter text NOT NULL CHECK (parameter IN ('pulse_rate','systolic_bp','diastolic_bp','respiratory_rate','temperature','spo2','other')),
  value numeric(10,2) NOT NULL,
  unit text NOT NULL,
  measured_at timestamptz NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  client_operation_id uuid UNIQUE
);
CREATE TABLE workflow_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id),
  item_code text NOT NULL,
  status text NOT NULL,
  note text,
  occurred_at timestamptz NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  client_operation_id uuid UNIQUE
);
CREATE TABLE readiness_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id),
  item_code text NOT NULL,
  status text NOT NULL CHECK (status IN ('not_checked','available','low','unavailable')),
  checked_at timestamptz NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users(id),
  client_operation_id uuid UNIQUE
);
CREATE TABLE alert_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id),
  protocol_version_id uuid NOT NULL REFERENCES protocol_versions(id),
  rule_code text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('informational','review_required','urgent_review')),
  state text NOT NULL CHECK (state IN ('triggered','acknowledged','resolved','superseded')),
  trigger_snapshot jsonb NOT NULL,
  triggered_at timestamptz NOT NULL,
  acknowledged_by uuid REFERENCES users(id),
  acknowledged_at timestamptz,
  resolution_note text,
  resolved_by uuid REFERENCES users(id),
  resolved_at timestamptz,
  environment text NOT NULL CHECK (environment IN ('synthetic','clinical')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  event_id uuid REFERENCES events(id),
  actor_user_id uuid REFERENCES users(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  request_id text,
  before_snapshot jsonb,
  after_snapshot jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE sync_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  user_id uuid NOT NULL REFERENCES users(id),
  client_operation_id uuid NOT NULL UNIQUE,
  entity_type text NOT NULL,
  entity_id uuid,
  base_version integer,
  payload jsonb NOT NULL,
  state text NOT NULL CHECK (state IN ('queued','accepted','conflict','rejected')),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  conflict_reason text
);

CREATE INDEX events_facility_started_idx ON events(facility_id, started_at DESC);
CREATE INDEX measurements_event_time_idx ON measurements(event_id, measured_at);
CREATE INDEX observations_event_time_idx ON observations(event_id, measured_at);
CREATE INDEX audit_event_time_idx ON audit_events(event_id, occurred_at DESC);
CREATE INDEX alerts_event_state_idx ON alert_instances(event_id, state, triggered_at DESC);
CREATE INDEX sync_state_received_idx ON sync_operations(state, received_at);

-- Append-only protection: application role must not own these tables or bypass triggers.
CREATE OR REPLACE FUNCTION reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END;
$$;
CREATE TRIGGER audit_events_no_update_delete
BEFORE UPDATE OR DELETE ON audit_events
FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();

-- IMPORTANT deployment tasks not encoded here:
-- 1) Enable and FORCE row-level security on every facility-scoped table.
-- 2) Policies must derive facility membership from verified server-side identity.
-- 3) Restrict audit_events INSERT to trusted server functions; deny UPDATE/DELETE to app roles.
-- 4) Configure managed encryption at rest, TLS, backup encryption and secret management.
-- 5) Add transactionally consistent audit writes and optimistic version checks.
-- 6) Never expose a service-role/database-owner credential to browser code.
