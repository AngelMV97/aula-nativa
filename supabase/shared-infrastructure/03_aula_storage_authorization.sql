-- G3-F3-D02: Shared Storage authorization.
-- Ownership: SHARED.
-- Related findings: DB-OBS06, DB-OBS07,
-- STO-OBS01, STO-OBS02, STO-OBS03.
--
-- Restricts historical Storage policies to course-materials.
-- Applies MAT authorization to the private materials bucket.
-- Preserves current course-materials access behavior.
--
-- Requires explicit authorization before remote deployment.


BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Preflight: required authorization helpers
-- =====================================================

DO $preflight$
BEGIN

    IF to_regprocedure(
        'public.aula_can_read_material_object(text,text)'
    ) IS NULL

    OR to_regprocedure(
        'public.aula_can_upload_material_object(text)'
    ) IS NULL

    OR to_regprocedure(
        'public.aula_guard_material_storage_deletion()'
    ) IS NULL

    THEN
        RAISE EXCEPTION
            'Required G3-F3 authorization helpers are missing';
    END IF;


    -- The current inventory contains exactly two buckets.

    IF (
        SELECT count(*)
        FROM storage.buckets
    ) <> 2 THEN

        RAISE EXCEPTION
            'Unexpected Storage bucket inventory';

    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM storage.buckets
        WHERE id = 'materials'
          AND public IS FALSE
    ) THEN

        RAISE EXCEPTION
            'Expected private materials bucket is missing';

    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM storage.buckets
        WHERE id = 'course-materials'
          AND public IS TRUE
    ) THEN

        RAISE EXCEPTION
            'Expected public course-materials bucket is missing';

    END IF;


    -- Reject unexpected policies rather than silently
    -- preserving potentially overlapping permissions.

    IF (
        SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
    ) <> 4 THEN

        RAISE EXCEPTION
            'Unexpected Storage policy inventory';

    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Allow read access'
          AND cmd = 'SELECT'
          AND permissive = 'PERMISSIVE'
          AND roles = ARRAY['public']::name[]
          AND qual = 'true'
    ) THEN

        RAISE EXCEPTION
            'Historical global read policy has changed';

    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Allow teachers to upload'
          AND cmd = 'INSERT'
          AND permissive = 'PERMISSIVE'
          AND roles = ARRAY['authenticated']::name[]
          AND with_check =
              '(auth.role() = ''authenticated''::text)'
    ) THEN

        RAISE EXCEPTION
            'Historical global upload policy has changed';

    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname =
              'Authenticated users can read materials'
          AND cmd = 'SELECT'
          AND permissive = 'PERMISSIVE'
          AND roles = ARRAY['authenticated']::name[]
          AND qual =
              '(bucket_id = ''materials''::text)'
    ) THEN

        RAISE EXCEPTION
            'Historical materials read policy has changed';

    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname =
              'Authenticated users can upload materials'
          AND cmd = 'INSERT'
          AND permissive = 'PERMISSIVE'
          AND roles = ARRAY['authenticated']::name[]
          AND with_check =
              '(bucket_id = ''materials''::text)'
    ) THEN

        RAISE EXCEPTION
            'Historical materials upload policy has changed';

    END IF;

END;
$preflight$;


-- =====================================================
-- 2. Restrict historical policies
-- =====================================================

ALTER POLICY "Allow read access"

ON storage.objects

TO PUBLIC

USING (
    bucket_id = 'course-materials'
);


ALTER POLICY "Allow teachers to upload"

ON storage.objects

TO authenticated

WITH CHECK (

    bucket_id = 'course-materials'

    AND auth.role() = 'authenticated'

);


-- =====================================================
-- 3. Remove broad materials policies
-- =====================================================

DROP POLICY "Authenticated users can read materials"
ON storage.objects;


DROP POLICY "Authenticated users can upload materials"
ON storage.objects;


-- =====================================================
-- 4. Authorized material object reads
-- =====================================================

CREATE POLICY
"Aula members can read authorized material objects"

ON storage.objects

AS PERMISSIVE

FOR SELECT

TO authenticated

USING (

    bucket_id = 'materials'

    AND public.aula_can_read_material_object(
        name,
        owner_id
    )

);


-- =====================================================
-- 5. Authorized material object uploads
-- =====================================================

CREATE POLICY
"Aula members can upload registered material objects"

ON storage.objects

AS PERMISSIVE

FOR INSERT

TO authenticated

WITH CHECK (

    bucket_id = 'materials'

    AND owner_id = (SELECT auth.uid())::text

    AND public.aula_can_upload_material_object(
        name
    )

);


COMMIT;