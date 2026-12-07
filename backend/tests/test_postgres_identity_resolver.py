import os
from uuid import uuid4

import pytest
import psycopg


DATABASE_URL = os.getenv("DATABASE_URL")


@pytest.mark.skipif(not DATABASE_URL, reason="DATABASE_URL is only set in PostgreSQL CI")
def test_database_resolver_returns_only_active_memberships():
    organization_id = uuid4()
    facility_id = uuid4()
    user_id = uuid4()
    grantor_id = user_id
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
                VALUES (%s, %s, %s, %s, %s)
                """,
                (uuid4(), user_id, facility_id, "clinician", grantor_id),
            )
            rows = connection.execute(
                """
                SELECT resolved_user_id, resolved_facility_id, resolved_role
                FROM public.resolve_active_memberships(%s, %s)
                """,
                ("supabase", subject),
            ).fetchall()
            assert rows == [(user_id, facility_id, "clinician")]
