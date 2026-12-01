-- G3-F1-D04: Grades and student activity authorization.
-- Related findings: DB-OBS09, DB-OBS10.
-- Additional findings: AUTH-OBS06 through AUTH-OBS08.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Preserves independent teacher-owned grade sheets.
-- Requires consistent ownership of grades and periods.
-- Protects private student activity metadata.
--
-- Trusted activity ingestion and educational analytics
-- require additional backend authorization.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Grade periods
-- =====================================================

ALTER POLICY "Teachers can view their own periods"
ON public.grade_periods
TO authenticated
USING (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
);


ALTER POLICY "Teachers can insert their own periods"
ON public.grade_periods
TO authenticated
WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
);


ALTER POLICY "Teachers can update their own periods"
ON public.grade_periods
TO authenticated
USING (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
)
WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
);


ALTER POLICY "Teachers can delete their own periods"
ON public.grade_periods
TO authenticated
USING (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
);


-- =====================================================
-- 2. Student grades
-- =====================================================
--
-- Grade sheets do not require registered students.
-- Authorization is based on teacher membership,
-- grade ownership and parent period ownership.

ALTER POLICY "Teachers can view their own students' grades"
ON public.student_grades
TO authenticated
USING (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
    AND EXISTS (
        SELECT 1
        FROM public.grade_periods AS p
        WHERE p.id = student_grades.period_id
          AND p.teacher_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Teachers can insert their own students' grades"
ON public.student_grades
TO authenticated
WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
    AND EXISTS (
        SELECT 1
        FROM public.grade_periods AS p
        WHERE p.id = student_grades.period_id
          AND p.teacher_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Teachers can update their own students' grades"
ON public.student_grades
TO authenticated
USING (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
    AND EXISTS (
        SELECT 1
        FROM public.grade_periods AS p
        WHERE p.id = student_grades.period_id
          AND p.teacher_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
    AND EXISTS (
        SELECT 1
        FROM public.grade_periods AS p
        WHERE p.id = student_grades.period_id
          AND p.teacher_id = (SELECT auth.uid())
    )
);


ALTER POLICY "Teachers can delete their own students' grades"
ON public.student_grades
TO authenticated
USING (
    teacher_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_teacher())
    AND EXISTS (
        SELECT 1
        FROM public.grade_periods AS p
        WHERE p.id = student_grades.period_id
          AND p.teacher_id = (SELECT auth.uid())
    )
);


-- =====================================================
-- 3. Student activity visibility
-- =====================================================
--
-- Raw activity records may contain private questions,
-- session identifiers and other sensitive metadata.
--
-- Educational relationships do not authorize access
-- to complete activity records.

DROP POLICY "teachers_view_activity"
ON public.student_activity;


CREATE POLICY "students_select_own_activity"
ON public.student_activity
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


-- =====================================================
-- 4. Student activity insertion
-- =====================================================
--
-- Direct client insertion is temporarily limited to
-- independent activity without teacher attribution
-- or material references.
--
-- Trusted educational attribution and material access
-- validation must be handled by authorized backend
-- operations.
--
-- Event integrity is deferred to G3-F5.

ALTER POLICY "students_insert_own_activity"
ON public.student_activity
TO authenticated
WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
    AND teacher_id IS NULL
    AND material_id IS NULL
);


-- =====================================================
-- 5. Scope preservation
-- =====================================================

-- Preserve service_role_all_activity.
-- Preserve existing table ACLs until G3-F4.
-- Preserve all foreign keys and constraints.
-- No changes to existing application records.
-- No changes to mv_daily_events.
-- No changes to shared Auth, Storage or Kuneo.
--
-- Service-role operations bypass ordinary RLS and
-- require independent application authorization.

COMMIT;