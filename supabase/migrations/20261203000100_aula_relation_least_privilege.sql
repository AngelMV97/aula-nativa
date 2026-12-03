-- =====================================================
-- G3-F4-C
-- Application Relation Least Privilege
--
-- Scope: AULA
-- Findings: DB-OBS04
--
-- Restricts excessive client relation privileges while
-- preserving existing RLS policies and backend access.
--
-- Does not modify:
--   - service_role privileges
--   - existing RLS policies
--   - function privileges
--   - default privileges
--   - shared schemas
--   - Storage authorization
-- =====================================================

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Preflight and preservation snapshots
-- =====================================================

CREATE TEMP TABLE f4_relation_contract (
    relation_name text PRIMARY KEY,
    allowed_privileges text[] NOT NULL,
    requires_remediation boolean NOT NULL
) ON COMMIT DROP;

INSERT INTO f4_relation_contract
VALUES
    ('aula_memberships',
        ARRAY[]::text[], false),

    ('profiles',
        ARRAY['SELECT'], false),

    ('students',
        ARRAY['SELECT'], false),

    ('learning_groups',
        ARRAY[]::text[], false),

    ('learning_group_members',
        ARRAY[]::text[], false),

    ('materials',
        ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'], false),

    ('material_embeddings',
        ARRAY[]::text[], false),

    ('material_group_access',
        ARRAY[]::text[], false),

    ('chat_sessions',
        ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'], true),

    ('chat_messages',
        ARRAY['SELECT', 'INSERT'], true),

    ('practice_exercises',
        ARRAY['SELECT', 'INSERT'], true),

    ('practice_answers',
        ARRAY['SELECT', 'INSERT'], true),

    ('mocktest_questions',
        ARRAY['SELECT', 'INSERT'], true),

    ('mocktest_answers',
        ARRAY['SELECT', 'INSERT'], true),

    ('practice_leaderboard',
        ARRAY['SELECT'], true),

    ('mocktest_leaderboard',
        ARRAY['SELECT'], true),

    ('grade_periods',
        ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'], true),

    ('student_grades',
        ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'], true),

    ('student_activity',
        ARRAY['SELECT', 'INSERT'], true);


DO $preflight$
DECLARE
    v_relation record;
    v_relation_oid oid;
    v_privilege text;
    v_role text;
    v_expected boolean;

    v_privileges constant text[] := ARRAY[
        'SELECT',
        'INSERT',
        'UPDATE',
        'DELETE',
        'TRUNCATE',
        'REFERENCES',
        'TRIGGER',
        'MAINTAIN'
    ];
BEGIN
    IF current_setting('server_version_num')::integer
        < 170000 THEN

        RAISE EXCEPTION
            'F4 requires PostgreSQL 17 or later';
    END IF;

    FOR v_relation IN
        SELECT *
        FROM pg_temp.f4_relation_contract
    LOOP
        SELECT c.oid
        INTO v_relation_oid
        FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n
            ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = v_relation.relation_name
          AND c.relkind = 'r'
          AND c.relrowsecurity
          AND c.relowner = 'postgres'::regrole;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Missing or unexpected relation: public.%',
                v_relation.relation_name;
        END IF;

        -- Reject unexpected column-level ACLs.

        IF EXISTS (
            SELECT 1
            FROM pg_catalog.pg_attribute a
            WHERE a.attrelid = v_relation_oid
              AND a.attnum > 0
              AND NOT a.attisdropped
              AND a.attacl IS NOT NULL
        ) THEN
            RAISE EXCEPTION
                'Unexpected column ACL: public.%',
                v_relation.relation_name;
        END IF;

        -- Confirm the expected effective starting state.

        FOREACH v_role IN ARRAY ARRAY[
            'anon', 'authenticated'
        ]
        LOOP
            FOREACH v_privilege IN ARRAY v_privileges
            LOOP
                v_expected :=
                    v_relation.requires_remediation
                    OR (
                        v_role = 'authenticated'
                        AND v_privilege = ANY(
                            v_relation.allowed_privileges
                        )
                    );

                IF has_table_privilege(
                    v_role,
                    v_relation_oid,
                    v_privilege
                ) IS DISTINCT FROM v_expected THEN

                    RAISE EXCEPTION
                        'Unexpected baseline ACL: %.% %',
                        v_relation.relation_name,
                        v_role,
                        v_privilege;
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;

    RAISE NOTICE
        'F4-C preflight: PASS (19 application tables)';
END;
$preflight$;


-- Preserve existing relation ACLs for all non-client
-- grantees, including postgres and service_role.

CREATE TEMP TABLE f4_preserved_relation_acl
ON COMMIT DROP
AS
SELECT
    c.oid AS relation_oid,
    a.grantor,
    a.grantee,
    a.privilege_type,
    a.is_grantable
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n
    ON n.oid = c.relnamespace
JOIN pg_temp.f4_relation_contract contract
    ON contract.relation_name = c.relname
CROSS JOIN LATERAL pg_catalog.aclexplode(
    COALESCE(
        c.relacl,
        pg_catalog.acldefault('r', c.relowner)
    )
) a
WHERE n.nspname = 'public'
  AND a.grantee NOT IN (
      0,
      'anon'::regrole::oid,
      'authenticated'::regrole::oid
  );


-- Preserve all public and Storage policy definitions.

CREATE TEMP TABLE f4_preserved_policies
ON COMMIT DROP
AS
SELECT *
FROM pg_catalog.pg_policies
WHERE schemaname IN ('public', 'storage');


-- Preserve effective backend privileges.

CREATE TEMP TABLE f4_preserved_service_privileges
ON COMMIT DROP
AS
SELECT
    c.oid AS relation_oid,
    p.privilege,
    has_table_privilege(
        'service_role',
        c.oid,
        p.privilege
    ) AS allowed
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n
    ON n.oid = c.relnamespace
JOIN pg_temp.f4_relation_contract contract
    ON contract.relation_name = c.relname
CROSS JOIN unnest(ARRAY[
    'SELECT',
    'INSERT',
    'UPDATE',
    'DELETE',
    'TRUNCATE',
    'REFERENCES',
    'TRIGGER',
    'MAINTAIN'
]) AS p(privilege)
WHERE n.nspname = 'public';


-- =====================================================
-- 2. Revoke excessive client privileges
-- =====================================================

REVOKE ALL PRIVILEGES ON TABLE
    public.chat_messages,
    public.chat_sessions,
    public.grade_periods,
    public.mocktest_answers,
    public.mocktest_leaderboard,
    public.mocktest_questions,
    public.practice_answers,
    public.practice_exercises,
    public.practice_leaderboard,
    public.student_activity,
    public.student_grades
FROM PUBLIC, anon, authenticated;


-- =====================================================
-- 3. Restore only authorized client operations
-- =====================================================

-- 3.1. Read-only relations

GRANT SELECT ON TABLE
    public.practice_leaderboard,
    public.mocktest_leaderboard
TO authenticated;


-- 3.2. Read and insert relations
--
-- INSERT remains provisional until trusted data
-- and score integrity remediation in G3-F5.

GRANT SELECT, INSERT ON TABLE
    public.chat_messages,
    public.practice_exercises,
    public.practice_answers,
    public.mocktest_questions,
    public.mocktest_answers,
    public.student_activity
TO authenticated;


-- 3.3. CRUD relations
--
-- Existing RLS policies remain responsible for
-- membership, ownership and record authorization.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.chat_sessions,
    public.grade_periods,
    public.student_grades
TO authenticated;


-- =====================================================
-- 4. Postconditions
-- =====================================================

DO $postconditions$
DECLARE
    v_relation record;
    v_relation_oid oid;
    v_privilege text;
    v_role text;
    v_expected boolean;

    v_privileges constant text[] := ARRAY[
        'SELECT',
        'INSERT',
        'UPDATE',
        'DELETE',
        'TRUNCATE',
        'REFERENCES',
        'TRIGGER',
        'MAINTAIN'
    ];
BEGIN
    FOR v_relation IN
        SELECT *
        FROM pg_temp.f4_relation_contract
    LOOP
        v_relation_oid := to_regclass(
            format(
                'public.%I',
                v_relation.relation_name
            )
        );

        FOREACH v_role IN ARRAY ARRAY[
            'anon', 'authenticated'
        ]
        LOOP
            FOREACH v_privilege IN ARRAY v_privileges
            LOOP
                v_expected :=
                    v_role = 'authenticated'
                    AND v_privilege = ANY(
                        v_relation.allowed_privileges
                    );

                IF has_table_privilege(
                    v_role,
                    v_relation_oid,
                    v_privilege
                ) IS DISTINCT FROM v_expected THEN

                    RAISE EXCEPTION
                        'Unexpected final ACL: %.% %',
                        v_relation.relation_name,
                        v_role,
                        v_privilege;
                END IF;

                IF has_table_privilege(
                    v_role,
                    v_relation_oid,
                    v_privilege || ' WITH GRANT OPTION'
                ) THEN

                    RAISE EXCEPTION
                        'Unexpected grant option: %.% %',
                        v_relation.relation_name,
                        v_role,
                        v_privilege;
                END IF;
            END LOOP;
        END LOOP;

        IF NOT EXISTS (
            SELECT 1
            FROM pg_catalog.pg_class c
            WHERE c.oid = v_relation_oid
              AND c.relrowsecurity
        ) THEN
            RAISE EXCEPTION
                'RLS disabled: public.%',
                v_relation.relation_name;
        END IF;

        -- No direct PUBLIC relation privileges.

        IF EXISTS (
            SELECT 1
            FROM pg_catalog.pg_class c
            CROSS JOIN LATERAL pg_catalog.aclexplode(
                COALESCE(
                    c.relacl,
                    pg_catalog.acldefault(
                        'r',
                        c.relowner
                    )
                )
            ) a
            WHERE c.oid = v_relation_oid
              AND a.grantee = 0
        ) THEN
            RAISE EXCEPTION
                'Unexpected PUBLIC ACL: public.%',
                v_relation.relation_name;
        END IF;
    END LOOP;

    RAISE NOTICE
        'F4-C client privilege matrix: PASS';

    RAISE NOTICE
        'F4-C RLS and grant-option checks: PASS';


    -- Verify effective backend privileges.

    IF EXISTS (
        SELECT 1
        FROM pg_temp.f4_preserved_service_privileges s
        WHERE has_table_privilege(
            'service_role',
            s.relation_oid,
            s.privilege
        ) IS DISTINCT FROM s.allowed
    ) THEN
        RAISE EXCEPTION
            'service_role privileges changed';
    END IF;

    RAISE NOTICE
        'F4-C service_role preservation: PASS';


    -- Verify explicit ACLs for all non-client grantees.

    IF EXISTS (
        WITH current_acl AS (
            SELECT
                c.oid AS relation_oid,
                a.grantor,
                a.grantee,
                a.privilege_type,
                a.is_grantable
            FROM pg_catalog.pg_class c
            JOIN pg_catalog.pg_namespace n
                ON n.oid = c.relnamespace
            JOIN pg_temp.f4_relation_contract contract
                ON contract.relation_name = c.relname
            CROSS JOIN LATERAL pg_catalog.aclexplode(
                COALESCE(
                    c.relacl,
                    pg_catalog.acldefault(
                        'r',
                        c.relowner
                    )
                )
            ) a
            WHERE n.nspname = 'public'
              AND a.grantee NOT IN (
                  0,
                  'anon'::regrole::oid,
                  'authenticated'::regrole::oid
              )
        )
        SELECT *
        FROM (
            (
                SELECT * FROM current_acl
                EXCEPT
                SELECT *
                FROM pg_temp.f4_preserved_relation_acl
            )
            UNION ALL
            (
                SELECT *
                FROM pg_temp.f4_preserved_relation_acl
                EXCEPT
                SELECT * FROM current_acl
            )
        ) differences
    ) THEN
        RAISE EXCEPTION
            'Non-client relation ACLs changed';
    END IF;

    RAISE NOTICE
        'F4-C non-client ACL preservation: PASS';


    -- Verify complete RLS policy definitions.

    IF EXISTS (
        WITH current_policies AS (
            SELECT *
            FROM pg_catalog.pg_policies
            WHERE schemaname IN ('public', 'storage')
        )
        SELECT *
        FROM (
            (
                SELECT * FROM current_policies
                EXCEPT
                SELECT *
                FROM pg_temp.f4_preserved_policies
            )
            UNION ALL
            (
                SELECT *
                FROM pg_temp.f4_preserved_policies
                EXCEPT
                SELECT * FROM current_policies
            )
        ) differences
    ) THEN
        RAISE EXCEPTION
            'Public or Storage policies changed';
    END IF;

    RAISE NOTICE
        'F4-C public and Storage policy preservation: PASS';

END;
$postconditions$;


COMMIT;