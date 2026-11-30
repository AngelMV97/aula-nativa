-- Reconstructed Aula Nativa baseline; inventory 2026-11-28.
-- Isolated Supabase environment only. Do not apply to the existing remote database.
-- Prerequisite: pgvector 0.8.0 in public; Supabase roles and auth already provisioned.
BEGIN;
SET LOCAL search_path = pg_catalog, public, extensions;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'vector' AND e.extversion = '0.8.0' AND n.nspname = 'public') THEN
        RAISE EXCEPTION 'Required pgvector 0.8.0 in public is missing';
    END IF;
END;
$$;

CREATE TABLE public."aula_memberships" (
    "user_id" uuid NOT NULL,
    "role" text NOT NULL,
    "joined_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public."aula_memberships" OWNER TO postgres;
ALTER TABLE public."aula_memberships" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."aula_memberships" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."chat_messages" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "session_id" uuid NOT NULL,
    "sender" text NOT NULL,
    "message_text" text NOT NULL,
    "metadata" jsonb,
    "created_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."chat_messages" OWNER TO postgres;
ALTER TABLE public."chat_messages" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."chat_messages" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."chat_sessions" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "student_id" uuid NOT NULL,
    "phase" text NOT NULL,
    "subject" text,
    "title" text NOT NULL,
    "created_at" timestamp without time zone DEFAULT now(),
    "updated_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."chat_sessions" OWNER TO postgres;
ALTER TABLE public."chat_sessions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."chat_sessions" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."grade_periods" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "teacher_id" uuid NOT NULL,
    "period_name" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now(),
    "updated_at" timestamp with time zone DEFAULT now()
);
ALTER TABLE public."grade_periods" OWNER TO postgres;
ALTER TABLE public."grade_periods" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."grade_periods" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."learning_group_members" (
    "group_id" uuid NOT NULL,
    "user_id" uuid NOT NULL,
    "joined_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public."learning_group_members" OWNER TO postgres;
ALTER TABLE public."learning_group_members" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."learning_group_members" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."learning_groups" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "owner_id" uuid NOT NULL,
    "name" text NOT NULL,
    "description" text,
    "grade" integer,
    "section" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public."learning_groups" OWNER TO postgres;
ALTER TABLE public."learning_groups" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."learning_groups" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."material_embeddings" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "material_id" uuid NOT NULL,
    "content" text NOT NULL,
    "embedding" public.vector(1536) NOT NULL,
    "created_at" timestamp with time zone DEFAULT now()
);
ALTER TABLE public."material_embeddings" OWNER TO postgres;
ALTER TABLE public."material_embeddings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."material_embeddings" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."material_group_access" (
    "material_id" uuid NOT NULL,
    "group_id" uuid NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public."material_group_access" OWNER TO postgres;
ALTER TABLE public."material_group_access" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."material_group_access" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."materials" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "teacher_id" uuid,
    "file_name" text,
    "file_path" text,
    "uploaded_at" timestamp with time zone DEFAULT now(),
    "status" text DEFAULT 'processing'::text,
    "subject" text,
    "storage_path" text,
    "grade" integer,
    "owner_id" uuid NOT NULL,
    "visibility" text DEFAULT 'private'::text NOT NULL
);
ALTER TABLE public."materials" OWNER TO postgres;
ALTER TABLE public."materials" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."materials" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."mocktest_answers" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "question_id" uuid,
    "student_id" uuid,
    "student_answer" text,
    "is_correct" boolean NOT NULL,
    "time_spent_seconds" integer,
    "created_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."mocktest_answers" OWNER TO postgres;
ALTER TABLE public."mocktest_answers" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."mocktest_answers" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."mocktest_leaderboard" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "student_id" uuid,
    "area" text NOT NULL,
    "total_score" integer DEFAULT 0,
    "tests_completed" integer DEFAULT 0,
    "average_score" numeric DEFAULT 0,
    "updated_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."mocktest_leaderboard" OWNER TO postgres;
ALTER TABLE public."mocktest_leaderboard" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."mocktest_leaderboard" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."mocktest_questions" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "session_id" uuid,
    "student_id" uuid,
    "area" text NOT NULL,
    "competency" text,
    "context" text,
    "question_text" text NOT NULL,
    "options" jsonb NOT NULL,
    "correct_answer" text NOT NULL,
    "explanation" text,
    "difficulty" text DEFAULT 'medium'::text,
    "created_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."mocktest_questions" OWNER TO postgres;
ALTER TABLE public."mocktest_questions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."mocktest_questions" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."practice_answers" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "exercise_id" uuid NOT NULL,
    "student_id" uuid NOT NULL,
    "student_answer" text NOT NULL,
    "is_correct" boolean NOT NULL,
    "feedback" text,
    "time_spent_seconds" integer,
    "created_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."practice_answers" OWNER TO postgres;
ALTER TABLE public."practice_answers" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."practice_answers" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."practice_exercises" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "session_id" uuid NOT NULL,
    "student_id" uuid NOT NULL,
    "subject" text NOT NULL,
    "question_text" text NOT NULL,
    "question_type" text NOT NULL,
    "correct_answer" text NOT NULL,
    "options" jsonb,
    "explanation" text,
    "difficulty" text,
    "material_ids" uuid[],
    "created_at" timestamp without time zone DEFAULT now(),
    "metadata" jsonb,
    "time_limit_seconds" integer
);
ALTER TABLE public."practice_exercises" OWNER TO postgres;
ALTER TABLE public."practice_exercises" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."practice_exercises" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."practice_leaderboard" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "student_id" uuid NOT NULL,
    "subject" text NOT NULL,
    "total_score" integer DEFAULT 0,
    "exercises_completed" integer DEFAULT 0,
    "average_accuracy" numeric(5,2) DEFAULT 0,
    "fastest_time_seconds" integer,
    "updated_at" timestamp without time zone DEFAULT now()
);
ALTER TABLE public."practice_leaderboard" OWNER TO postgres;
ALTER TABLE public."practice_leaderboard" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."practice_leaderboard" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."profiles" (
    "id" uuid NOT NULL,
    "email" text,
    "role" text,
    "created_at" timestamp with time zone DEFAULT now()
);
ALTER TABLE public."profiles" OWNER TO postgres;
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."profiles" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."student_activity" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "student_id" uuid,
    "teacher_id" uuid,
    "material_id" uuid,
    "action_type" text NOT NULL,
    "metadata" jsonb,
    "success" boolean,
    "score" numeric,
    "duration_seconds" integer,
    "created_at" timestamp with time zone DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public."student_activity" OWNER TO postgres;
ALTER TABLE public."student_activity" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."student_activity" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."student_grades" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "period_id" uuid NOT NULL,
    "teacher_id" uuid NOT NULL,
    "student_code" text NOT NULL,
    "student_name" text NOT NULL,
    "score" numeric(3,1) NOT NULL,
    "created_at" timestamp with time zone DEFAULT now(),
    "updated_at" timestamp with time zone DEFAULT now(),
    "assessments" jsonb DEFAULT '{}'::jsonb
);
ALTER TABLE public."student_grades" OWNER TO postgres;
ALTER TABLE public."student_grades" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."student_grades" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public."students" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid,
    "name" text NOT NULL,
    "grade" integer NOT NULL,
    "section" text,
    "student_code" text,
    "created_at" timestamp with time zone DEFAULT now(),
    "updated_at" timestamp with time zone DEFAULT now()
);
ALTER TABLE public."students" OWNER TO postgres;
ALTER TABLE public."students" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."students" FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
