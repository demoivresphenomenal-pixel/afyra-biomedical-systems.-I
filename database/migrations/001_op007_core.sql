-- OP-007 Build 02 hardened PostgreSQL foundation.
-- Fresh-schema development migration only; review before applying anywhere.
-- Each accepted write MUST run begin_event_operation, entity mutation, audit insert,
-- complete_event_operation and COMMIT in one transaction. Any failure => ROLLBACK.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE organizations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 160),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE facilities(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL REFERENCES organizations(id),facility_code text NOT NULL CHECK(facility_code ~ '^[A-Za-z0-9_-]{2,32}$'),display_name text NOT NULL CHECK(length(btrim(display_name)) BETWEEN 1 AND 160),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(organization_id,facility_code),UNIQUE(id,organization_id));
CREATE TABLE users(id uuid PRIMARY KEY,identity_provider text NOT NULL CHECK(length(btrim(identity_provider)) BETWEEN 1 AND 80),provider_subject text NOT NULL CHECK(length(btrim(provider_subject)) BETWEEN 1 AND 255),email text NOT NULL CHECK(length(btrim(email)) BETWEEN 3 AND 320),display_name text CHECK(display_name IS NULL OR length(display_name)<=160),disabled_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(identity_provider,provider_subject));
-- Revocation preserves history. Rejoining inserts a NEW membership row.
CREATE TABLE memberships(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),facility_id uuid NOT NULL REFERENCES facilities(id),role text NOT NULL CHECK(role IN('facility_admin','clinician','midwife_nurse','auditor')),granted_by uuid NOT NULL REFERENCES users(id),granted_at timestamptz NOT NULL DEFAULT now(),revoked_by uuid REFERENCES users(id),revoked_at timestamptz,CHECK((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)));
CREATE UNIQUE INDEX memberships_one_active_role_idx ON memberships(user_id,facility_id,role) WHERE revoked_at IS NULL;
CREATE INDEX memberships_user_active_idx ON memberships(user_id,facility_id) WHERE revoked_at IS NULL;
-- Clinical approval is intentionally not representable in this migration.
CREATE TABLE protocol_versions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),protocol_code text NOT NULL CHECK(protocol_code ~ '^[A-Z0-9_-]{2,40}$'),version_label text NOT NULL CHECK(length(btrim(version_label)) BETWEEN 1 AND 40),source_title text NOT NULL CHECK(length(btrim(source_title)) BETWEEN 1 AND 240),source_url text NOT NULL CHECK(source_url ~ '^https://'),source_published_on date,rules_json jsonb NOT NULL CHECK(jsonb_typeof(rules_json)='object'),status text NOT NULL CHECK(status IN('draft','clinical_review','approved_for_synthetic_test','retired')),created_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(protocol_code,version_label),CHECK(rules_json ? 'schemaVersion' AND rules_json ? 'rules'),CHECK(jsonb_typeof(rules_json->'schemaVersion')='string'),CHECK(jsonb_typeof(rules_json->'rules')='array'));
CREATE TABLE protocol_approvals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),protocol_version_id uuid NOT NULL REFERENCES protocol_versions(id),approval_scope text NOT NULL CHECK(approval_scope='synthetic_test'),decision text NOT NULL CHECK(decision IN('approved','rejected','withdrawn')),reviewer_user_id uuid NOT NULL REFERENCES users(id),reviewer_role text NOT NULL CHECK(reviewer_role IN('clinical_reviewer','protocol_governance')),evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 500),rationale text NOT NULL CHECK(length(btrim(rationale)) BETWEEN 1 AND 2000),decided_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),facility_id uuid NOT NULL REFERENCES facilities(id),ward_code text NOT NULL CHECK(ward_code ~ '^[A-Za-z0-9_-]{2,32}$'),event_code text NOT NULL CHECK(event_code ~ '^[A-Za-z0-9_-]{2,64}$'),started_at timestamptz NOT NULL,status text NOT NULL CHECK(status IN('open','closed')),protocol_version_id uuid REFERENCES protocol_versions(id),created_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),version integer NOT NULL DEFAULT 1 CHECK(version>0),UNIQUE(facility_id,event_code),UNIQUE(id,facility_id));
-- One globally unique idempotency ledger covers every event-scoped write type.
CREATE TABLE operation_receipts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),facility_id uuid NOT NULL REFERENCES facilities(id),user_id uuid NOT NULL REFERENCES users(id),client_operation_id uuid NOT NULL UNIQUE,event_id uuid NOT NULL,entity_type text NOT NULL CHECK(entity_type IN('event','measurement','observation','workflow_entry','readiness_check','alert_instance')),entity_id uuid,base_version integer NOT NULL CHECK(base_version>0),payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),payload_sha256 text NOT NULL CHECK(payload_sha256 ~ '^[0-9a-f]{64}$'),state text NOT NULL CHECK(state IN('processing','applied','conflict','rejected')),received_at timestamptz NOT NULL DEFAULT now(),completed_at timestamptz,response jsonb,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id),CHECK((state='processing' AND completed_at IS NULL) OR (state<>'processing' AND completed_at IS NOT NULL)));
CREATE INDEX operation_receipts_event_idx ON operation_receipts(event_id,received_at DESC);
CREATE TABLE measurements(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid NOT NULL,facility_id uuid NOT NULL,value numeric(10,2) NOT NULL CHECK(value>0 AND value<=100000),unit text NOT NULL CHECK(unit='mL'),method text NOT NULL CHECK(method IN('calibrated_drape','gravimetric','other_documented')),measured_at timestamptz NOT NULL,recorded_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),client_operation_id uuid NOT NULL UNIQUE,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id));
CREATE TABLE observations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid NOT NULL,facility_id uuid NOT NULL,parameter text NOT NULL CHECK(parameter IN('pulse_rate','systolic_bp','diastolic_bp','respiratory_rate','temperature','spo2','other')),value numeric(10,2) NOT NULL,unit text NOT NULL,measured_at timestamptz NOT NULL,recorded_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),client_operation_id uuid NOT NULL UNIQUE,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id),CHECK((parameter='pulse_rate' AND unit='bpm' AND value BETWEEN 20 AND 300) OR (parameter='systolic_bp' AND unit='mmHg' AND value BETWEEN 30 AND 300) OR (parameter='diastolic_bp' AND unit='mmHg' AND value BETWEEN 10 AND 200) OR (parameter='respiratory_rate' AND unit='/min' AND value BETWEEN 1 AND 100) OR (parameter='temperature' AND unit='°C' AND value BETWEEN 25 AND 45) OR (parameter='spo2' AND unit='%' AND value BETWEEN 0 AND 100) OR (parameter='other' AND length(btrim(unit)) BETWEEN 1 AND 16 AND value BETWEEN -100000 AND 100000)));
CREATE TABLE workflow_entries(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid NOT NULL,facility_id uuid NOT NULL,item_code text NOT NULL CHECK(item_code ~ '^[a-z0-9_-]{2,64}$'),status text NOT NULL CHECK(status IN('documented','not_documented','not_applicable')),note text CHECK(note IS NULL OR length(note)<=500),occurred_at timestamptz NOT NULL,recorded_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),client_operation_id uuid NOT NULL UNIQUE,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id));
CREATE TABLE readiness_checks(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid NOT NULL,facility_id uuid NOT NULL,item_code text NOT NULL CHECK(item_code ~ '^[a-z0-9_-]{2,64}$'),status text NOT NULL CHECK(status IN('not_checked','available','low','unavailable')),checked_at timestamptz NOT NULL,recorded_by uuid NOT NULL REFERENCES users(id),client_operation_id uuid NOT NULL UNIQUE,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id));
CREATE TABLE alert_instances(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid NOT NULL,facility_id uuid NOT NULL,protocol_version_id uuid NOT NULL REFERENCES protocol_versions(id),rule_code text NOT NULL CHECK(rule_code ~ '^[A-Z0-9_-]{2,64}$'),severity text NOT NULL CHECK(severity IN('informational','review_required','urgent_review')),state text NOT NULL CHECK(state IN('triggered','acknowledged','resolved','superseded')),trigger_snapshot jsonb NOT NULL CHECK(jsonb_typeof(trigger_snapshot)='object'),triggered_at timestamptz NOT NULL,acknowledged_by uuid REFERENCES users(id),acknowledged_at timestamptz,resolution_note text CHECK(resolution_note IS NULL OR length(resolution_note)<=1000),resolved_by uuid REFERENCES users(id),resolved_at timestamptz,environment text NOT NULL DEFAULT 'synthetic' CHECK(environment='synthetic'),client_operation_id uuid NOT NULL UNIQUE,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id));
CREATE TABLE audit_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),facility_id uuid NOT NULL REFERENCES facilities(id),event_id uuid,actor_user_id uuid REFERENCES users(id),action text NOT NULL CHECK(length(btrim(action)) BETWEEN 1 AND 100),entity_type text NOT NULL CHECK(length(btrim(entity_type)) BETWEEN 1 AND 80),entity_id uuid,occurred_at timestamptz NOT NULL DEFAULT now(),request_id text,before_snapshot jsonb,after_snapshot jsonb,metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(metadata)='object'),FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id));
CREATE TABLE sync_operations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),facility_id uuid NOT NULL REFERENCES facilities(id),user_id uuid NOT NULL REFERENCES users(id),client_operation_id uuid NOT NULL UNIQUE,entity_type text NOT NULL CHECK(entity_type IN('event','measurement','observation','workflow_entry','readiness_check','alert_instance')),entity_id uuid,event_id uuid,base_version integer NOT NULL CHECK(base_version>0),payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),state text NOT NULL CHECK(state IN('queued','accepted','conflict','rejected')),received_at timestamptz NOT NULL DEFAULT now(),processed_at timestamptz,conflict_reason text,FOREIGN KEY(event_id,facility_id) REFERENCES events(id,facility_id));
CREATE OR REPLACE FUNCTION guard_event_version_increment() RETURNS trigger LANGUAGE plpgsql AS $version_guard$
BEGIN
 IF NEW.version <> OLD.version + 1 OR current_setting('app.event_write_version',true) IS DISTINCT FROM OLD.version::text THEN
  RAISE EXCEPTION 'event writes require begin_event_operation with the current base version';
 END IF;
 RETURN NEW;
