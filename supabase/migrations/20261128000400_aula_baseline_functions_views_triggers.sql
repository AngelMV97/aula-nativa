-- G3-E2-C: reconstructed Aula Nativa baseline (not historical SQL).
-- Isolated validation only; do not apply to the existing remote database.
BEGIN;
SET LOCAL search_path = pg_catalog, public;

CREATE OR REPLACE FUNCTION public.aula_get_my_membership()
 RETURNS TABLE(user_id uuid, role text, joined_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT
        m.user_id,
        m.role,
        m.joined_at
    FROM public.aula_memberships AS m
    WHERE m.user_id = (SELECT auth.uid());
$function$;
ALTER FUNCTION public.aula_get_my_membership() OWNER TO postgres;
REVOKE ALL PRIVILEGES ON FUNCTION public.aula_get_my_membership() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.aula_join_as_student(p_name text, p_grade integer, p_section text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_user_id uuid;
    v_email text;
    v_profile_role text;
    v_membership_role text;
    v_name text;
    v_section text;
    v_created boolean := false;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '42501';
    END IF;

    v_name := NULLIF(btrim(p_name), '');
    v_section := NULLIF(upper(btrim(p_section)), '');

    IF v_name IS NULL OR char_length(v_name) > 150 THEN
        RAISE EXCEPTION 'Invalid student name'
            USING ERRCODE = '22023';
    END IF;

    IF p_grade IS NULL OR p_grade NOT BETWEEN 1 AND 11 THEN
        RAISE EXCEPTION 'Invalid grade'
            USING ERRCODE = '22023';
    END IF;

    IF v_section IS NOT NULL AND char_length(v_section) > 10 THEN
        RAISE EXCEPTION 'Invalid section'
            USING ERRCODE = '22023';
    END IF;

    -- Serialize concurrent enrollment requests for this identity.
    SELECT email
    INTO v_email
    FROM auth.users
    WHERE id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Authenticated user not found'
            USING ERRCODE = '42501';
    END IF;

    -- Existing membership takes precedence.
    SELECT role
    INTO v_membership_role
    FROM public.aula_memberships
    WHERE user_id = v_user_id;

    IF v_membership_role = 'teacher' THEN
        RAISE EXCEPTION 'Teacher membership cannot enroll as student'
            USING ERRCODE = '42501';
    END IF;

    SELECT role
    INTO v_profile_role
    FROM public.profiles
    WHERE id = v_user_id;

    IF v_profile_role = 'teacher' THEN
        RAISE EXCEPTION 'Teacher profile cannot enroll as student'
            USING ERRCODE = '42501';
    END IF;

    -- An existing student membership must not be overwritten.
    IF v_membership_role = 'student' THEN
        RETURN jsonb_build_object(
            'success', true,
            'user_id', v_user_id,
            'role', 'student',
            'membership_created', false
        );
    END IF;

    INSERT INTO public.profiles (id, email, role)
    VALUES (v_user_id, v_email, 'student')
    ON CONFLICT (id) DO NOTHING;

    -- A residual academic record from the old global trigger
    -- may exist. Enrollment data takes precedence only now.
    INSERT INTO public.students (
        user_id, name, grade, section
    )
    VALUES (
        v_user_id, v_name, p_grade, v_section
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        name = EXCLUDED.name,
        grade = EXCLUDED.grade,
        section = EXCLUDED.section,
        updated_at = now();

    INSERT INTO public.aula_memberships (user_id, role)
    VALUES (v_user_id, 'student');

    v_created := true;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', v_user_id,
        'role', 'student',
        'membership_created', v_created
    );
END;
$function$;
ALTER FUNCTION public.aula_join_as_student(p_name text, p_grade integer, p_section text) OWNER TO postgres;
REVOKE ALL PRIVILEGES ON FUNCTION public.aula_join_as_student(p_name text, p_grade integer, p_section text) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_chat_session_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;
ALTER FUNCTION public.update_chat_session_timestamp() OWNER TO postgres;
REVOKE ALL PRIVILEGES ON FUNCTION public.update_chat_session_timestamp() FROM PUBLIC, anon, authenticated, service_role;

CREATE MATERIALIZED VIEW public.mv_daily_events AS
SELECT teacher_id,
    date_trunc('day'::text, created_at) AS day,
    count(*) AS events
   FROM public.student_activity
  GROUP BY teacher_id, (date_trunc('day'::text, created_at))
WITH DATA;
ALTER MATERIALIZED VIEW public.mv_daily_events OWNER TO postgres;
REVOKE ALL PRIVILEGES ON TABLE public.mv_daily_events FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER update_chat_sessions_updated_at BEFORE UPDATE ON public.chat_sessions FOR EACH ROW EXECUTE FUNCTION public.update_chat_session_timestamp();

COMMIT;
