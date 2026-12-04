-- G3-F5-C4-B01: Chat and session integrity.
-- Related findings: DB-OBS11, DB-OBS12.
-- Ownership: AULA.
--
-- Enforces authoritative assistant authorship,
-- student message integrity and session subject locking.
--
-- No changes to Kuneo or shared infrastructure.
-- Historical message contents are preserved.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Dependency preflight
-- =====================================================

DO $$
BEGIN
    IF pg_catalog.to_regclass(
        'public.chat_sessions'
    ) IS NULL
    OR pg_catalog.to_regclass(
        'public.chat_messages'
    ) IS NULL
    OR pg_catalog.to_regclass(
        'public.practice_exercises'
    ) IS NULL
    OR pg_catalog.to_regclass(
        'public.mocktest_questions'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'Required Aula relations are missing';
    END IF;

    IF pg_catalog.to_regprocedure(
        'public.aula_is_student()'
    ) IS NULL
    OR pg_catalog.to_regprocedure(
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'Required Aula functions are missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'chat_messages'
          AND policyname =
              'Students can insert messages to their sessions'
          AND cmd = 'INSERT'
    ) THEN
        RAISE EXCEPTION
            'Expected chat message INSERT policy is missing';
    END IF;

    -- Prevent another permissive INSERT or ALL policy
    -- from bypassing the intended message restrictions.
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'chat_messages'
          AND cmd IN ('INSERT', 'ALL')
          AND permissive = 'PERMISSIVE'
          AND policyname <>
              'Students can insert messages to their sessions'
    ) THEN
        RAISE EXCEPTION
            'Unexpected permissive chat message write policy';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_trigger
        WHERE tgrelid =
              'public.chat_sessions'::regclass
          AND tgname =
              'update_chat_sessions_updated_at'
          AND tgenabled = 'O'
          AND NOT tgisinternal
    ) THEN
        RAISE EXCEPTION
            'Expected session timestamp trigger is missing or disabled';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_attribute
        WHERE attrelid =
              'public.chat_sessions'::regclass
          AND attname = 'subject_locked'
          AND NOT attisdropped
    ) THEN
        RAISE EXCEPTION
            'subject_locked already exists';
    END IF;

    RAISE NOTICE
        '[PASS] C4-B01-T01: Dependency preflight';
END;
$$;


-- =====================================================
-- 2. Persistent session subject lock
-- =====================================================

ALTER TABLE public.chat_sessions
ADD COLUMN subject_locked boolean
NOT NULL DEFAULT false;

COMMENT ON COLUMN
    public.chat_sessions.subject_locked
IS
    'Internal persistent lock set when educational content is inserted.';


-- Initialize existing sessions without modifying
-- their historical updated_at timestamps.

ALTER TABLE public.chat_sessions
DISABLE TRIGGER update_chat_sessions_updated_at;

UPDATE public.chat_sessions AS s
SET subject_locked = true
WHERE EXISTS (
    SELECT 1
    FROM public.chat_messages AS m
    WHERE m.session_id = s.id
)
OR EXISTS (
    SELECT 1
    FROM public.practice_exercises AS e
    WHERE e.session_id = s.id
)
OR EXISTS (
    SELECT 1
    FROM public.mocktest_questions AS q
    WHERE q.session_id = s.id
);

ALTER TABLE public.chat_sessions
ENABLE TRIGGER update_chat_sessions_updated_at;


-- =====================================================
-- 3. Authoritative message INSERT policy
-- =====================================================

ALTER POLICY
    "Students can insert messages to their sessions"
ON public.chat_messages
TO authenticated
WITH CHECK (
    sender = 'student'
    AND metadata IS NULL
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = chat_messages.session_id
          AND s.student_id = (SELECT auth.uid())
          AND s.phase = 'assistant'
    )
);


-- =====================================================
-- 4. Column-level least privilege
-- =====================================================

-- Remove table-level INSERT authorization.
-- SELECT remains available for authorized rows.

REVOKE INSERT, UPDATE, DELETE
ON TABLE public.chat_messages
FROM authenticated;

-- Explicitly remove existing column write grants.

REVOKE INSERT (
    id,
    session_id,
    sender,
    message_text,
    metadata,
    created_at
)
ON TABLE public.chat_messages
FROM authenticated;

REVOKE UPDATE (
    id,
    session_id,
    sender,
    message_text,
    metadata,
    created_at
)
ON TABLE public.chat_messages
FROM authenticated;

GRANT INSERT (
    session_id,
    sender,
    message_text,
    metadata
)
ON TABLE public.chat_messages
TO authenticated;


-- Restrict session creation and modification.

REVOKE INSERT, UPDATE
ON TABLE public.chat_sessions
FROM authenticated;

