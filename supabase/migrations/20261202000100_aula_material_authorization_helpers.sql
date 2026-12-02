-- G3-F2-C: Material authorization helpers.
-- Related findings: DB-OBS08, DB-OBS09, DB-OBS10.
-- Authorization contract: MAT-01 through MAT-14.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Establishes reusable material authorization functions.
-- Does not modify existing policies, constraints,
-- application records, Storage or Kuneo infrastructure.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- 1. Verify required dependencies.

DO $preflight$
DECLARE
    v_relation text;
    v_function text;
BEGIN
    FOREACH v_relation IN ARRAY ARRAY[
        'public.materials',
        'public.aula_memberships',
        'public.students',
        'public.learning_groups',
        'public.learning_group_members',
        'public.material_group_access'
    ]
    LOOP
        IF to_regclass(v_relation) IS NULL THEN
            RAISE EXCEPTION
                'Required relation is missing: %',
                v_relation;
        END IF;
    END LOOP;

    FOREACH v_function IN ARRAY ARRAY[
        'public.aula_current_role()',
        'public.aula_is_member()',
        'public.aula_is_student()',
        'public.aula_is_teacher()'
    ]
    LOOP
        IF to_regprocedure(v_function) IS NULL THEN
            RAISE EXCEPTION
                'Required function is missing: %',
                v_function;
        END IF;
    END LOOP;
END;
$preflight$;


-- 2. Publication eligibility.
--
-- Students may create private materials.
-- Teachers may use all supported visibility levels.
-- Missing or unsupported visibility values are denied.
--
-- This function does not establish material ownership.

CREATE FUNCTION public.aula_can_publish_material(
    p_visibility text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
    SELECT COALESCE(
        CASE public.aula_current_role()
            WHEN 'student' THEN
                p_visibility = 'private'
            WHEN 'teacher' THEN
                p_visibility IN (
                    'private',
                    'grade',
                    'group',
                    'community'
                )
            ELSE false
        END,
        false
    );
$function$;


-- 3. Material management authorization.
--
-- Requires valid application membership and ownership.
-- Does not authorize ownership reassignment or
-- arbitrary changes to protected material attributes.

CREATE FUNCTION public.aula_can_manage_material(
    p_material_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT
        p_material_id IS NOT NULL
        AND public.aula_is_member()
        AND EXISTS (
            SELECT 1
            FROM public.materials AS m
            WHERE m.id = p_material_id
              AND m.owner_id = (SELECT auth.uid())
        );
$function$;


-- 4. Material read authorization.
--
-- All ordinary access requires valid membership.
--
-- Owners may access their own materials.
--
-- Non-owner access requires a valid teacher membership
-- for the material owner and an authorized visibility.
--
-- Private:
--   Owner only.
--
-- Grade:
--   Student membership, educational relationship
--   and matching academic grade.
--
-- Group:
--   Student membership and explicit association
--   with a learning group owned by the material owner.
--
-- Community:
--   Valid Aula Nativa membership.
--
-- Processing status is deliberately excluded.
-- Authorization and RAG availability are separate.

CREATE FUNCTION public.aula_can_read_material(
    p_material_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT
        p_material_id IS NOT NULL
        AND public.aula_is_member()
        AND EXISTS (
            SELECT 1
            FROM public.materials AS m
            JOIN public.aula_memberships AS owner_membership
                ON owner_membership.user_id = m.owner_id

            WHERE m.id = p_material_id
              AND owner_membership.role IN (
                  'student',
                  'teacher'
              )

              AND (
                  -- Owner access.

                  m.owner_id = (SELECT auth.uid())

                  OR (
                      -- Shared materials must belong
                      -- to an authorized teacher.

                      owner_membership.role = 'teacher'

                      AND (
                          -- Community visibility.

                          m.visibility = 'community'

                          OR (
                              -- Educational visibility.

                              public.aula_is_student()

                              AND (
                                  -- Grade visibility.

                                  (
                                      m.visibility = 'grade'
                                      AND m.grade BETWEEN 3 AND 11

                                      AND EXISTS (
                                          SELECT 1
                                          FROM public.students AS s
                                          WHERE s.user_id =
                                              (SELECT auth.uid())
                                            AND s.grade = m.grade
                                      )

                                      AND EXISTS (
                                          SELECT 1
                                          FROM public.learning_group_members AS gm
                                          JOIN public.learning_groups AS g
                                              ON g.id = gm.group_id
                                          WHERE gm.user_id =
                                              (SELECT auth.uid())
                                            AND g.owner_id = m.owner_id
                                      )
                                  )

                                  OR

                                  -- Group visibility.

                                  (
                                      m.visibility = 'group'

                                      AND EXISTS (
                                          SELECT 1
                                          FROM public.material_group_access AS mga
                                          JOIN public.learning_groups AS g
                                              ON g.id = mga.group_id
                                          JOIN public.learning_group_members AS gm
                                              ON gm.group_id = g.id

                                          WHERE mga.material_id = m.id
                                            AND g.owner_id = m.owner_id
                                            AND gm.user_id =
                                                (SELECT auth.uid())
                                      )
                                  )
                              )
                          )
                      )
                  )
              )
        );
$function$;


-- 5. Explicit ownership.

ALTER FUNCTION public.aula_can_publish_material(text)
    OWNER TO postgres;

ALTER FUNCTION public.aula_can_manage_material(uuid)
    OWNER TO postgres;

ALTER FUNCTION public.aula_can_read_material(uuid)
    OWNER TO postgres;


-- 6. Remove default execution privileges.

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_can_publish_material(text),
    public.aula_can_manage_material(uuid),
    public.aula_can_read_material(uuid)
FROM PUBLIC, anon, authenticated, service_role;


-- 7. Explicit execution permissions.

GRANT EXECUTE ON FUNCTION
    public.aula_can_publish_material(text),
    public.aula_can_manage_material(uuid),
    public.aula_can_read_material(uuid)
TO authenticated, service_role;


-- 8. Function documentation.

COMMENT ON FUNCTION public.aula_can_publish_material(text)
IS 'Checks whether the current Aula membership role permits the requested material visibility.';

COMMENT ON FUNCTION public.aula_can_manage_material(uuid)
IS 'Checks whether the current Aula member owns the specified material.';

COMMENT ON FUNCTION public.aula_can_read_material(uuid)
IS 'Checks material read authorization using membership, ownership, visibility and authorized educational relationships.';

COMMIT;