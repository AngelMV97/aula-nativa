-- G3-F5-C1-B01: Authorized assistant RAG retrieval.
--
-- Reuses the G3-F2 material authorization contract.
-- Applies the G3-F4 least privilege contract.
--
-- Ownership: AULA.
-- Local validation before remote deployment.
--
-- Does not modify existing tables, policies, records,
-- Storage objects or Kuneo infrastructure.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =========================================================
-- 1. Dependency preflight
-- =========================================================

DO $preflight$
DECLARE
    v_relation text;
    v_function text;
BEGIN
    FOREACH v_relation IN ARRAY ARRAY[
        'public.chat_sessions',
        'public.materials',
        'public.material_embeddings',
        'public.aula_memberships'
    ]
    LOOP
        IF to_regclass(v_relation) IS NULL THEN
            RAISE EXCEPTION
                'Missing relation: %', v_relation;
        END IF;
    END LOOP;

    FOREACH v_function IN ARRAY ARRAY[
        'public.aula_is_student()',
        'public.aula_can_read_material(uuid)'
    ]
    LOOP
        IF to_regprocedure(v_function) IS NULL THEN
            RAISE EXCEPTION
                'Missing function: %', v_function;
        END IF;
    END LOOP;

    IF to_regtype('public.vector') IS NULL THEN
        RAISE EXCEPTION
            'Expected public.vector type is missing';
    END IF;

    IF to_regoperator(
        'public.<=>(public.vector,public.vector)'
    ) IS NULL THEN
        RAISE EXCEPTION
            'Expected cosine distance operator is missing';
    END IF;

    IF to_regprocedure(
        'public.aula_retrieve_assistant_context(uuid,public.vector,uuid[],integer)'
    ) IS NOT NULL THEN
        RAISE EXCEPTION
            'Authorized retrieval function already exists';
    END IF;

    RAISE NOTICE 'B01-01|PASS|Dependencies verified';
END;
$preflight$;


-- =========================================================
-- 2. Authorized retrieval function
-- =========================================================

