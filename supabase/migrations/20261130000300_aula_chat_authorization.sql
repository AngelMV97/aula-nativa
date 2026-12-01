-- G3-F1-D02: Chat session and message authorization.
-- Related finding: DB-OBS09.
-- Authorization contract: AUTH-01 through AUTH-06.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Requires an authoritative student membership
-- and session ownership for direct client access.
--
-- Message author integrity is deferred to G3-F5.
-- No application records or shared infrastructure
-- are modified.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Chat session authorization
-- =====================================================

-- SELECT: students can read their own sessions.

ALTER POLICY "Students can view their own sessions"
ON public.chat_sessions
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


-- INSERT: students can create sessions for themselves.

ALTER POLICY "Students can create their own sessions"
ON public.chat_sessions
TO authenticated
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


-- UPDATE: both the existing and resulting row must
-- remain associated with the authorized student.

ALTER POLICY "Students can update their own sessions"
ON public.chat_sessions
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
)
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


-- DELETE: students can delete their own sessions.

ALTER POLICY "Students can delete their own sessions"
ON public.chat_sessions
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


-- =====================================================
-- 2. Chat message authorization
-- =====================================================

-- SELECT: students can read messages belonging
-- to their own authorized sessions.

ALTER POLICY "Students can view messages from their sessions"
ON public.chat_messages
TO authenticated
USING (
    (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = chat_messages.session_id
          AND s.student_id = (SELECT auth.uid())
    )
);


-- INSERT: students can insert messages only into
-- their own authorized sessions.
--
-- Sender restrictions will be introduced together
-- with trusted backend persistence in G3-F5.

ALTER POLICY "Students can insert messages to their sessions"
ON public.chat_messages
TO authenticated
WITH CHECK (
    (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = chat_messages.session_id
          AND s.student_id = (SELECT auth.uid())
    )
);


-- =====================================================
-- 3. Existing privileges and constraints
-- =====================================================

-- Table ACLs remain unchanged until G3-F4.
-- No new UPDATE or DELETE policies for chat_messages.
-- Existing foreign keys and timestamp triggers remain
-- unchanged.
--
-- Backend service-role operations must independently
-- enforce membership and session ownership.

COMMIT;