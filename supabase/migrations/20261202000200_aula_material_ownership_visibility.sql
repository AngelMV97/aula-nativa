-- G3-F2-D01: Material ownership and visibility.
-- Related findings: DB-OBS08, MAT-OBS01 through MAT-OBS05,
-- MAT-OBS11.
-- Authorization contract: MAT-01 through MAT-14.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Establishes material ownership and visibility policies.
-- Preserves existing records and academic grade limits.
-- Does not modify Storage or Kuneo infrastructure.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- 1. Preflight.
--
-- Do not silently resolve historical ownership conflicts
-- or duplicate filenames.

DO $preflight$
BEGIN
    IF to_regprocedure(
        'public.aula_can_read_material(uuid)'
    ) IS NULL
    OR to_regprocedure(
        'public.aula_can_manage_material(uuid)'
    ) IS NULL
    OR to_regprocedure(
        'public.aula_can_publish_material(text)'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'Required material authorization helpers missing';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.materials
        WHERE teacher_id IS NOT NULL
          AND teacher_id <> owner_id
    ) THEN
        RAISE EXCEPTION
            'Historical material ownership conflicts detected';
    END IF;

    IF EXISTS (
        SELECT owner_id, file_name
        FROM public.materials
        WHERE file_name IS NOT NULL
        GROUP BY owner_id, file_name
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Duplicate filenames for the same material owner';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.materials
        WHERE visibility = 'grade'
          AND grade IS NULL
    ) THEN
        RAISE EXCEPTION
            'Grade-visible materials without an academic grade';
    END IF;
END;
$preflight$;


-- 2. Supported visibility levels.

ALTER TABLE public.materials
    DROP CONSTRAINT materials_visibility_check;

ALTER TABLE public.materials
    ADD CONSTRAINT materials_visibility_check
    CHECK (
        visibility IN (
            'private',
            'grade',
            'group',
            'community'
        )
    );


-- 3. Grade visibility requires an academic grade.
--
-- Preserve the existing materials_grade_check
-- constraint restricting grades to 3 through 11.

ALTER TABLE public.materials
    ADD CONSTRAINT materials_grade_visibility_check
    CHECK (
        visibility <> 'grade'
        OR grade IS NOT NULL
    );


-- 4. Historical teacher attribution consistency.

ALTER TABLE public.materials
    ADD CONSTRAINT materials_teacher_owner_check
    CHECK (
        teacher_id IS NULL
        OR teacher_id = owner_id
    );


-- 5. Filename uniqueness by authoritative owner.

ALTER TABLE public.materials
    DROP CONSTRAINT unique_user_filename;

ALTER TABLE public.materials
    ADD CONSTRAINT materials_owner_filename_key
    UNIQUE (owner_id, file_name);


-- 6. Protect client-controlled material attributes.
--
-- SECURITY INVOKER preserves the actual database role.
-- Trusted backend operations remain responsible for
-- validating membership, ownership and resource access.

CREATE FUNCTION public.aula_protect_material_attributes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
BEGIN
    -- Preserve trusted administrative operations.

    IF current_user NOT IN ('anon', 'authenticated') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN

        IF NEW.status IS DISTINCT FROM 'processing' THEN
            RAISE EXCEPTION
                'Initial material status must be processing'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.file_path IS NOT NULL THEN
            RAISE EXCEPTION
                'Material file path is backend-managed'
                USING ERRCODE = '42501';
        END IF;

        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
           OR NEW.teacher_id IS DISTINCT FROM OLD.teacher_id
           OR NEW.status IS DISTINCT FROM OLD.status
           OR NEW.storage_path IS DISTINCT FROM OLD.storage_path
           OR NEW.file_path IS DISTINCT FROM OLD.file_path
           OR NEW.uploaded_at IS DISTINCT FROM OLD.uploaded_at
        THEN
            RAISE EXCEPTION
                'Protected material attributes cannot be modified'
                USING ERRCODE = '42501';
        END IF;

        RETURN NEW;

    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION public.aula_protect_material_attributes()
    OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_protect_material_attributes()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_protect_material_attributes
BEFORE INSERT OR UPDATE
ON public.materials
FOR EACH ROW
EXECUTE FUNCTION public.aula_protect_material_attributes();


-- 7. Replace legacy material policies.

DROP POLICY "authenticated_select_materials"
ON public.materials;

DROP POLICY "teachers_insert_materials"
ON public.materials;

DROP POLICY "teachers_update_own_materials"
ON public.materials;

DROP POLICY "teachers_delete_own_materials"
ON public.materials;


-- 8. Authorized material reads.

CREATE POLICY "Aula members can read authorized materials"
ON public.materials
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    public.aula_can_read_material(id)
);


-- 9. Material creation.
--
-- Ownership must belong to the current identity.
-- Students cannot attribute materials to a teacher.
-- Teacher uploads preserve historical compatibility.

CREATE POLICY "Aula members can create own materials"
ON public.materials
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (
    owner_id = (SELECT auth.uid())

    AND public.aula_can_publish_material(visibility)

    AND (
        (
            (SELECT public.aula_is_student())
            AND teacher_id IS NULL
        )
        OR
        (
            (SELECT public.aula_is_teacher())
            AND teacher_id = owner_id
        )
    )
);


-- 10. Material updates.
--
-- Existing ownership is checked using the old row.
-- The new row must preserve authorized ownership
-- and publication eligibility.

CREATE POLICY "Aula members can update own materials"
ON public.materials
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (
    public.aula_can_manage_material(id)
)
WITH CHECK (
    owner_id = (SELECT auth.uid())

    AND public.aula_can_publish_material(visibility)

    AND (
        teacher_id IS NULL
        OR teacher_id = owner_id
    )
);


-- 11. Material deletion.

CREATE POLICY "Aula members can delete own materials"
ON public.materials
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (
    public.aula_can_manage_material(id)
);


-- 12. Material-specific privilege protection.
--
-- RLS does not protect TRUNCATE.
-- Remove unnecessary direct client privileges from
-- this relation without changing global default ACLs.

REVOKE ALL PRIVILEGES ON TABLE public.materials
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.materials
TO authenticated;


-- 13. Documentation.

COMMENT ON FUNCTION
    public.aula_protect_material_attributes()
IS 'Protects material ownership, processing status and storage references from direct client modification.';

COMMENT ON CONSTRAINT
    materials_owner_filename_key
ON public.materials
IS 'Enforces filename uniqueness per authoritative material owner.';

COMMENT ON CONSTRAINT
    materials_grade_visibility_check
ON public.materials
IS 'Requires an academic grade for grade-visible materials.';

COMMENT ON CONSTRAINT
    materials_teacher_owner_check
ON public.materials
IS 'Prevents historical teacher attribution from referencing a different material owner.';

COMMIT;