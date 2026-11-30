-- ISOLATED VALIDATION ONLY. Never execute against the existing shared project.
BEGIN;
SET LOCAL search_path = pg_catalog, public;
DO $$
BEGIN
    IF to_regprocedure('public.handle_new_user()') IS NOT NULL OR EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgrelid = 'auth.users'::regclass
        AND tgname = 'on_auth_user_created'
    ) THEN
        RAISE EXCEPTION 'Existing shared Auth objects; stop and inspect';
    END IF;
END;
$$;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
    -- Authentication identities are shared across applications.
    -- Application-specific profiles and memberships are created
    -- explicitly through their respective onboarding flows.

    RETURN NEW;
END;
$function$;
ALTER FUNCTION public.handle_new_user() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "postgres";
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "anon";
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "authenticated";
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "service_role";
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
COMMIT;
