-- G3-F1-C: Aula Nativa authorization helpers.
-- Related findings: DB-OBS09, DB-OBS10.
-- Authorization contract: AUTH-01 through AUTH-04.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Reuses the existing membership RPC as the protected
-- membership lookup boundary.
-- Does not modify existing policies or application data.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;

-- Verify required dependency.

DO $preflight$
BEGIN
    IF to_regprocedure(
        'public.aula_get_my_membership()'
    ) IS NULL THEN
        RAISE EXCEPTION
            'Required membership function is missing';
    END IF;

    IF to_regclass(
        'public.aula_memberships'
    ) IS NULL THEN
        RAISE EXCEPTION
            'Required membership relation is missing';
    END IF;
END;
$preflight$;


-- 1. Authoritative role of the current identity.

CREATE FUNCTION public.aula_current_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
    SELECT m.role
    FROM public.aula_get_my_membership() AS m;
$function$;


-- 2. Application membership.

CREATE FUNCTION public.aula_is_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
    SELECT COALESCE(
        public.aula_current_role()
            IN ('student', 'teacher'),
        false
    );
$function$;


-- 3. Student authorization.

CREATE FUNCTION public.aula_is_student()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
    SELECT COALESCE(
        public.aula_current_role() = 'student',
        false
    );
$function$;


-- 4. Teacher authorization.

CREATE FUNCTION public.aula_is_teacher()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
    SELECT COALESCE(
        public.aula_current_role() = 'teacher',
        false
    );
$function$;


-- Explicit ownership.

ALTER FUNCTION public.aula_current_role()
    OWNER TO postgres;

ALTER FUNCTION public.aula_is_member()
    OWNER TO postgres;

ALTER FUNCTION public.aula_is_student()
    OWNER TO postgres;

ALTER FUNCTION public.aula_is_teacher()
    OWNER TO postgres;


-- Remove inherited default execution privileges.

REVOKE ALL PRIVILEGES ON FUNCTION
    public.aula_current_role(),
    public.aula_is_member(),
    public.aula_is_student(),
    public.aula_is_teacher()
FROM PUBLIC, anon, authenticated, service_role;


-- Explicit execution permissions.

GRANT EXECUTE ON FUNCTION
    public.aula_current_role(),
    public.aula_is_member(),
    public.aula_is_student(),
    public.aula_is_teacher()
TO authenticated, service_role;


-- Documentation.

COMMENT ON FUNCTION public.aula_current_role()
IS 'Returns the current identity Aula Nativa membership role or NULL.';

COMMENT ON FUNCTION public.aula_is_member()
IS 'Checks whether the current identity has a valid Aula Nativa membership.';

COMMENT ON FUNCTION public.aula_is_student()
IS 'Checks whether the current identity has an Aula Nativa student membership.';

COMMENT ON FUNCTION public.aula_is_teacher()
IS 'Checks whether the current identity has an Aula Nativa teacher membership.';

COMMIT;