CREATE FUNCTION public.aula_retrieve_assistant_context(
    p_session_id uuid,
    p_query_embedding public.vector(1536),
    p_material_ids uuid[] DEFAULT NULL,
    p_top_k integer DEFAULT 5
)
RETURNS TABLE (
    material_id uuid,
    excerpt text,
    score double precision
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_user_id uuid;
    v_subject text;
BEGIN
    v_user_id := auth.uid();

    -- Require a real application identity and student role.
    IF v_user_id IS NULL
       OR NOT public.aula_is_student()
    THEN
        RAISE EXCEPTION 'Aula student access required'
            USING ERRCODE = '42501';
    END IF;

    -- Validate request bounds.
    IF p_session_id IS NULL THEN
        RAISE EXCEPTION 'Session ID required'
            USING ERRCODE = '22023';
    END IF;

    IF p_query_embedding IS NULL
       OR public.vector_dims(p_query_embedding) <> 1536
    THEN
        RAISE EXCEPTION 'Invalid query embedding'
            USING ERRCODE = '22023';
    END IF;

    IF public.vector_norm(p_query_embedding) <= 0 THEN
        RAISE EXCEPTION 'Zero query embedding'
            USING ERRCODE = '22023';
    END IF;

    IF p_top_k IS NULL
       OR p_top_k NOT BETWEEN 1 AND 10
    THEN
        RAISE EXCEPTION 'Invalid retrieval limit'
            USING ERRCODE = '22023';
    END IF;

    IF p_material_ids IS NOT NULL
       AND cardinality(p_material_ids) > 100
    THEN
        RAISE EXCEPTION 'Too many requested materials'
            USING ERRCODE = '22023';
    END IF;

    IF p_material_ids IS NOT NULL
       AND array_position(p_material_ids, NULL::uuid)
           IS NOT NULL
    THEN
        RAISE EXCEPTION 'Invalid material selection'
            USING ERRCODE = '22023';
    END IF;

    -- Authorize the session independently of Express.
    SELECT s.subject
    INTO v_subject
    FROM public.chat_sessions AS s
    WHERE s.id = p_session_id
      AND s.student_id = v_user_id
      AND s.phase = 'assistant';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Session not found'
            USING ERRCODE = '42501';
    END IF;

    -- No subject means no automatic document retrieval.
    IF v_subject IS NULL
       OR btrim(v_subject) = ''
    THEN
        RETURN;
    END IF;

    -- Authorization and content retrieval are evaluated
    -- within the same SQL statement and snapshot.
    RETURN QUERY
    WITH authorized_materials AS MATERIALIZED (
        SELECT m.id
        FROM public.materials AS m
        WHERE m.status = 'processed'
          AND m.subject = v_subject
          AND (
              p_material_ids IS NULL
              OR m.id = ANY(p_material_ids)
          )
          AND public.aula_can_read_material(m.id)
    ),
    ranked_chunks AS (
        SELECT
            e.id AS chunk_id,
            e.material_id AS source_id,
            left(btrim(e.content), 500) AS chunk_excerpt,
            e.embedding OPERATOR(public.<=>)
                p_query_embedding AS distance
        FROM public.material_embeddings AS e
        JOIN authorized_materials AS m
          ON m.id = e.material_id
        WHERE btrim(e.content) <> ''
          AND public.vector_norm(e.embedding) > 0
    )
    SELECT
        r.source_id,
        r.chunk_excerpt,
        1.0::double precision - r.distance
    FROM ranked_chunks AS r
    WHERE r.distance >= 0.0
      AND r.distance <= 2.0
    ORDER BY
        r.distance ASC,
        r.chunk_id ASC
    LIMIT p_top_k;
END;
$function$;


-- =========================================================
-- 3. Explicit ownership and privileges
-- =========================================================

ALTER FUNCTION public.aula_retrieve_assistant_context(
    uuid, public.vector, uuid[], integer
)
OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.aula_retrieve_assistant_context(
    uuid, public.vector, uuid[], integer
)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.aula_retrieve_assistant_context(
    uuid, public.vector, uuid[], integer
)
TO authenticated;

COMMENT ON FUNCTION
public.aula_retrieve_assistant_context(
    uuid, public.vector, uuid[], integer
)
IS
'Bounded assistant retrieval using authenticated student identity, owned assistant session and Aula material authorization.';


-- =========================================================
-- 4. Structural postconditions
-- =========================================================

DO $postconditions$
DECLARE
    v_oid oid;
BEGIN
    v_oid := to_regprocedure(
        'public.aula_retrieve_assistant_context(uuid,public.vector,uuid[],integer)'
    );

    IF v_oid IS NULL THEN
        RAISE EXCEPTION 'Retrieval function missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_proc AS p
        WHERE p.oid = v_oid
          AND p.prosecdef
          AND p.provolatile = 's'
          AND pg_get_userbyid(p.proowner) = 'postgres'
          AND 'search_path=""' = ANY(p.proconfig)
    ) THEN
        RAISE EXCEPTION
            'Invalid retrieval function configuration';
    END IF;

    RAISE NOTICE
        'B01-02|PASS|Function configuration verified';

    IF has_function_privilege(
        'anon', v_oid, 'EXECUTE'
    )
    OR has_function_privilege(
        'service_role', v_oid, 'EXECUTE'
    )
    OR NOT has_function_privilege(
        'authenticated', v_oid, 'EXECUTE'
    )
    OR NOT has_function_privilege(
        'postgres', v_oid, 'EXECUTE'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected effective function privileges';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_proc AS p
        CROSS JOIN LATERAL aclexplode(
            COALESCE(
                p.proacl,
                acldefault('f', p.proowner)
            )
        ) AS acl
        WHERE p.oid = v_oid
          AND acl.grantee = 0
          AND acl.privilege_type = 'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Unexpected PUBLIC EXECUTE';
    END IF;

    RAISE NOTICE
        'B01-03|PASS|Least privilege verified';

    IF has_table_privilege(
        'authenticated',
        'public.material_embeddings',
        'SELECT'
    )
    OR has_any_column_privilege(
        'authenticated',
        'public.material_embeddings',
        'SELECT'
    )
    OR has_table_privilege(
        'anon',
        'public.material_embeddings',
        'SELECT'
    )
    OR has_any_column_privilege(
        'anon',
        'public.material_embeddings',
        'SELECT'
    )
    THEN
        RAISE EXCEPTION
            'Unexpected direct embedding access';
    END IF;

    RAISE NOTICE
        'B01-04|PASS|Direct embedding access remains denied';
END;
$postconditions$;

COMMIT;