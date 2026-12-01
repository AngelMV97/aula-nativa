-- G3-F1-D01: Profile and student authorization.
-- Related findings: DB-OBS09, DB-OBS10.
-- Authorization contract: AUTH-01 through AUTH-06.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Restricts direct client access to profiles and students.
-- Does not modify application records, shared Auth,
-- Storage policies or Kuneo infrastructure.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- 1. Educational relationship authorization.
--
-- A teacher can access a registered student only when:
--   a) the current identity is a valid Aula teacher;
--   b) the target identity is a valid Aula student;
--   c) the teacher owns a learning group;
--   d) the student belongs to that learning group.
--
-- Grade, section and student code are not authorization
-- boundaries.

CREATE FUNCTION public.aula_can_access_student(
    p_student_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT
        p_student_user_id IS NOT NULL
        AND public.aula_is_teacher()
        AND EXISTS (
            SELECT 1
            FROM public.aula_memberships AS m
            JOIN public.learning_group_members AS gm
                ON gm.user_id = m.user_id
            JOIN public.learning_groups AS g
                ON g.id = gm.group_id
            WHERE m.user_id = p_student_user_id
              AND m.role = 'student'
              AND g.owner_id = (SELECT auth.uid())
        );
$function$;

ALTER FUNCTION public.aula_can_access_student(uuid)
    OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_can_access_student(uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.aula_can_access_student(uuid)
TO authenticated, service_role;

COMMENT ON FUNCTION public.aula_can_access_student(uuid)
IS 'Checks whether the current Aula teacher owns a learning group containing the target Aula student.';


-- 2. Profile authorization.
--
-- An authenticated identity without an Aula membership
-- cannot read residual Aula profile records.

ALTER POLICY "profiles_select_own"
ON public.profiles
TO authenticated
USING (
    id = (SELECT auth.uid())
    AND (SELECT public.aula_is_member())
);


-- 3. Student self-access.
--
-- Only an authorized Aula student can read their own
-- academic record.

ALTER POLICY "Students can view own record"
ON public.students
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


-- 4. Replace unrestricted teacher access.

DROP POLICY "Teachers can view all students"
ON public.students;

CREATE POLICY "Teachers can view authorized students"
ON public.students
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    public.aula_can_access_student(user_id)
);


-- 5. Preserve existing service-role policy and table ACLs.
--
-- Backend operations must independently enforce
-- membership, role and resource authorization.

COMMIT;