-- G3-F5-C4-C01-B03
-- Chat concurrency correction.
--
-- Replaces unnecessarily restrictive parent-row
-- FOR UPDATE locks with FOR NO KEY UPDATE.
--
-- Preserves function contracts, ownership,
-- security configuration and privileges.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Dependency and definition preflight
-- =====================================================

DO $$
DECLARE
    v_function regprocedure;
    v_definition text;
    v_matches integer;

    v_functions text[] := ARRAY[
        'public.aula_lock_session_subject()',
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
    ];
BEGIN
    FOREACH v_function IN ARRAY ARRAY(
        SELECT pg_catalog.to_regprocedure(signature)
        FROM pg_catalog.unnest(v_functions)
            AS signatures(signature)
    )
    LOOP
        IF v_function IS NULL THEN
            RAISE EXCEPTION
                'Required concurrency function is missing';
        END IF;

        v_definition :=
            pg_catalog.pg_get_functiondef(
                v_function::oid
            );

        SELECT count(*)::integer
        INTO v_matches
        FROM pg_catalog.regexp_matches(
            v_definition,
            '\mFOR[[:space:]]+UPDATE\M',
            'gi'
        );

        IF v_matches <> 1 THEN
            RAISE EXCEPTION
                'Expected one FOR UPDATE clause in %, found %',
                v_function,
                v_matches;
        END IF;

        IF v_definition ~*
            '\mFOR[[:space:]]+NO[[:space:]]+KEY[[:space:]]+UPDATE\M'
        THEN
            RAISE EXCEPTION
                'Unexpected existing FOR NO KEY UPDATE in %',
                v_function;
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM pg_catalog.pg_proc AS p
            JOIN pg_catalog.pg_roles AS r
              ON r.oid = p.proowner
            WHERE p.oid = v_function::oid
              AND r.rolname = 'postgres'
              AND p.prosecdef
              AND p.proconfig =
                  ARRAY['search_path=""']::text[]
        )
        THEN
            RAISE EXCEPTION
                'Unexpected security configuration for %',
                v_function;
        END IF;
    END LOOP;

    RAISE NOTICE
        '[PASS] CON-FIX-T01: Dependency and definition preflight';
END;
$$;


-- =====================================================
-- 2. Capture original function definitions
--    and security metadata
-- =====================================================

CREATE TEMP TABLE concurrency_original_functions
ON COMMIT DROP
AS
SELECT
    p.oid AS function_oid,
    p.oid::regprocedure::text AS signature,

    pg_catalog.pg_get_functiondef(p.oid)
        AS original_definition,

    p.proowner,
    p.proacl,
    p.prosecdef,
    p.proconfig,
    p.provolatile,
    p.prorettype,
    p.proargtypes,
    p.proargnames,
    p.pronargdefaults,

    pg_catalog.obj_description(
        p.oid,
        'pg_proc'
    ) AS function_comment

FROM pg_catalog.pg_proc AS p
WHERE p.oid IN (
    'public.aula_lock_session_subject()'
        ::regprocedure::oid,

    'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
        ::regprocedure::oid
);


-- =====================================================
-- 3. Apply minimal function correction
-- =====================================================

DO $$
DECLARE
    v_function record;
    v_corrected_definition text;
BEGIN
    FOR v_function IN
        SELECT *
        FROM pg_temp.concurrency_original_functions
        ORDER BY signature
    LOOP
        v_corrected_definition :=
            pg_catalog.regexp_replace(
                v_function.original_definition,
                '\mFOR[[:space:]]+UPDATE\M',
                'FOR NO KEY UPDATE',
                'i'
            );

        IF v_corrected_definition =
           v_function.original_definition
        THEN
            RAISE EXCEPTION
                'Function definition was not corrected: %',
                v_function.signature;
        END IF;

        EXECUTE v_corrected_definition;

        RAISE NOTICE
            'Corrected parent-row lock: %',
            v_function.signature;
    END LOOP;
END;
$$;


-- =====================================================
-- 4. Validate corrected definitions
-- =====================================================

DO $$
DECLARE
    v_function record;
    v_actual_definition text;
    v_expected_definition text;
    v_matches integer;
BEGIN
    FOR v_function IN
        SELECT *
        FROM pg_temp.concurrency_original_functions
    LOOP
        v_actual_definition :=
            pg_catalog.pg_get_functiondef(
                v_function.function_oid
            );

        v_expected_definition :=
            pg_catalog.regexp_replace(
                v_function.original_definition,
                '\mFOR[[:space:]]+UPDATE\M',
                'FOR NO KEY UPDATE',
                'i'
            );

        IF v_actual_definition IS DISTINCT FROM
           v_expected_definition
        THEN
            RAISE EXCEPTION
                'Unexpected function definition change: %',
                v_function.signature;
        END IF;

        SELECT count(*)::integer
        INTO v_matches
        FROM pg_catalog.regexp_matches(
            v_actual_definition,
            '\mFOR[[:space:]]+NO[[:space:]]+KEY[[:space:]]+UPDATE\M',
            'gi'
        );

        IF v_matches <> 1 THEN
            RAISE EXCEPTION
                'Expected one corrected lock in %',
                v_function.signature;
        END IF;

        IF v_actual_definition ~*
            '\mFOR[[:space:]]+UPDATE\M'
        THEN
            RAISE EXCEPTION
                'Restrictive lock remains in %',
                v_function.signature;
        END IF;
    END LOOP;

    RAISE NOTICE
        '[PASS] CON-FIX-T02: Only intended lock clauses changed';
