-- OP-007 development-only membership revocation test.
-- Run as a privileged database administrator after a successful /api/v1/me HTTP 200.
-- Replace both placeholders. Preserve the membership row; do not delete it.
BEGIN;
DO $revoke$
DECLARE
  v_subject text := 'REPLACE_WITH_SUPABASE_AUTH_USER_UUID';
  v_facility_id uuid := 'REPLACE_WITH_SYNTHETIC_FACILITY_UUID';
  v_admin_id uuid;
  v_user_id uuid;
  v_rows integer;
BEGIN
  SELECT id INTO v_admin_id
  FROM public.users
  WHERE identity_provider = 'seed'
    AND provider_subject = 'op007-dev-bootstrap-admin';

  SELECT id INTO v_user_id
  FROM public.users
  WHERE identity_provider = 'supabase'
    AND provider_subject = v_subject
    AND disabled_at IS NULL;

  IF v_admin_id IS NULL OR v_user_id IS NULL THEN
    RAISE EXCEPTION 'Synthetic bootstrap administrator or test user not found';
  END IF;

  UPDATE public.memberships
  SET revoked_at = now(), revoked_by = v_admin_id
  WHERE user_id = v_user_id
    AND facility_id = v_facility_id
    AND role = 'midwife_nurse'
    AND revoked_at IS NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one active synthetic membership to revoke; revoked %', v_rows;
  END IF;
END
$revoke$;
COMMIT;