END
$version_guard$;
CREATE TRIGGER events_version_guard BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION guard_event_version_increment();
CREATE INDEX events_facility_started_idx ON events(facility_id,started_at DESC);
CREATE INDEX measurements_event_time_idx ON measurements(event_id,measured_at);
CREATE INDEX observations_event_time_idx ON observations(event_id,measured_at);
CREATE INDEX audit_event_time_idx ON audit_events(event_id,occurred_at DESC);
CREATE INDEX alerts_event_state_idx ON alert_instances(event_id,state,triggered_at DESC);
CREATE INDEX sync_state_received_idx ON sync_operations(state,received_at);

-- Version-1 protocol JSON contract: {schemaVersion:"1",rules:[{code,description,condition:{...}}]}.
CREATE OR REPLACE FUNCTION validate_protocol_rules_json() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r jsonb;
BEGIN
 IF jsonb_typeof(NEW.rules_json)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(NEW.rules_json))<>2 OR NEW.rules_json->>'schemaVersion'<>'1' OR jsonb_typeof(NEW.rules_json->'rules')<>'array' THEN RAISE EXCEPTION 'rules_json must match OP007 protocol schema version 1'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(NEW.rules_json->'rules') LOOP
  IF jsonb_typeof(r)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(r))<>3 OR NOT(r ?& ARRAY['code','description','condition']) OR jsonb_typeof(r->'code')<>'string' OR jsonb_typeof(r->'description')<>'string' OR jsonb_typeof(r->'condition')<>'object' OR length(r->>'code') NOT BETWEEN 2 AND 64 OR length(r->>'description') NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'each rule requires exactly code, description and condition'; END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(r->'condition'))<>3 OR NOT((r->'condition') ?& ARRAY['metric','operator','value']) OR jsonb_typeof(r->'condition'->'metric')<>'string' OR jsonb_typeof(r->'condition'->'operator')<>'string' OR jsonb_typeof(r->'condition'->'value')<>'number' OR r->'condition'->>'metric' NOT IN('blood_loss_ml','pulse_rate_bpm','systolic_bp_mmhg','diastolic_bp_mmhg','shock_index') OR r->'condition'->>'operator' NOT IN('gt','gte','lt','lte','eq') THEN RAISE EXCEPTION 'condition must contain supported metric, operator and numeric value'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER protocol_rules_validate BEFORE INSERT OR UPDATE OF rules_json ON protocol_versions FOR EACH ROW EXECUTE FUNCTION validate_protocol_rules_json();