REVOKE INSERT (
    id,
    student_id,
    phase,
    subject,
    title,
    created_at,
    updated_at,
    subject_locked
)
ON TABLE public.chat_sessions
FROM authenticated;

REVOKE UPDATE (
    id,
    student_id,
    phase,
    subject,
    title,
    created_at,
    updated_at,
    subject_locked
)
ON TABLE public.chat_sessions
FROM authenticated;

GRANT INSERT (
    student_id,
    phase,
    subject,
    title
)
ON TABLE public.chat_sessions
TO authenticated;

GRANT UPDATE (
    subject,
    title,
    updated_at
)
ON TABLE public.chat_sessions
TO authenticated;

-- Existing SELECT and DELETE grants are preserved.
-- Existing service_role privileges are preserved.


-- =====================================================
-- 5. Validate newly written chat messages
-- =====================================================

CREATE FUNCTION public.aula_validate_chat_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $$
BEGIN
    IF NEW.message_text IS NULL
       OR NEW.message_text !~ '[^[:space:]]'
       OR pg_catalog.char_length(
           NEW.message_text
       ) > 20000
    THEN
        RAISE EXCEPTION
            'Invalid chat message text'
            USING ERRCODE = '22023';
    END IF;

    RETURN NEW;
END;
$$;

ALTER FUNCTION
    public.aula_validate_chat_message()
OWNER TO postgres;

REVOKE ALL
ON FUNCTION public.aula_validate_chat_message()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_validate_chat_message
BEFORE INSERT OR UPDATE OF message_text
ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.aula_validate_chat_message();


-- =====================================================
-- 6. Protect session integrity
-- =====================================================

CREATE FUNCTION public.aula_protect_chat_session()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $$
BEGIN
    -- Defense in depth for immutable client attributes.
    -- Trusted backend operations retain their existing
    -- administrative privileges over these attributes.

    IF CURRENT_USER IN ('anon', 'authenticated') THEN

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.student_id
              IS DISTINCT FROM OLD.student_id
           OR NEW.phase
              IS DISTINCT FROM OLD.phase
           OR NEW.created_at
              IS DISTINCT FROM OLD.created_at
           OR NEW.subject_locked
              IS DISTINCT FROM OLD.subject_locked
        THEN
            RAISE EXCEPTION
                'Protected session attributes cannot be modified'
                USING ERRCODE = '42501';
        END IF;

    END IF;

    -- A locked session cannot be unlocked.
    -- This rule also applies to trusted backend writes.

    IF OLD.subject_locked
       AND NOT NEW.subject_locked
    THEN
        RAISE EXCEPTION
            'Session subject lock cannot be removed'
            USING ERRCODE = '42501';
    END IF;

    -- Once educational content exists, preserve subject.

    IF OLD.subject_locked
       AND NEW.subject IS DISTINCT FROM OLD.subject
    THEN
        RAISE EXCEPTION
            'Session subject cannot change after educational content is created'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

ALTER FUNCTION
    public.aula_protect_chat_session()
OWNER TO postgres;

REVOKE ALL
ON FUNCTION public.aula_protect_chat_session()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_protect_chat_session
BEFORE UPDATE
ON public.chat_sessions
FOR EACH ROW
EXECUTE FUNCTION public.aula_protect_chat_session();


-- =====================================================
-- 7. Lock session subject when content is inserted
-- =====================================================

CREATE FUNCTION public.aula_lock_session_subject()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
    -- Historical mocktest records may have no session.
    -- Their relational integrity is handled in G3-F5-D.

    IF NEW.session_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Serialize content insertion against changes
    -- to the corresponding session row.

    PERFORM 1
    FROM public.chat_sessions AS s
    WHERE s.id = NEW.session_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Educational content requires an existing session'
            USING ERRCODE = '23503';
    END IF;

    -- Avoid redundant session updates after locking.

    UPDATE public.chat_sessions
    SET subject_locked = true
    WHERE id = NEW.session_id
      AND subject_locked = false;

    RETURN NEW;
END;
$$;

ALTER FUNCTION
    public.aula_lock_session_subject()
OWNER TO postgres;

REVOKE ALL
ON FUNCTION public.aula_lock_session_subject()
FROM PUBLIC, anon, authenticated, service_role;


-- AFTER INSERT ensures that only successfully inserted
-- educational records activate the session lock.
-- The lock update belongs to the same transaction.

CREATE TRIGGER aula_lock_subject_on_chat_message
AFTER INSERT
ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.aula_lock_session_subject();

CREATE TRIGGER aula_lock_subject_on_practice_exercise
AFTER INSERT
ON public.practice_exercises
FOR EACH ROW
EXECUTE FUNCTION public.aula_lock_session_subject();

CREATE TRIGGER aula_lock_subject_on_mocktest_question
AFTER INSERT
ON public.mocktest_questions
FOR EACH ROW
EXECUTE FUNCTION public.aula_lock_session_subject();


