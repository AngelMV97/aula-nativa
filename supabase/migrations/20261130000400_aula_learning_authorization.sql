-- G3-F1-D03: Practice and mocktest authorization.
-- Related finding: DB-OBS09.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Requires student membership, record ownership
-- and ownership of the associated parent resource.
--
-- Answer integrity and correct-answer exposure
-- are deferred to G3-F5.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Practice exercises
-- =====================================================

ALTER POLICY "Students can view their own exercises"
ON public.practice_exercises
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = practice_exercises.session_id
          AND s.student_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Students can insert their own exercises"
ON public.practice_exercises
TO authenticated
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = practice_exercises.session_id
          AND s.student_id = (SELECT auth.uid())
    )
);


-- =====================================================
-- 2. Practice answers
-- =====================================================

ALTER POLICY "Students can view their own answers"
ON public.practice_answers
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.practice_exercises AS e
        WHERE e.id = practice_answers.exercise_id
          AND e.student_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Students can insert their own answers"
ON public.practice_answers
TO authenticated
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.practice_exercises AS e
        WHERE e.id = practice_answers.exercise_id
          AND e.student_id = (SELECT auth.uid())
    )
);


-- =====================================================
-- 3. Mocktest questions
-- =====================================================

ALTER POLICY "Students can view their own mocktest questions"
ON public.mocktest_questions
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = mocktest_questions.session_id
          AND s.student_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Students can insert their own mocktest questions"
ON public.mocktest_questions
TO authenticated
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.chat_sessions AS s
        WHERE s.id = mocktest_questions.session_id
          AND s.student_id = (SELECT auth.uid())
    )
);


-- =====================================================
-- 4. Mocktest answers
-- =====================================================

ALTER POLICY "Students can view their own mocktest answers"
ON public.mocktest_answers
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.mocktest_questions AS q
        WHERE q.id = mocktest_answers.question_id
          AND q.student_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Students can insert their own mocktest answers"
ON public.mocktest_answers
TO authenticated
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND EXISTS (
        SELECT 1
        FROM public.mocktest_questions AS q
        WHERE q.id = mocktest_answers.question_id
          AND q.student_id = (SELECT auth.uid())
    )
);


-- =====================================================
-- 5. Scope preservation
-- =====================================================

-- No changes to existing table ACLs.
-- No new UPDATE or DELETE policies.
-- No changes to leaderboard tables.
-- No changes to foreign keys or nullable columns.
-- No changes to shared Auth, Storage or Kuneo.
--
-- Service-role operations must independently enforce
-- membership, ownership and resource consistency.

COMMIT;