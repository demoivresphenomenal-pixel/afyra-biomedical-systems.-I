-- OP-007 migration 002: trusted provider-subject -> AFYRA user -> active facility resolution.
-- Run after 001_op007_core.sql using a privileged migration connection.

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'op007_auth_resolver') THEN
    CREATE ROLE op007_auth_resolver NOLOGIN BYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'op007_api') THEN
    CREATE ROLE op007_api NOLOGIN NOBYPASSRLS;
  END IF;
END
$roles$;

ALTER ROLE op007_auth_resolver NOLOGIN BYPASSRLS;
ALTER ROLE op007_api NOLOGIN NOBYPASSRLS;

GRANT USAGE ON SCHEMA public TO op007_auth_resolver, op007_api;
GRANT SELECT ON public.users, public.memberships, public.facilities TO op007_auth_resolver;

CREATE OR REPLACE FUNCTION public.resolve_active_membership(
  p_identity_provider text,
  p_provider_subject text,
  p_facility_id uuid
)
RETURNS TABLE (
  resolved_user_id uuid,
  resolved_facility_id uuid,
  resolved_roles text[],
  resolved_facility_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT
    u.id,
    m.facility_id,
    array_agg(DISTINCT m.role ORDER BY m.role),
    f.display_name
  FROM public.users AS u
  JOIN public.memberships AS m ON m.user_id = u.id
  JOIN public.facilities AS f ON f.id = m.facility_id
  WHERE u.identity_provider = p_identity_provider
    AND u.provider_subject = p_provider_subject
    AND u.disabled_at IS NULL
    AND m.revoked_at IS NULL
    AND m.facility_id = p_facility_id
  GROUP BY u.id, m.facility_id, f.display_name
$function$;

ALTER FUNCTION public.resolve_active_membership(text, text, uuid) OWNER TO op007_auth_resolver;
REVOKE ALL ON FUNCTION public.resolve_active_membership(text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_active_membership(text, text, uuid) TO op007_api;

COMMENT ON FUNCTION public.resolve_active_membership(text, text, uuid) IS
'Returns roles only for one requested facility and a pre-provisioned enabled user with active membership. Execute only through restricted API role. JWT role and tenant claims are not consulted.';
