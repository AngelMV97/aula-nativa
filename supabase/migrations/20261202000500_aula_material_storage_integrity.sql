-- G3-F3-C: Material storage reference integrity.
-- Ownership: AULA.
-- Related findings: DB-OBS06, DB-OBS07,
-- STO-OBS04, STO-OBS05, STO-OBS06.
--
-- Preserves historical material references.
-- Enforces structured references for new client inserts.
-- Does not modify shared Storage policies or Kuneo.


BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Preflight
-- =====================================================

DO $preflight$
BEGIN

    IF to_regclass('public.materials') IS NULL
       OR to_regclass('storage.objects') IS NULL
    THEN
        RAISE EXCEPTION
            'Required relations are missing';
    END IF;

    IF to_regprocedure(
        'public.aula_protect_material_attributes()'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'G3-F2 material protection is missing';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.materials
        WHERE storage_path IS NOT NULL
          AND btrim(storage_path) = ''
    ) THEN
        RAISE EXCEPTION
            'Empty historical storage references detected';
    END IF;

    IF EXISTS (
        SELECT storage_path
        FROM public.materials
        WHERE storage_path IS NOT NULL
        GROUP BY storage_path
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Duplicate historical storage references detected';
    END IF;

END;
$preflight$;


-- =====================================================
-- 2. Unique material storage references
-- =====================================================

ALTER TABLE public.materials
ADD CONSTRAINT materials_storage_path_key
UNIQUE (storage_path);


ALTER TABLE public.materials
ADD CONSTRAINT materials_storage_path_nonempty_check
CHECK (
    storage_path IS NULL
    OR btrim(storage_path) <> ''
);


COMMENT ON CONSTRAINT materials_storage_path_key
ON public.materials
IS 'Prevents multiple material records from referencing the same Storage object path.';


-- =====================================================
-- 3. Structured path validation
-- =====================================================

CREATE FUNCTION public.aula_is_valid_material_storage_path(
    p_owner_id uuid,
    p_material_id uuid,
    p_storage_path text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$

    SELECT COALESCE(
        p_owner_id IS NOT NULL

        AND p_material_id IS NOT NULL

        AND p_storage_path IS NOT NULL

        AND p_storage_path ~ (
            '^'
            || p_owner_id::text
            || '/'
            || p_material_id::text
            || '/source[.][a-z0-9]{1,10}$'
        ),

        false
    );

$function$;


ALTER FUNCTION public.aula_is_valid_material_storage_path(
    uuid,
    uuid,
    text
)
OWNER TO postgres;


REVOKE ALL ON FUNCTION
public.aula_is_valid_material_storage_path(
    uuid,
    uuid,
    text
)
FROM PUBLIC, anon, authenticated, service_role;


GRANT EXECUTE ON FUNCTION
public.aula_is_valid_material_storage_path(
    uuid,
    uuid,
    text
)
TO authenticated, service_role;


COMMENT ON FUNCTION
public.aula_is_valid_material_storage_path(
    uuid,
    uuid,
    text
)
IS 'Validates canonical material Storage paths without establishing material ownership or file content validity.';


-- =====================================================
-- 4. Guard new material references
-- =====================================================

CREATE FUNCTION public.aula_guard_material_storage_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$

DECLARE
    v_request_role text;

BEGIN

    v_request_role := current_setting(
        'role',
        true
    );


    -- Trusted administrative operations remain
    -- responsible for historical reference management.

    IF v_request_role IS DISTINCT FROM 'authenticated'
       AND v_request_role IS DISTINCT FROM 'anon'
    THEN
        RETURN NEW;
    END IF;


    -- Direct clients must register a canonical path.

    IF NOT public.aula_is_valid_material_storage_path(
        NEW.owner_id,
        NEW.id,
        NEW.storage_path
    ) THEN

        RAISE EXCEPTION
            'Invalid material storage reference'
            USING ERRCODE = '23514';

    END IF;


    -- A new material must not claim an object
    -- that already exists in Storage.

    IF EXISTS (
        SELECT 1
        FROM storage.objects AS o
        WHERE o.bucket_id = 'materials'
          AND o.name = NEW.storage_path
    ) THEN

        RAISE EXCEPTION
            'Material storage object already exists'
            USING ERRCODE = '23514';

    END IF;


    RETURN NEW;

END;
$function$;


ALTER FUNCTION
public.aula_guard_material_storage_reference()
OWNER TO postgres;


REVOKE ALL ON FUNCTION
public.aula_guard_material_storage_reference()
FROM PUBLIC, anon, authenticated, service_role;


CREATE TRIGGER aula_guard_material_storage_reference

BEFORE INSERT

ON public.materials

FOR EACH ROW

EXECUTE FUNCTION
public.aula_guard_material_storage_reference();


COMMENT ON FUNCTION
public.aula_guard_material_storage_reference()
IS 'Requires canonical references for direct client material creation and prevents claiming pre-existing Storage objects.';


COMMIT;