CREATE OR REPLACE FUNCTION guard_protocol_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='approved_for_synthetic_test' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) AND NOT EXISTS(SELECT 1 FROM protocol_approvals p WHERE p.protocol_version_id=NEW.id AND p.approval_scope='synthetic_test' AND p.decision='approved') THEN RAISE EXCEPTION 'synthetic-test approval record required'; END IF;
 IF TG_OP='UPDATE' AND OLD.status='retired' AND NEW.status<>'retired' THEN RAISE EXCEPTION 'retired protocols cannot be reactivated'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protocol_status_guard BEFORE INSERT OR UPDATE OF status ON protocol_versions FOR EACH ROW EXECUTE FUNCTION guard_protocol_status();

CREATE OR REPLACE FUNCTION reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_events is append-only'; END $$;
CREATE TRIGGER audit_events_no_update_delete BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();
CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_mutation();
CREATE TRIGGER protocol_approvals_immutable BEFORE UPDATE OR DELETE ON protocol_approvals FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();
CREATE TRIGGER protocol_approvals_no_truncate BEFORE TRUNCATE ON protocol_approvals FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_mutation();

-- Reserve idempotency key, lock event, compare base version and increment atomically.
CREATE OR REPLACE FUNCTION begin_event_operation(p_facility_id uuid,p_user_id uuid,p_client_operation_id uuid,p_event_id uuid,p_entity_type text,p_base_version integer,p_payload jsonb)
RETURNS TABLE(outcome text,current_version integer,receipt_id uuid) LANGUAGE plpgsql AS $$
DECLARE ev events%ROWTYPE; prior operation_receipts%ROWTYPE; ph text; rid uuid;
BEGIN
 IF p_entity_type NOT IN('event','measurement','observation','workflow_entry','readiness_check','alert_instance') OR p_base_version IS NULL OR p_base_version<=0 OR jsonb_typeof(p_payload)<>'object' OR p_user_id IS DISTINCT FROM app_user_id() OR p_facility_id IS DISTINCT FROM app_facility_id() THEN RAISE EXCEPTION 'invalid operation envelope or caller context'; END IF;
 ph:=encode(digest(p_payload::text,'sha256'),'hex');
 INSERT INTO operation_receipts(facility_id,user_id,client_operation_id,event_id,entity_type,base_version,payload,payload_sha256,state)
 VALUES(p_facility_id,p_user_id,p_client_operation_id,p_event_id,p_entity_type,p_base_version,p_payload,ph,'processing')
 ON CONFLICT(client_operation_id) DO NOTHING RETURNING id INTO rid;
 IF rid IS NULL THEN
  SELECT * INTO prior FROM operation_receipts WHERE client_operation_id=p_client_operation_id FOR UPDATE;
  IF prior.facility_id<>p_facility_id OR prior.user_id<>p_user_id OR prior.event_id<>p_event_id OR prior.entity_type<>p_entity_type OR prior.payload_sha256<>ph THEN RETURN QUERY SELECT 'idempotency_key_reuse'::text,NULL::integer,prior.id; RETURN; END IF;
  RETURN QUERY SELECT ('duplicate_'||prior.state)::text,NULL::integer,prior.id; RETURN;
 END IF;
 SELECT * INTO ev FROM events WHERE id=p_event_id AND facility_id=p_facility_id FOR UPDATE;
 IF NOT FOUND THEN UPDATE operation_receipts SET state='rejected',completed_at=now(),response='{"reason":"event_not_found_or_wrong_facility"}'::jsonb WHERE id=rid; RETURN QUERY SELECT 'rejected'::text,NULL::integer,rid; RETURN; END IF;
 IF ev.status<>'open' THEN UPDATE operation_receipts SET state='rejected',completed_at=now(),response='{"reason":"event_closed"}'::jsonb WHERE id=rid; RETURN QUERY SELECT 'rejected'::text,ev.version,rid; RETURN; END IF;
 IF ev.version<>p_base_version THEN UPDATE operation_receipts SET state='conflict',completed_at=now(),response=jsonb_build_object('reason','stale_base_version','current_version',ev.version) WHERE id=rid; RETURN QUERY SELECT 'conflict'::text,ev.version,rid; RETURN; END IF;
 PERFORM set_config('app.event_write_version',ev.version::text,true);
 UPDATE events SET version=version+1,updated_at=now() WHERE id=p_event_id AND facility_id=p_facility_id RETURNING version INTO ev.version;
 RETURN QUERY SELECT 'accepted'::text,ev.version,rid;
