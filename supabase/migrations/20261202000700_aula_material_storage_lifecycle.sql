-- G3-F3-D01: Material Storage lifecycle protection.
-- Ownership: AULA.
-- Related findings: STO-OBS04, STO-OBS07, STO-OBS10.
--
-- Prevents direct client deletion of material records
-- while a referenced Storage object exists.
-- Allows cancellation of materials without objects.
-- Does not delete Storage objects.
-- Does not modify Kuneo infrastructure.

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
        'public.aula_can_manage_material(uuid)'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'Material authorization helper is missing';
    END IF;

    IF to_regprocedure(
        'public.aula_guard_material_storage_reference()'
    ) IS NULL
    THEN
        RAISE EXCEPTION
            'Material storage reference guard is missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'materials'
          AND policyname =
              'Aula members can delete own materials'
          AND cmd = 'DELETE'
    ) THEN
        RAISE EXCEPTION
            'Expected material deletion policy is missing';
    END IF;

END;
$preflight$;


-- =====================================================
-- 2. Material deletion guard
-- =====================================================

CREATE FUNCTION
public.aula_guard_material_storage_deletion()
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


    -- Trusted backend and administrative operations
    -- remain responsible for coordinated deletion.

    IF v_request_role IS DISTINCT FROM 'authenticated'
       AND v_request_role IS DISTINCT FROM 'anon'
    THEN
        RETURN OLD;
    END IF;


    -- Materials without a registered Storage path
    -- do not require physical object cleanup.

    IF OLD.storage_path IS NULL THEN
        RETURN OLD;
    END IF;


    -- Prevent direct client deletion while the
    -- referenced Storage object still exists.

    IF EXISTS (

        SELECT 1

        FROM storage.objects AS o

        WHERE o.bucket_id = 'materials'

          AND o.name = OLD.storage_path

    ) THEN

        RAISE EXCEPTION
            'Material deletion requires coordinated Storage cleanup'
            USING ERRCODE = '42501';

    END IF;


    RETURN OLD;

END;
$function$;


ALTER FUNCTION
public.aula_guard_material_storage_deletion()
OWNER TO postgres;


REVOKE ALL ON FUNCTION
public.aula_guard_material_storage_deletion()
FROM PUBLIC, anon, authenticated, service_role;


CREATE TRIGGER aula_guard_material_storage_deletion

BEFORE DELETE

ON public.materials

FOR EACH ROW

EXECUTE FUNCTION
public.aula_guard_material_storage_deletion();


COMMENT ON FUNCTION
public.aula_guard_material_storage_deletion()
IS 'Prevents direct client deletion of material records while a referenced Storage object exists. Trusted operations remain responsible for coordinated physical deletion.';


COMMIT;