-- =====================================================
-- G3-F4-D01
-- Application Function Least Privilege
--
-- Scope: AULA
--
-- Restricts execution of the historical chat trigger
-- function while preserving its definition and trigger.
--
-- Shared Auth and extension routines are excluded.
-- =====================================================

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Preflight
-- =====================================================

DO $preflight$
DECLARE
    v_function oid;
BEGIN
    v_function := to_regprocedure(
        'public.update_chat_session_timestamp()'
    );

    IF v_function IS NULL THEN
        RAISE EXCEPTION
            'Chat timestamp function not found';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc p
        WHERE p.oid = v_function
          AND p.proowner = 'postgres'::regrole
          AND p.prorettype = 'trigger'::regtype
          AND NOT p.prosecdef
          AND p.prokind = 'f'
          AND p.proconfig @> ARRAY['search_path=""']
    ) THEN
        RAISE EXCEPTION
            'Unexpected chat trigger function definition';
    END IF;

    IF (
        SELECT count(*)
        FROM pg_catalog.pg_trigger t
        WHERE t.tgfoid = v_function
          AND NOT t.tgisinternal
    ) <> 1 THEN
        RAISE EXCEPTION
            'Unexpected trigger dependencies';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_trigger t
        WHERE t.tgfoid = v_function
          AND t.tgrelid = 'public.chat_sessions'::regclass
          AND t.tgname = 'update_chat_sessions_updated_at'
          AND t.tgenabled = 'O'
          AND NOT t.tgisinternal
    ) THEN
        RAISE EXCEPTION
            'Expected chat timestamp trigger not found';
    END IF;

    RAISE NOTICE
        'F4-D01 preflight: PASS';
END;
$preflight$;


-- =====================================================
-- 2. Preservation snapshots
-- =====================================================

CREATE TEMP TABLE f4_preserved_routines
ON COMMIT DROP
AS
SELECT
    p.oid,
    p.proacl,
    p.proowner,
    p.prosecdef,
    p.proconfig
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n
    ON n.oid = p.pronamespace
WHERE n.nspname IN (
    'public',
    'auth',
    'storage',
    'extensions',
    'kuneo'
)
AND p.oid <> 
    'public.update_chat_session_timestamp()'::regprocedure;


CREATE TEMP TABLE f4_chat_function_definition
ON COMMIT DROP
AS
SELECT pg_get_functiondef(
    'public.update_chat_session_timestamp()'::regprocedure
) AS definition;


CREATE TEMP TABLE f4_chat_trigger_definition
ON COMMIT DROP
AS
SELECT
    t.oid,
    t.tgenabled,
    pg_get_triggerdef(t.oid) AS definition
FROM pg_catalog.pg_trigger t
WHERE t.tgfoid =
    'public.update_chat_session_timestamp()'::regprocedure
AND NOT t.tgisinternal;


-- =====================================================
-- 3. Restrict execution
-- =====================================================

REVOKE ALL PRIVILEGES
ON FUNCTION public.update_chat_session_timestamp()
FROM PUBLIC, anon, authenticated, service_role;


-- =====================================================
-- 4. Postconditions
-- =====================================================

DO $postconditions$
DECLARE
    v_function oid :=
        'public.update_chat_session_timestamp()'::regprocedure;

    v_role text;
BEGIN
    FOREACH v_role IN ARRAY ARRAY[
        'anon',
        'authenticated',
        'service_role'
    ]
    LOOP
        IF has_function_privilege(
            v_role,
            v_function,
            'EXECUTE'
        ) THEN
            RAISE EXCEPTION
                'Unexpected EXECUTE privilege for %',
                v_role;
        END IF;
    END LOOP;

    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc p
        CROSS JOIN LATERAL pg_catalog.aclexplode(
            COALESCE(
                p.proacl,
                pg_catalog.acldefault('f', p.proowner)
            )
        ) a
        WHERE p.oid = v_function
          AND a.grantee = 0
    ) THEN
        RAISE EXCEPTION
            'Unexpected PUBLIC function privilege';
    END IF;

    IF NOT has_function_privilege(
        'postgres',
        v_function,
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION
            'Function owner lost execution privilege';
    END IF;

    RAISE NOTICE
        'F4-D01 execution restrictions: PASS';


    IF pg_get_functiondef(v_function)
        IS DISTINCT FROM (
            SELECT definition
            FROM pg_temp.f4_chat_function_definition
        )
    THEN
        RAISE EXCEPTION
            'Chat function definition changed';
    END IF;

    RAISE NOTICE
        'F4-D01 function definition preservation: PASS';


    IF EXISTS (
        SELECT 1
        FROM pg_temp.f4_chat_trigger_definition s
        LEFT JOIN pg_catalog.pg_trigger t
            ON t.oid = s.oid
        WHERE t.oid IS NULL
           OR t.tgenabled IS DISTINCT FROM s.tgenabled
           OR pg_get_triggerdef(t.oid)
                IS DISTINCT FROM s.definition
    ) THEN
        RAISE EXCEPTION
            'Chat trigger definition changed';
    END IF;

    RAISE NOTICE
        'F4-D01 trigger preservation: PASS';


    IF EXISTS (
        SELECT 1
        FROM pg_temp.f4_preserved_routines s
        LEFT JOIN pg_catalog.pg_proc p
            ON p.oid = s.oid
        WHERE p.oid IS NULL
           OR p.proacl IS DISTINCT FROM s.proacl
           OR p.proowner IS DISTINCT FROM s.proowner
           OR p.prosecdef IS DISTINCT FROM s.prosecdef
           OR p.proconfig IS DISTINCT FROM s.proconfig
    ) THEN
        RAISE EXCEPTION
            'Unrelated routine security attributes changed';
    END IF;

    RAISE NOTICE
        'F4-D01 unrelated routine preservation: PASS';
END;
$postconditions$;


COMMIT;