END $$;
CREATE OR REPLACE FUNCTION reject_uncompleted_operation() RETURNS trigger LANGUAGE plpgsql AS $receipt_guard$
BEGIN
 IF EXISTS(SELECT 1 FROM operation_receipts WHERE id=NEW.id AND state='processing') THEN
  RAISE EXCEPTION 'operation receipt must be completed before transaction commit';
 END IF;
 RETURN NULL;
END
$receipt_guard$;
CREATE CONSTRAINT TRIGGER operation_receipt_must_complete
AFTER INSERT OR UPDATE ON operation_receipts
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_uncompleted_operation();

CREATE OR REPLACE FUNCTION require_operation_audit_record() RETURNS trigger LANGUAGE plpgsql AS $audit_guard$
BEGIN
 IF NEW.state='applied' AND NOT EXISTS(
  SELECT 1 FROM audit_events a
  WHERE a.facility_id=NEW.facility_id
    AND a.event_id=NEW.event_id
    AND a.request_id=NEW.client_operation_id::text
 ) THEN
  RAISE EXCEPTION 'applied operation requires its audit row in the same transaction';
 END IF;
 RETURN NULL;
END
$audit_guard$;
CREATE CONSTRAINT TRIGGER operation_requires_audit
AFTER UPDATE ON operation_receipts
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION require_operation_audit_record();

