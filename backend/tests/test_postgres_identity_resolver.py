import os
from uuid import uuid4

import pytest
import psycopg


DATABASE_URL = os.getenv("DATABASE_URL")


@pytest.mark.skipif(not DATABASE_URL, reason="DATABASE_URL is only set in PostgreSQL CI")
def test_database_resolver_returns_only_active_roles_for_selected_facility():
    organization_id = uuid4()
    facility_id = uuid4()
    user_id = uuid4()
    subject = f"synthetic-{uuid4()}"

    with psycopg.connect(DATABASE_URL) as connection:
        with connection.transaction():
            connection.execute(
                "INSERT INTO organizations(id, name) VALUES (%s, %s)",
                (organization_id, "Synthetic Test Organization"),
            )
            connection.execute(
                """
                INSERT INTO facilities(id, organization_id, facility_code, display_name)
                VALUES (%s, %s, %s, %s)
                """,
                (facility_id, organization_id, f"T-{str(facility_id)[:8]}", "Synthetic Facility"),
            )
            connection.execute(
                """
                INSERT INTO users(id, identity_provider, provider_subject, email)
                VALUES (%s, %s, %s, %s)
                """,
                (user_id, "supabase", subject, f"{subject}@example.invalid"),
            )
            connection.execute(
                """
                INSERT INTO memberships(id, user_id, facility_id, role, granted_by)
                VALUES (%s, %s, %s, %s, %s), (%s, %s, %s, %s, %s)
                """,
                (
                    uuid4(), user_id, facility_id, "clinician", user_id,
                    uuid4(), user_id, facility_id, "auditor", user_id,
                ),
            )
            connection.execute(
                """
                INSERT INTO memberships(
                    id, user_id, facility_id, role, granted_by, revoked_by, revoked_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, now())
                """,
                (uuid4(), user_id, facility_id, "midwife_nurse", user_id, user_id),
            )

            # Exercise the same restricted group role inherited by the API login.
            connection.execute("SET LOCAL ROLE op007_api")
            role_security = connection.execute(
                "SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user"
            ).fetchone()
            assert role_security == (False,)

            row = connection.execute(
                """
                SELECT resolved_user_id, resolved_facility_id,
                       resolved_roles, resolved_facility_name
                FROM public.resolve_active_membership(%s, %s, %s)
                """,
                ("supabase", subject, facility_id),
            ).fetchone()
            assert row == (
                user_id,
                facility_id,
                ["auditor", "clinician"],
                "Synthetic Facility",
            )

            # A different facility selector must not reveal this user's memberships.
            assert connection.execute(
                """
                SELECT 1 FROM public.resolve_active_membership(%s, %s, %s)
                """,
                ("supabase", subject, uuid4()),
            ).fetchone() is None
