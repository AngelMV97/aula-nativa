-- G3-F2-D02: Material group integrity.
-- Authorization contract: MAT-07, MAT-08, MAT-13.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Protects material-group associations.
-- Preserves restricted access to internal relations.
-- Does not modify Storage or Kuneo infrastructure.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- 1. Preflight existing associations.
--
-- Do not silently delete historical associations.

DO $preflight$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.material_group_access AS mga
        JOIN public.materials AS m
            ON m.id = mga.material_id
        JOIN public.learning_groups AS g
            ON g.id = mga.group_id
        WHERE m.owner_id <> g.owner_id
           OR m.visibility <> 'group'
    ) THEN
        RAISE EXCEPTION
            'Historical material-group inconsistencies detected';
    END IF;
END;
$preflight$;


-- 2. Validate new or modified group associations.
--
-- Parent row locks serialize association creation
-- against concurrent ownership or visibility changes.

CREATE FUNCTION public.aula_validate_material_group_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_material_owner uuid;
    v_group_owner uuid;
    v_visibility text;
    v_owner_role text;
BEGIN
    SELECT m.owner_id, m.visibility
    INTO v_material_owner, v_visibility
    FROM public.materials AS m
    WHERE m.id = NEW.material_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Material does not exist'
            USING ERRCODE = '23503';
    END IF;

    SELECT g.owner_id
    INTO v_group_owner
    FROM public.learning_groups AS g
    WHERE g.id = NEW.group_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Learning group does not exist'
            USING ERRCODE = '23503';
    END IF;

    IF v_material_owner IS DISTINCT FROM v_group_owner THEN
        RAISE EXCEPTION
            'Material and group must have the same owner'
            USING ERRCODE = '23514';
    END IF;

    IF v_visibility IS DISTINCT FROM 'group' THEN
        RAISE EXCEPTION
            'Material must have group visibility'
            USING ERRCODE = '23514';
    END IF;

    SELECT m.role
    INTO v_owner_role
    FROM public.aula_memberships AS m
    WHERE m.user_id = v_material_owner
    FOR SHARE;

    IF v_owner_role IS DISTINCT FROM 'teacher' THEN
        RAISE EXCEPTION
            'Group publication requires a teacher membership'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION public.aula_validate_material_group_access()
    OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_validate_material_group_access()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_validate_material_group_access
BEFORE INSERT OR UPDATE
ON public.material_group_access
FOR EACH ROW
EXECUTE FUNCTION public.aula_validate_material_group_access();


-- 3. Protect material ownership while group
-- associations exist.
--
-- Future authorized transfers must explicitly
-- resolve existing associations first.

CREATE FUNCTION public.aula_guard_material_group_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id
       AND EXISTS (
           SELECT 1
           FROM public.material_group_access AS mga
           WHERE mga.material_id = OLD.id
       )
    THEN
        RAISE EXCEPTION
            'Resolve material-group associations before transferring ownership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION public.aula_guard_material_group_owner()
    OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_guard_material_group_owner()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_guard_material_group_owner
BEFORE UPDATE OF owner_id
ON public.materials
FOR EACH ROW
EXECUTE FUNCTION public.aula_guard_material_group_owner();


-- 4. Protect learning group ownership while
-- material associations exist.

CREATE FUNCTION public.aula_guard_learning_group_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id
       AND EXISTS (
           SELECT 1
           FROM public.material_group_access AS mga
           WHERE mga.group_id = OLD.id
       )
    THEN
        RAISE EXCEPTION
            'Resolve material associations before transferring group ownership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION public.aula_guard_learning_group_owner()
    OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_guard_learning_group_owner()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_guard_learning_group_owner
BEFORE UPDATE OF owner_id
ON public.learning_groups
FOR EACH ROW
EXECUTE FUNCTION public.aula_guard_learning_group_owner();


-- 5. Remove obsolete group associations when a
-- material changes its visibility.
--
-- SECURITY DEFINER is required because authenticated
-- clients have no direct access to material_group_access.

CREATE FUNCTION public.aula_cleanup_material_group_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    IF OLD.visibility = 'group'
       AND NEW.visibility <> 'group'
    THEN
        DELETE FROM public.material_group_access
        WHERE material_id = NEW.id;
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION public.aula_cleanup_material_group_access()
    OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_cleanup_material_group_access()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER aula_cleanup_material_group_access
AFTER UPDATE OF visibility
ON public.materials
FOR EACH ROW
EXECUTE FUNCTION public.aula_cleanup_material_group_access();


-- 6. Documentation.

COMMENT ON FUNCTION
    public.aula_validate_material_group_access()
IS 'Validates material-group ownership, visibility and teacher membership when associations are created or modified.';

COMMENT ON FUNCTION
    public.aula_guard_material_group_owner()
IS 'Prevents material ownership transfers while group associations exist.';

COMMENT ON FUNCTION
    public.aula_guard_learning_group_owner()
IS 'Prevents group ownership transfers while material associations exist.';

COMMENT ON FUNCTION
    public.aula_cleanup_material_group_access()
IS 'Removes obsolete group associations when material visibility changes away from group.';

COMMIT;