CREATE OR REPLACE FUNCTION complete_event_operation(p_receipt_id uuid,p_entity_id uuid,p_response jsonb DEFAULT '{}'::jsonb) RETURNS void LANGUAGE plpgsql AS $complete_operation$
BEGIN
 UPDATE operation_receipts SET entity_id=p_entity_id,state='applied',completed_at=now(),response=COALESCE(p_response,'{}'::jsonb) WHERE id=p_receipt_id AND state='processing';
 IF NOT FOUND THEN RAISE EXCEPTION 'operation receipt is not processing'; END IF;
END
$complete_operation$;

-- Backend sets these transaction-local values only after validating signed identity
-- and active membership. Missing settings fail closed (NULL never matches a tenant).
CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.user_id',true),'')::uuid $$;
CREATE OR REPLACE FUNCTION app_facility_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.facility_id',true),'')::uuid $$;
DO $rls_setup$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['memberships','events','operation_receipts','measurements','observations','workflow_entries','readiness_checks','alert_instances','audit_events','sync_operations'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  IF t='memberships' THEN
   EXECUTE 'CREATE POLICY memberships_self_facility ON memberships USING (facility_id=app_facility_id() AND user_id=app_user_id()) WITH CHECK (facility_id=app_facility_id() AND user_id=app_user_id())';
  ELSE
   EXECUTE format('CREATE POLICY %I ON %I USING (facility_id=app_facility_id() AND EXISTS (SELECT 1 FROM memberships m WHERE m.facility_id=app_facility_id() AND m.user_id=app_user_id() AND m.revoked_at IS NULL)) WITH CHECK (facility_id=app_facility_id() AND EXISTS (SELECT 1 FROM memberships m WHERE m.facility_id=app_facility_id() AND m.user_id=app_user_id() AND m.revoked_at IS NULL))',t||'_facility_member_isolation',t);
  END IF;
 END LOOP;
END
$rls_setup$;
-- API roles must not own tables, have BYPASSRLS, or possess TRUNCATE/DDL privileges.
-- No direct browser table access. Provision grants, secret management, TLS, encryption,
-- backup policy, restricted audit insertion and external audit retention separately.
