-- OP-007 development-only synthetic identity fixture.
-- Run ONCE against the isolated AFYRA dev database after migrations 001 and 002.
-- Replace the UUID placeholder with the Supabase Auth user's immutable UUID (JWT sub).
-- Never use patient data or run this in staging/production.
BEGIN;
SELECT set_config('op007.seed.provider_subject', 'REPLACE_WITH_SUPABASE_AUTH_USER_UUID', true);
DO $seed$
DECLARE
  v_subject text := current_setting('op007.seed.provider_subject');
  v_org_id uuid := gen_random_uuid();
  v_facility_id uuid := gen_random_uuid();
  v_admin_id uuid := gen_random_uuid();
  v_user_id uuid := gen_random_uuid();
BEGIN
  IF v_subject = 'REPLACE_WITH_SUPABASE_AUTH_USER_UUID'
     OR v_subject !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Set op007.seed.provider_subject to the real synthetic Supabase Auth user UUID';
  END IF;

  INSERT INTO public.organizations(id, name)
  VALUES (v_org_id, 'AFYRA OP-007 Synthetic Development Organization');

  INSERT INTO public.facilities(id, organization_id, facility_code, display_name)
  VALUES (v_facility_id, v_org_id, 'OP007-DEV', 'AFYRA OP-007 Synthetic Test Facility');

  INSERT INTO public.users(id, identity_provider, provider_subject, email, display_name)
  VALUES (v_admin_id, 'seed', 'op007-dev-bootstrap-admin', 'bootstrap-admin@example.invalid',
          'OP-007 Synthetic Bootstrap Administrator');

  INSERT INTO public.users(id, identity_provider, provider_subject, email, display_name)
  VALUES (v_user_id, 'supabase', v_subject, 'op007.synthetic.user@example.invalid',
          'OP-007 Synthetic Test User');

  INSERT INTO public.memberships(user_id, facility_id, role, granted_by)
  VALUES (v_user_id, v_facility_id, 'midwife_nurse', v_admin_id);

  RAISE NOTICE 'SYNTHETIC_USER_ID=%', v_user_id;
  RAISE NOTICE 'SYNTHETIC_FACILITY_ID=%', v_facility_id;
END
$seed$;
COMMIT;
