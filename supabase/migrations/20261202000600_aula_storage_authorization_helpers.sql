-- G3-F3-C05: Storage authorization helpers.
-- Ownership: AULA.
-- Related findings: DB-OBS06, DB-OBS07,
-- STO-OBS01, STO-OBS02, STO-OBS03, STO-OBS05.
--
-- Connects Storage authorization to the MAT contract.
-- Supports verified historical references.
-- Requires canonical paths for new uploads.
-- Does not modify shared Storage policies or Kuneo.


BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Preflight
-- =====================================================

DO $preflight$
BEGIN

    IF to_regprocedure(
        'public.aula_can_read_material(uuid)'
    ) IS NULL

    OR to_regprocedure(
        'public.aula_can_manage_material(uuid)'
    ) IS NULL

    OR to_regprocedure(
        'public.aula_is_member()'
    ) IS NULL

    OR to_regprocedure(
        'public.aula_is_valid_material_storage_path(uuid,uuid,text)'
    ) IS NULL

    THEN
        RAISE EXCEPTION
            'Required authorization helpers are missing';
    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.materials'::regclass
          AND conname = 'materials_storage_path_key'
          AND contype = 'u'
          AND convalidated
    ) THEN
        RAISE EXCEPTION
            'Material storage reference uniqueness is missing';
    END IF;

END;
$preflight$;


-- =====================================================
-- 2. Material object read authorization
-- =====================================================

CREATE FUNCTION public.aula_can_read_material_object(
    p_object_name text,
    p_object_owner_id text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$

    SELECT

        p_object_name IS NOT NULL

        AND p_object_owner_id IS NOT NULL

        AND public.aula_is_member()

        AND EXISTS (

            SELECT 1

            FROM public.materials AS m

            WHERE m.storage_path = p_object_name

              AND m.owner_id::text = p_object_owner_id

              AND public.aula_can_read_material(m.id)

        );

$function$;


ALTER FUNCTION public.aula_can_read_material_object(
    text,
    text
)
OWNER TO postgres;


REVOKE ALL ON FUNCTION
public.aula_can_read_material_object(
    text,
    text
)
FROM PUBLIC, anon, authenticated, service_role;


GRANT EXECUTE ON FUNCTION
public.aula_can_read_material_object(
    text,
    text
)
TO authenticated, service_role;


COMMENT ON FUNCTION
public.aula_can_read_material_object(
    text,
    text
)
IS 'Evaluates material object read authorization using a unique material reference, matching object ownership and the MAT authorization contract. Storage policies must supply the actual object name and owner_id.';


-- =====================================================
-- 3. Material object upload authorization
-- =====================================================

CREATE FUNCTION public.aula_can_upload_material_object(
    p_object_name text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$

    SELECT

        p_object_name IS NOT NULL

        AND public.aula_is_member()

        AND EXISTS (

            SELECT 1

            FROM public.materials AS m

            WHERE m.storage_path = p_object_name

              AND m.owner_id = (SELECT auth.uid())

              AND m.status = 'processing'

              AND public.aula_is_valid_material_storage_path(
                  m.owner_id,
                  m.id,
                  m.storage_path
              )

              AND public.aula_can_manage_material(m.id)

        );

$function$;


ALTER FUNCTION public.aula_can_upload_material_object(
    text
)
OWNER TO postgres;


REVOKE ALL ON FUNCTION
public.aula_can_upload_material_object(
    text
)
FROM PUBLIC, anon, authenticated, service_role;


GRANT EXECUTE ON FUNCTION
public.aula_can_upload_material_object(
    text
)
TO authenticated, service_role;


COMMENT ON FUNCTION
public.aula_can_upload_material_object(
    text
)
IS 'Authorizes an active Aula member to upload a source object for an owned material in processing state with a previously registered canonical Storage path.';


COMMIT;