-- =====================================================
-- 8. Function documentation
-- =====================================================

COMMENT ON FUNCTION
    public.aula_validate_chat_message()
IS
    'Validates new or modified chat message text, including whitespace-only input.';

COMMENT ON FUNCTION
    public.aula_protect_chat_session()
IS
    'Protects immutable client attributes and prevents changes to locked session subjects.';

COMMENT ON FUNCTION
    public.aula_lock_session_subject()
IS
    'Transactionally locks a session subject when educational content is inserted.';


-- =====================================================
-- 9. Migration postconditions
-- =====================================================

DO $$
DECLARE
    v_column text;
    v_function regprocedure;
    v_role text;
    v_trigger_count integer;
BEGIN

    -- -------------------------------------------------
    -- T02: Persistent subject lock
    -- -------------------------------------------------

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_attribute
        WHERE attrelid =
              'public.chat_sessions'::regclass
          AND attname = 'subject_locked'
          AND atttypid = 'boolean'::regtype
          AND attnotnull
          AND atthasdef
          AND NOT attisdropped
    ) THEN
        RAISE EXCEPTION
            'Invalid subject lock column';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE NOT s.subject_locked
          AND (
              EXISTS (
                  SELECT 1
                  FROM public.chat_messages AS m
                  WHERE m.session_id = s.id
              )
              OR EXISTS (
                  SELECT 1
                  FROM public.practice_exercises AS e
                  WHERE e.session_id = s.id
              )
              OR EXISTS (
                  SELECT 1
                  FROM public.mocktest_questions AS q
                  WHERE q.session_id = s.id
              )
          )
    ) THEN
        RAISE EXCEPTION
            'Existing educational session remains unlocked';
    END IF;

    RAISE NOTICE
        '[PASS] C4-B01-T02: Persistent subject lock';


    -- -------------------------------------------------
    -- T03: Chat message column privileges
    -- -------------------------------------------------

    IF pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_messages',
        'INSERT'
    )
    OR pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_messages',
        'DELETE'
    )
    OR pg_catalog.has_any_column_privilege(
        'authenticated',
        'public.chat_messages',
        'UPDATE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected chat message write privileges';
    END IF;

    FOREACH v_column IN ARRAY ARRAY[
        'session_id',
        'sender',
        'message_text',
        'metadata'
    ]
    LOOP
        IF NOT pg_catalog.has_column_privilege(
            'authenticated',
            'public.chat_messages',
            v_column,
            'INSERT'
        ) THEN
            RAISE EXCEPTION
                'Missing message INSERT privilege: %',
                v_column;
        END IF;
    END LOOP;

    FOREACH v_column IN ARRAY ARRAY[
        'id',
        'created_at'
    ]
    LOOP
        IF pg_catalog.has_column_privilege(
            'authenticated',
            'public.chat_messages',
            v_column,
            'INSERT'
        ) THEN
            RAISE EXCEPTION
                'Protected message column is writable: %',
                v_column;
        END IF;
    END LOOP;

    IF NOT pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_messages',
        'SELECT'
    ) THEN
        RAISE EXCEPTION
            'Message SELECT privilege was lost';
    END IF;

    RAISE NOTICE
        '[PASS] C4-B01-T03: Message column privileges';


    -- -------------------------------------------------
    -- T04: Session column privileges
    -- -------------------------------------------------

    IF pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_sessions',
        'INSERT'
    )
    OR pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_sessions',
        'UPDATE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected table-level session write privilege';
    END IF;

    FOREACH v_column IN ARRAY ARRAY[
        'student_id',
        'phase',
        'subject',
        'title'
    ]
    LOOP
        IF NOT pg_catalog.has_column_privilege(
            'authenticated',
            'public.chat_sessions',
            v_column,
            'INSERT'
        ) THEN
            RAISE EXCEPTION
                'Missing session INSERT privilege: %',
                v_column;
        END IF;
    END LOOP;

    FOREACH v_column IN ARRAY ARRAY[
        'id',
        'created_at',
        'updated_at',
        'subject_locked'
    ]
    LOOP
        IF pg_catalog.has_column_privilege(
            'authenticated',
            'public.chat_sessions',
            v_column,
            'INSERT'
        ) THEN
            RAISE EXCEPTION
                'Protected session INSERT column: %',
                v_column;
        END IF;
    END LOOP;

    FOREACH v_column IN ARRAY ARRAY[
        'subject',
        'title',
        'updated_at'
    ]
    LOOP
        IF NOT pg_catalog.has_column_privilege(
            'authenticated',
            'public.chat_sessions',
            v_column,
            'UPDATE'
        ) THEN
            RAISE EXCEPTION
                'Missing session UPDATE privilege: %',
                v_column;
        END IF;
    END LOOP;

    FOREACH v_column IN ARRAY ARRAY[
        'id',
        'student_id',
        'phase',
        'created_at',
        'subject_locked'
    ]
    LOOP
        IF pg_catalog.has_column_privilege(
            'authenticated',
            'public.chat_sessions',
            v_column,
            'UPDATE'
        ) THEN
            RAISE EXCEPTION
                'Protected session UPDATE column: %',
                v_column;
        END IF;
    END LOOP;

    IF NOT pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_sessions',
        'SELECT'
    )
    OR NOT pg_catalog.has_table_privilege(
        'authenticated',
        'public.chat_sessions',
        'DELETE'
    )
    THEN
        RAISE EXCEPTION
            'Required session privileges were lost';
    END IF;

    RAISE NOTICE
        '[PASS] C4-B01-T04: Session column privileges';


    -- -------------------------------------------------
    -- T05: Trigger function security
    -- -------------------------------------------------

    FOREACH v_function IN ARRAY ARRAY[
        'public.aula_validate_chat_message()'::regprocedure,
        'public.aula_protect_chat_session()'::regprocedure,
        'public.aula_lock_session_subject()'::regprocedure
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM pg_catalog.pg_proc AS p
            JOIN pg_catalog.pg_roles AS r
              ON r.oid = p.proowner
            WHERE p.oid = v_function
              AND r.rolname = 'postgres'
              AND p.proconfig =
                  ARRAY['search_path=""']::text[]
              AND p.prosecdef = (
                  v_function =
                  'public.aula_lock_session_subject()'::regprocedure
              )
        ) THEN
            RAISE EXCEPTION
                'Invalid trigger function configuration: %',
                v_function;
        END IF;

        FOREACH v_role IN ARRAY ARRAY[
            'anon',
            'authenticated',
            'service_role'
        ]
        LOOP
            IF pg_catalog.has_function_privilege(
                v_role,
                v_function::oid,
                'EXECUTE'
            ) THEN
                RAISE EXCEPTION
                    'Unexpected function execution privilege: %, %',
                    v_role,
                    v_function;
            END IF;
        END LOOP;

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
            WHERE p.oid = v_function
              AND a.grantee = 0
              AND a.privilege_type = 'EXECUTE'
        ) THEN
            RAISE EXCEPTION
                'PUBLIC can execute trigger function: %',
                v_function;
        END IF;
    END LOOP;

    RAISE NOTICE
        '[PASS] C4-B01-T05: Trigger function security';


    -- -------------------------------------------------
    -- T06: Trigger installation
    -- -------------------------------------------------

    SELECT pg_catalog.count(*)::integer
    INTO v_trigger_count
    FROM pg_catalog.pg_trigger
    WHERE NOT tgisinternal
      AND tgenabled = 'O'
      AND (
          (
              tgrelid =
                  'public.chat_messages'::regclass
              AND tgname IN (
                  'aula_validate_chat_message',
                  'aula_lock_subject_on_chat_message'
              )
          )
          OR (
              tgrelid =
                  'public.chat_sessions'::regclass
              AND tgname IN (
                  'aula_protect_chat_session',
                  'update_chat_sessions_updated_at'
              )
          )
          OR (
              tgrelid =
                  'public.practice_exercises'::regclass
              AND tgname =
                  'aula_lock_subject_on_practice_exercise'
          )
          OR (
              tgrelid =
                  'public.mocktest_questions'::regclass
              AND tgname =
                  'aula_lock_subject_on_mocktest_question'
          )
      );

    IF v_trigger_count <> 6 THEN
        RAISE EXCEPTION
            'Expected six enabled triggers, found %',
            v_trigger_count;
    END IF;

    RAISE NOTICE
        '[PASS] C4-B01-T06: Trigger installation';


    -- -------------------------------------------------
    -- T07: Trusted persistence privileges
    -- -------------------------------------------------

    IF NOT pg_catalog.has_function_privilege(
        'service_role',
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)',
        'EXECUTE'
    )
    OR pg_catalog.has_function_privilege(
        'authenticated',
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)',
        'EXECUTE'
    )
    OR pg_catalog.has_function_privilege(
        'anon',
        'public.aula_persist_assistant_message(uuid,uuid,text,jsonb)',
        'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'Trusted persistence RPC privileges changed';
    END IF;

    IF NOT pg_catalog.has_table_privilege(
        'service_role',
        'public.chat_messages',
        'INSERT'
    )
    OR NOT pg_catalog.has_table_privilege(
        'service_role',
        'public.chat_sessions',
        'UPDATE'
    )
    THEN
        RAISE EXCEPTION
            'Required backend privileges were lost';
    END IF;

    RAISE NOTICE
        '[PASS] C4-B01-T07: Trusted persistence privileges';

END;
$$;

COMMIT;