END;
$$;


-- =====================================================
-- 5. Validate unchanged security metadata
--    and function contracts
-- =====================================================

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM pg_temp.concurrency_original_functions
    ) <> 2
    THEN
        RAISE EXCEPTION
            'Unexpected function snapshot count';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_temp.concurrency_original_functions AS o
        LEFT JOIN pg_catalog.pg_proc AS p
          ON p.oid = o.function_oid
        WHERE p.oid IS NULL

           OR p.proowner
              IS DISTINCT FROM o.proowner

           OR p.proacl
              IS DISTINCT FROM o.proacl

           OR p.prosecdef
              IS DISTINCT FROM o.prosecdef

           OR p.proconfig
              IS DISTINCT FROM o.proconfig

           OR p.provolatile
              IS DISTINCT FROM o.provolatile

           OR p.prorettype
              IS DISTINCT FROM o.prorettype

           OR p.proargtypes
              IS DISTINCT FROM o.proargtypes

           OR p.proargnames
              IS DISTINCT FROM o.proargnames

           OR p.pronargdefaults
              IS DISTINCT FROM o.pronargdefaults

           OR pg_catalog.obj_description(
                  p.oid,
                  'pg_proc'
              )
              IS DISTINCT FROM o.function_comment
    )
    THEN
        RAISE EXCEPTION
            'Function contract or security metadata changed';
    END IF;

    RAISE NOTICE
        '[PASS] CON-FIX-T03: Function contracts and security metadata preserved';
END;
$$;


-- =====================================================
-- 6. Validate effective execution privileges
-- =====================================================

DO $$
DECLARE
    v_trigger oid :=
        'public.aula_lock_session_subject()'
            ::regprocedure::oid;

    v_rpc oid :=
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
            ::regprocedure::oid;
BEGIN
    IF pg_catalog.has_function_privilege(
        'anon', v_trigger, 'EXECUTE'
    )
    OR pg_catalog.has_function_privilege(
        'authenticated', v_trigger, 'EXECUTE'
    )
    OR pg_catalog.has_function_privilege(
        'service_role', v_trigger, 'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected trigger execution privileges';
    END IF;

    IF pg_catalog.has_function_privilege(
        'anon', v_rpc, 'EXECUTE'
    )
    OR pg_catalog.has_function_privilege(
        'authenticated', v_rpc, 'EXECUTE'
    )
    OR NOT pg_catalog.has_function_privilege(
        'service_role', v_rpc, 'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected RPC execution privileges';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc AS p
        CROSS JOIN LATERAL pg_catalog.aclexplode(
            COALESCE(
                p.proacl,
                pg_catalog.acldefault(
                    'f',
                    p.proowner
                )
            )
        ) AS a
        WHERE p.oid IN (v_trigger, v_rpc)
          AND a.grantee = 0
          AND a.privilege_type = 'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected PUBLIC execution privileges';
    END IF;

    RAISE NOTICE
        '[PASS] CON-FIX-T04: Effective execution privileges preserved';
END;
$$;


-- =====================================================
-- 7. Validate trigger bindings
-- =====================================================

DO $$
DECLARE
    v_trigger oid :=
        'public.aula_lock_session_subject()'
            ::regprocedure::oid;
BEGIN
    IF (
        SELECT count(*)
        FROM pg_catalog.pg_trigger AS t
        WHERE t.tgfoid = v_trigger
          AND NOT t.tgisinternal
    ) <> 3
    THEN
        RAISE EXCEPTION
            'Unexpected subject-lock trigger count';
    END IF;

    IF (
        SELECT count(*)
        FROM pg_catalog.pg_trigger AS t
        WHERE t.tgfoid = v_trigger
          AND NOT t.tgisinternal
          AND t.tgenabled IN ('O', 'A')
          AND (
              (
                  t.tgrelid =
                      'public.chat_messages'::regclass
                  AND t.tgname =
                      'aula_lock_subject_on_chat_message'
              )
              OR (
                  t.tgrelid =
                      'public.practice_exercises'::regclass
                  AND t.tgname =
                      'aula_lock_subject_on_practice_exercise'
              )
              OR (
                  t.tgrelid =
                      'public.mocktest_questions'::regclass
                  AND t.tgname =
                      'aula_lock_subject_on_mocktest_question'
              )
          )
    ) <> 3
    THEN
        RAISE EXCEPTION
            'Subject-lock trigger bindings changed';
    END IF;

    RAISE NOTICE
        '[PASS] CON-FIX-T05: Subject-lock trigger bindings preserved';
END;
$$;


-- =====================================================
-- 8. Validate membership locking
-- =====================================================

DO $$
DECLARE
    v_definition text;
BEGIN
    v_definition :=
        pg_catalog.pg_get_functiondef(
            'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
                ::regprocedure::oid
        );

    IF v_definition !~*
        '\mFOR[[:space:]]+SHARE\M'
    THEN
        RAISE EXCEPTION
            'RPC membership lock was not preserved';
    END IF;

    RAISE NOTICE
        '[PASS] CON-FIX-T06: Membership locking preserved';
END;
$$;


COMMIT;