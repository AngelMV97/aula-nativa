BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path TO pg_catalog, public;


-- ========================================================
-- 01. Dependency preflight
-- ========================================================

DO $$
BEGIN
    IF to_regclass('public.chat_messages') IS NULL
       OR to_regclass('public.chat_sessions') IS NULL
       OR to_regclass('public.aula_memberships') IS NULL
    THEN
        RAISE EXCEPTION
            'Required assistant persistence tables are missing';
    END IF;

    IF to_regprocedure(
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
    ) IS NOT NULL
    THEN
        RAISE EXCEPTION
            'Assistant persistence function already exists';
    END IF;

    RAISE NOTICE
        'C2A-01|PASS|Required dependencies available';
END;
$$;


-- ========================================================
-- 02. Trusted assistant message persistence
-- ========================================================

CREATE FUNCTION public.aula_persist_assistant_message(
    p_student_id uuid,
    p_session_id uuid,
    p_message_text text,
    p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS public.chat_messages
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_message public.chat_messages%ROWTYPE;
BEGIN

    -- ----------------------------------------------------
    -- Validate required parameters
    -- ----------------------------------------------------

    IF p_student_id IS NULL
       OR p_session_id IS NULL
    THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Invalid assistant message parameters';
    END IF;

    IF p_message_text IS NULL
       OR pg_catalog.btrim(p_message_text) = ''
       OR pg_catalog.char_length(p_message_text) > 20000
    THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Invalid assistant message content';
    END IF;

    IF p_metadata IS NULL
       OR pg_catalog.jsonb_typeof(p_metadata) <> 'object'
       OR pg_catalog.octet_length(
           p_metadata::text
       ) > 32768
    THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Invalid assistant message metadata';
    END IF;


    -- ----------------------------------------------------
    -- Revalidate and lock active student membership
    -- ----------------------------------------------------

    PERFORM 1
    FROM public.aula_memberships AS am
    WHERE am.user_id = p_student_id
      AND am.role = 'student'
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Assistant persistence access denied';
    END IF;


    -- ----------------------------------------------------
    -- Revalidate and lock the owned assistant session
    -- ----------------------------------------------------

    PERFORM 1
    FROM public.chat_sessions AS cs
    WHERE cs.id = p_session_id
      AND cs.student_id = p_student_id
      AND cs.phase = 'assistant'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Assistant persistence access denied';
    END IF;


    -- ----------------------------------------------------
    -- Persist the authoritative assistant message
    -- ----------------------------------------------------

    INSERT INTO public.chat_messages (
        session_id,
        sender,
        message_text,
        metadata
    )
    VALUES (
        p_session_id,
        'assistant',
        p_message_text,
        p_metadata
    )
    RETURNING *
    INTO v_message;


    -- ----------------------------------------------------
    -- Update session timestamp atomically
    -- ----------------------------------------------------

    UPDATE public.chat_sessions
    SET updated_at = pg_catalog.now()
    WHERE id = p_session_id;


    -- ----------------------------------------------------
    -- Return the persisted message
    -- ----------------------------------------------------

    RETURN v_message;

END;
$$;


-- ========================================================
-- 03. Ownership and least privilege
-- ========================================================

ALTER FUNCTION public.aula_persist_assistant_message(
    uuid,
    uuid,
    text,
    jsonb
)
OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.aula_persist_assistant_message(
    uuid,
    uuid,
    text,
    jsonb
)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.aula_persist_assistant_message(
    uuid,
    uuid,
    text,
    jsonb
)
TO service_role;


COMMENT ON FUNCTION public.aula_persist_assistant_message(
    uuid,
    uuid,
    text,
    jsonb
)
IS
'Trusted backend-only assistant message persistence.
Revalidates student membership and assistant session
ownership before atomically inserting the message and
updating the session timestamp.';


-- ========================================================
-- 04. Migration postconditions
-- ========================================================

DO $$
DECLARE
    v_function oid;

    v_owner text;
    v_security_definer boolean;
    v_volatility "char";
    v_config text[];
BEGIN

    v_function := to_regprocedure(
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
    );

    IF v_function IS NULL THEN
        RAISE EXCEPTION
            'Assistant persistence function not found';
    END IF;

    SELECT
        pg_get_userbyid(p.proowner),
        p.prosecdef,
        p.provolatile,
        p.proconfig
    INTO
        v_owner,
        v_security_definer,
        v_volatility,
        v_config
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = v_function;

    IF v_owner IS DISTINCT FROM 'postgres'
       OR v_security_definer IS DISTINCT FROM true
       OR v_volatility IS DISTINCT FROM 'v'
       OR v_config IS DISTINCT FROM
           ARRAY['search_path=""']::text[]
    THEN
        RAISE EXCEPTION
            'Unexpected assistant persistence configuration';
    END IF;

    RAISE NOTICE
        'C2A-02|PASS|Function configuration verified';


    -- Verify effective execution privileges.

    IF has_function_privilege(
        'anon',
        v_function,
        'EXECUTE'
    )
    OR has_function_privilege(
        'authenticated',
        v_function,
        'EXECUTE'
    )
    OR NOT has_function_privilege(
        'service_role',
        v_function,
        'EXECUTE'
    )
    OR NOT has_function_privilege(
        'postgres',
        v_function,
        'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected assistant persistence privileges';
    END IF;

    RAISE NOTICE
        'C2A-03|PASS|Effective execution privileges verified';


    -- Verify that PUBLIC has no EXECUTE privilege.

    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc AS p
        CROSS JOIN LATERAL
            pg_catalog.aclexplode(
                COALESCE(
                    p.proacl,
                    pg_catalog.acldefault(
                        'f',
                        p.proowner
                    )
                )
            ) AS acl
        WHERE p.oid = v_function
          AND acl.grantee = 0
          AND acl.privilege_type = 'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'PUBLIC execution privilege detected';
    END IF;

    RAISE NOTICE
        'C2A-04|PASS|PUBLIC execution denied';

END;
$$;


COMMIT;