-- G3-F1-D06: Enrollment consistency.
-- Related contract: AUTH-02, AUTH-03, AUTH-08, AUTH-09.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Existing membership is authoritative.
-- Legacy teacher profiles remain a transitional
-- safeguard only when no membership exists.
--
-- Preserve the existing enrollment API contract.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


CREATE OR REPLACE FUNCTION public.aula_join_as_student(
    p_name text,
    p_grade integer,
    p_section text DEFAULT NULL::text
)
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
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '42501';
    END IF;


    -- Preserve existing input validation.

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

    IF v_section IS NOT NULL
       AND char_length(v_section) > 10
    THEN
        RAISE EXCEPTION 'Invalid section'
            USING ERRCODE = '22023';
    END IF;


    -- Serialize concurrent enrollment requests
    -- for the same authenticated identity.

    SELECT email
    INTO v_email
    FROM auth.users
    WHERE id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Authenticated user not found'
            USING ERRCODE = '42501';
    END IF;


    -- Membership is the authoritative role source.

    SELECT role
    INTO v_membership_role
    FROM public.aula_memberships
    WHERE user_id = v_user_id;


    -- Existing membership cannot be converted
    -- or overwritten by student enrollment.

    IF v_membership_role = 'teacher' THEN
        RAISE EXCEPTION
            'Teacher membership cannot enroll as student'
            USING ERRCODE = '42501';
    END IF;


    -- Existing student membership takes precedence
    -- over legacy profiles and Auth metadata.
    --
    -- Do not modify existing academic data.

    IF v_membership_role = 'student' THEN
        RETURN jsonb_build_object(
            'success', true,
            'user_id', v_user_id,
            'role', 'student',
            'membership_created', false
        );
    END IF;


    -- Defensive fail-closed behavior for unexpected
    -- membership roles.

    IF v_membership_role IS NOT NULL THEN
        RAISE EXCEPTION 'Unsupported membership role'
            USING ERRCODE = '42501';
    END IF;


    -- Transitional safeguard:
    -- consult the historical profile only when
    -- the identity has no Aula membership.

    SELECT role
    INTO v_profile_role
    FROM public.profiles
    WHERE id = v_user_id;

    IF v_profile_role = 'teacher' THEN
        RAISE EXCEPTION
            'Teacher profile cannot enroll as student'
            USING ERRCODE = '42501';
    END IF;


    -- Explicit enrollment of a new Aula student.

    INSERT INTO public.profiles (
        id,
        email,
        role
    )
    VALUES (
        v_user_id,
        v_email,
        'student'
    )
    ON CONFLICT (id) DO NOTHING;


    -- Recover residual academic records only
    -- during a new explicit enrollment.

    INSERT INTO public.students (
        user_id,
        name,
        grade,
        section
    )
    VALUES (
        v_user_id,
        v_name,
        p_grade,
        v_section
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        name = EXCLUDED.name,
        grade = EXCLUDED.grade,
        section = EXCLUDED.section,
        updated_at = now();


    INSERT INTO public.aula_memberships (
        user_id,
        role
    )
    VALUES (
        v_user_id,
        'student'
    );


    RETURN jsonb_build_object(
        'success', true,
        'user_id', v_user_id,
        'role', 'student',
        'membership_created', true
    );

END;
$function$;


-- Preserve explicit function ownership and ACLs.

ALTER FUNCTION public.aula_join_as_student(
    text,
    integer,
    text
)
OWNER TO postgres;


REVOKE ALL PRIVILEGES
ON FUNCTION public.aula_join_as_student(
    text,
    integer,
    text
)
FROM PUBLIC, anon, authenticated, service_role;


GRANT EXECUTE
ON FUNCTION public.aula_join_as_student(
    text,
    integer,
    text
)
TO authenticated, service_role;


-- No changes to Auth metadata.
-- No changes to existing memberships.
-- No changes to existing academic records.
-- No changes to Kuneo or shared infrastructure.
-- No changes to the enrollment function signature.

COMMIT;