-- G3-F2-E-FIX02: Material read policy consistency.
-- Ownership: AULA.
-- Related findings: DB-OBS08, MAT-OBS01.
--
-- Corrects SELECT policy evaluation during
-- INSERT ... RETURNING.
--
-- Preserves membership requirements and shared
-- material authorization.
-- Does not modify Storage or Kuneo infrastructure.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- 1. Preflight.

DO $preflight$
BEGIN
    IF to_regprocedure(
        'public.aula_can_read_material(uuid)'
    ) IS NULL
    OR to_regprocedure(
        'public.aula_is_member()'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'Required authorization helpers missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'materials'
          AND policyname =
              'Aula members can read authorized materials'
          AND cmd = 'SELECT'
          AND roles = ARRAY['authenticated']::name[]
    ) THEN
        RAISE EXCEPTION
            'Expected material SELECT policy missing';
    END IF;
END;
$preflight$;


-- 2. Evaluate owner authorization directly
-- against the candidate row.
--
-- Shared material authorization continues
-- through the existing authorization helper.

ALTER POLICY "Aula members can read authorized materials"
ON public.materials
TO authenticated
USING (
    (
        owner_id = (SELECT auth.uid())
        AND (SELECT public.aula_is_member())
    )
    OR public.aula_can_read_material(id)
);


-- 3. Document policy semantics.

COMMENT ON POLICY
    "Aula members can read authorized materials"
ON public.materials
IS 'Authorizes active Aula members to read their own materials directly and delegates shared material authorization to aula_can_read_material. Supports INSERT RETURNING without relying on visibility of the newly inserted row in a secondary query.';

COMMIT;