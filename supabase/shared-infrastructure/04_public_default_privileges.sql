-- =====================================================
-- G3-F4-D03
-- Public Schema Default Privilege Remediation
--
-- Scope: SHARED
-- Finding: DB-OBS05 (partial remediation)
--
-- Requires explicit authorization before remote use.
--
-- Changes only schema-specific defaults belonging
-- to postgres in public.
--
-- Global defaults and platform roles are preserved.
-- =====================================================

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Preflight
-- =====================================================

DO $preflight$
DECLARE
    v_count integer;
BEGIN
    SELECT count(*)
    INTO v_count
    FROM pg_catalog.pg_default_acl d
    CROSS JOIN LATERAL
        pg_catalog.aclexplode(d.defaclacl) a
    WHERE d.defaclrole = 'postgres'::regrole
      AND d.defaclnamespace = 'public'::regnamespace
      AND d.defaclobjtype IN ('r', 'S', 'f')
      AND a.grantee IN (
          'anon'::regrole::oid,
          'authenticated'::regrole::oid
      )
      AND a.grantor = 'postgres'::regrole;

    IF v_count <> 24 THEN
        RAISE EXCEPTION
            'Unexpected public default client ACL count: %',
            v_count;
    END IF;

    RAISE NOTICE
        'F4-D03 preflight: PASS';
END;
$preflight$;


-- =====================================================
-- 2. Preservation snapshots
-- =====================================================

CREATE TEMP TABLE f4_preserved_default_acl
ON COMMIT DROP
AS
SELECT
    d.defaclrole,
    d.defaclnamespace,
    d.defaclobjtype,
    a.grantor,
    a.grantee,
    a.privilege_type,
    a.is_grantable
FROM pg_catalog.pg_default_acl d
CROSS JOIN LATERAL
    pg_catalog.aclexplode(d.defaclacl) a
WHERE NOT (
    d.defaclrole = 'postgres'::regrole
    AND d.defaclnamespace = 'public'::regnamespace
    AND d.defaclobjtype IN ('r', 'S', 'f')
    AND a.grantee IN (
        'anon'::regrole::oid,
        'authenticated'::regrole::oid
    )
);


CREATE TEMP TABLE f4_existing_relation_acl
ON COMMIT DROP
AS
SELECT oid, relacl
FROM pg_catalog.pg_class
WHERE relnamespace IN (
    SELECT oid
    FROM pg_catalog.pg_namespace
    WHERE nspname IN (
        'public',
        'auth',
        'storage',
        'extensions',
        'kuneo'
    )
);


CREATE TEMP TABLE f4_existing_function_acl
ON COMMIT DROP
AS
SELECT oid, proacl
FROM pg_catalog.pg_proc
WHERE pronamespace IN (
    SELECT oid
    FROM pg_catalog.pg_namespace
    WHERE nspname IN (
        'public',
        'auth',
        'storage',
        'extensions',
        'kuneo'
    )
);


-- =====================================================
-- 3. Restrict schema-specific default privileges
-- =====================================================

ALTER DEFAULT PRIVILEGES FOR ROLE postgres
IN SCHEMA public
REVOKE ALL PRIVILEGES ON TABLES
FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres
IN SCHEMA public
REVOKE ALL PRIVILEGES ON SEQUENCES
FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres
IN SCHEMA public
REVOKE ALL PRIVILEGES ON FUNCTIONS
FROM anon, authenticated;


-- =====================================================
-- 4. Postconditions
-- =====================================================

DO $postconditions$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_default_acl d
        CROSS JOIN LATERAL
            pg_catalog.aclexplode(d.defaclacl) a
        WHERE d.defaclrole = 'postgres'::regrole
          AND d.defaclnamespace = 'public'::regnamespace
          AND d.defaclobjtype IN ('r', 'S', 'f')
          AND a.grantee IN (
              'anon'::regrole::oid,
              'authenticated'::regrole::oid
          )
    ) THEN
        RAISE EXCEPTION
            'Unexpected remaining client default ACL';
    END IF;

    RAISE NOTICE
        'F4-D03 client default ACL restrictions: PASS';


    IF EXISTS (
        WITH current_acl AS (
            SELECT
                d.defaclrole,
                d.defaclnamespace,
                d.defaclobjtype,
                a.grantor,
                a.grantee,
                a.privilege_type,
                a.is_grantable
            FROM pg_catalog.pg_default_acl d
            CROSS JOIN LATERAL
                pg_catalog.aclexplode(d.defaclacl) a
            WHERE NOT (
                d.defaclrole = 'postgres'::regrole
                AND d.defaclnamespace =
                    'public'::regnamespace
                AND d.defaclobjtype IN ('r', 'S', 'f')
                AND a.grantee IN (
                    'anon'::regrole::oid,
                    'authenticated'::regrole::oid
                )
            )
        )
        SELECT *
        FROM (
            (
                SELECT * FROM current_acl
                EXCEPT
                SELECT *
                FROM pg_temp.f4_preserved_default_acl
            )
            UNION ALL
            (
                SELECT *
                FROM pg_temp.f4_preserved_default_acl
                EXCEPT
                SELECT * FROM current_acl
            )
        ) differences
    ) THEN
        RAISE EXCEPTION
            'Unrelated default ACLs changed';
    END IF;

    RAISE NOTICE
        'F4-D03 unrelated default ACL preservation: PASS';


    IF EXISTS (
        SELECT 1
        FROM pg_temp.f4_existing_relation_acl s
        LEFT JOIN pg_catalog.pg_class c
            ON c.oid = s.oid
        WHERE c.oid IS NULL
           OR c.relacl IS DISTINCT FROM s.relacl
    ) THEN
        RAISE EXCEPTION
            'Existing relation ACLs changed';
    END IF;

    RAISE NOTICE
        'F4-D03 existing relation ACL preservation: PASS';


    IF EXISTS (
        SELECT 1
        FROM pg_temp.f4_existing_function_acl s
        LEFT JOIN pg_catalog.pg_proc p
            ON p.oid = s.oid
        WHERE p.oid IS NULL
           OR p.proacl IS DISTINCT FROM s.proacl
    ) THEN
        RAISE EXCEPTION
            'Existing function ACLs changed';
    END IF;

    RAISE NOTICE
        'F4-D03 existing function ACL preservation: PASS';
END;
$postconditions$;


COMMIT;