-- Run after applying 001_op007_core.sql to an empty disposable PostgreSQL database.
\set ON_ERROR_STOP on
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='op007_app') THEN CREATE ROLE op007_app NOLOGIN; END IF;
END $$;
GRANT SELECT,INSERT,UPDATE ON memberships,events,operation_receipts,measurements,observations,workflow_entries,readiness_checks,alert_instances,audit_events,sync_operations TO op007_app;

INSERT INTO organizations(id,name) VALUES('10000000-0000-4000-8000-000000000001','Test Org');
INSERT INTO facilities(id,organization_id,facility_code,display_name) VALUES
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','SIM-FAC-01','Synthetic Facility'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','SIM-FAC-02','Other Synthetic Facility');
INSERT INTO users(id,identity_provider,provider_subject,email) VALUES
('30000000-0000-4000-8000-000000000001','test-idp','subject-1','tester1@example.invalid'),
('30000000-0000-4000-8000-000000000002','test-idp','subject-2','tester2@example.invalid');
INSERT INTO memberships(id,user_id,facility_id,role,granted_by) VALUES
('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','clinician','30000000-0000-4000-8000-000000000001');
INSERT INTO events(id,facility_id,ward_code,event_code,started_at,status,created_by) VALUES
('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','SIM-WARD','SIM-EVENT-01',now(),'open','30000000-0000-4000-8000-000000000001'),
('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','SIM-WARD','SIM-EVENT-02',now(),'open','30000000-0000-4000-8000-000000000002');

-- One accepted operation increments version, writes its entity and audit row atomically.
BEGIN;
SET LOCAL ROLE op007_app;
SELECT set_config('app.user_id','30000000-0000-4000-8000-000000000001',true);
SELECT set_config('app.facility_id','20000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE r record;
BEGIN
 SELECT * INTO r FROM begin_event_operation(
  '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
  'measurement',1,'{"value":120,"unit":"mL"}'::jsonb
 );
 IF r.outcome<>'accepted' OR r.current_version<>2 THEN RAISE EXCEPTION 'expected accepted version 2, got % / %',r.outcome,r.current_version; END IF;
 INSERT INTO measurements(id,event_id,facility_id,value,unit,method,measured_at,recorded_by,client_operation_id)
 VALUES('70000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',120,'mL','gravimetric',now(),'30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001');
 INSERT INTO audit_events(facility_id,event_id,actor_user_id,action,entity_type,entity_id,request_id)
 VALUES('20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','measurement_added','measurement','70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001');
 PERFORM complete_event_operation(r.receipt_id,'70000000-0000-4000-8000-000000000001','{"ok":true}'::jsonb);
END $$;
COMMIT;

-- Duplicate same operation/payload is acknowledged without incrementing the version again.
BEGIN;
SET LOCAL ROLE op007_app;
SELECT set_config('app.user_id','30000000-0000-4000-8000-000000000001',true);
SELECT set_config('app.facility_id','20000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE r record;
BEGIN
 SELECT * INTO r FROM begin_event_operation(
  '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
  'measurement',1,'{"value":120,"unit":"mL"}'::jsonb
 );
 IF r.outcome<>'duplicate_applied' THEN RAISE EXCEPTION 'expected duplicate_applied, got %',r.outcome; END IF;
END $$;
COMMIT;

-- Stale base version is rejected as a conflict and does not increment the event.
BEGIN;
SET LOCAL ROLE op007_app;
SELECT set_config('app.user_id','30000000-0000-4000-8000-000000000001',true);
SELECT set_config('app.facility_id','20000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE r record;
BEGIN
 SELECT * INTO r FROM begin_event_operation(
  '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001',
  'observation',1,'{"parameter":"pulse_rate","value":99,"unit":"bpm"}'::jsonb
 );
 IF r.outcome<>'conflict' OR r.current_version<>2 THEN RAISE EXCEPTION 'expected conflict at version 2'; END IF;
END $$;
COMMIT;

-- RLS blocks a member of facility 1 from seeing facility 2 events.
BEGIN;
SET LOCAL ROLE op007_app;
SELECT set_config('app.user_id','30000000-0000-4000-8000-000000000001',true);
SELECT set_config('app.facility_id','20000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM events)<>0 THEN RAISE EXCEPTION 'cross-facility event visibility detected'; END IF;
END $$;
COMMIT;

-- Membership rejoin is a new historical grant, not mutation of the revoked grant.
UPDATE memberships SET revoked_by='30000000-0000-4000-8000-000000000001',revoked_at=now()
WHERE id='40000000-0000-4000-8000-000000000001';
INSERT INTO memberships(user_id,facility_id,role,granted_by)
VALUES('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','clinician','30000000-0000-4000-8000-000000000001');
DO $$ BEGIN
 IF (SELECT count(*) FROM memberships WHERE user_id='30000000-0000-4000-8000-000000000001' AND facility_id='20000000-0000-4000-8000-000000000001' AND revoked_at IS NULL)<>1 THEN RAISE EXCEPTION 'active membership lifecycle failed'; END IF;
END $$;

-- Invalid parameter/unit pair must fail the database constraint.
DO $$
BEGIN
 BEGIN
  INSERT INTO observations(event_id,facility_id,parameter,value,unit,measured_at,recorded_by,client_operation_id)
  VALUES('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','pulse_rate',90,'mmHg',now(),'30000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001');
  RAISE EXCEPTION 'invalid pulse unit was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;

-- Protocol JSON shape is checked; direct synthetic approval without a signed approval row is blocked.
DO $$
DECLARE pid uuid := '90000000-0000-4000-8000-000000000001';
BEGIN
 BEGIN
  INSERT INTO protocol_versions(id,protocol_code,version_label,source_title,source_url,rules_json,status,created_by)
  VALUES(pid,'OP007','0.1','Test source','https://example.invalid/source','{"schemaVersion":"1","rules":[{"code":"R1","description":"test","condition":{"metric":"blood_loss_ml","operator":"gte","value":500}}]}'::jsonb,'approved_for_synthetic_test','30000000-0000-4000-8000-000000000001');
  RAISE EXCEPTION 'unapproved protocol status was accepted';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM='unapproved protocol status was accepted' THEN RAISE; END IF;
 END;
 INSERT INTO protocol_versions(id,protocol_code,version_label,source_title,source_url,rules_json,status,created_by)
 VALUES(pid,'OP007','0.1','Test source','https://example.invalid/source','{"schemaVersion":"1","rules":[{"code":"R1","description":"test","condition":{"metric":"blood_loss_ml","operator":"gte","value":500}}]}'::jsonb,'draft','30000000-0000-4000-8000-000000000001');
 INSERT INTO protocol_approvals(protocol_version_id,approval_scope,decision,reviewer_user_id,reviewer_role,evidence_reference,rationale)
 VALUES(pid,'synthetic_test','approved','30000000-0000-4000-8000-000000000001','protocol_governance','TEST-EVIDENCE','Synthetic fixture approval');
 UPDATE protocol_versions SET status='approved_for_synthetic_test' WHERE id=pid;
 IF (SELECT status FROM protocol_versions WHERE id=pid)<>'approved_for_synthetic_test' THEN RAISE EXCEPTION 'approved protocol transition failed'; END IF;
END $$;

SELECT 'OP007 migration smoke tests passed' AS result;
