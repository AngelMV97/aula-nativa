-- Reconstructed Aula Nativa baseline; inventory 2026-11-28.
-- Isolated Supabase environment only. Do not apply to the existing remote database.
BEGIN;
SET LOCAL search_path = pg_catalog, public, extensions;

-- All primary and unique keys precede foreign keys.

-- PRIMARY KEY
ALTER TABLE public."aula_memberships"
    ADD CONSTRAINT "aula_memberships_pkey" PRIMARY KEY (user_id);
ALTER TABLE public."chat_messages"
    ADD CONSTRAINT "chat_messages_pkey" PRIMARY KEY (id);
ALTER TABLE public."chat_sessions"
    ADD CONSTRAINT "chat_sessions_pkey" PRIMARY KEY (id);
ALTER TABLE public."grade_periods"
    ADD CONSTRAINT "grade_periods_pkey" PRIMARY KEY (id);
ALTER TABLE public."learning_group_members"
    ADD CONSTRAINT "learning_group_members_pkey" PRIMARY KEY (group_id, user_id);
ALTER TABLE public."learning_groups"
    ADD CONSTRAINT "learning_groups_pkey" PRIMARY KEY (id);
ALTER TABLE public."material_embeddings"
    ADD CONSTRAINT "material_embeddings_pkey" PRIMARY KEY (id);
ALTER TABLE public."material_group_access"
    ADD CONSTRAINT "material_group_access_pkey" PRIMARY KEY (material_id, group_id);
ALTER TABLE public."materials"
    ADD CONSTRAINT "materials_pkey" PRIMARY KEY (id);
ALTER TABLE public."mocktest_answers"
    ADD CONSTRAINT "mocktest_answers_pkey" PRIMARY KEY (id);
ALTER TABLE public."mocktest_leaderboard"
    ADD CONSTRAINT "mocktest_leaderboard_pkey" PRIMARY KEY (id);
ALTER TABLE public."mocktest_questions"
    ADD CONSTRAINT "mocktest_questions_pkey" PRIMARY KEY (id);
ALTER TABLE public."practice_answers"
    ADD CONSTRAINT "practice_answers_pkey" PRIMARY KEY (id);
ALTER TABLE public."practice_exercises"
    ADD CONSTRAINT "practice_exercises_pkey" PRIMARY KEY (id);
ALTER TABLE public."practice_leaderboard"
    ADD CONSTRAINT "practice_leaderboard_pkey" PRIMARY KEY (id);
ALTER TABLE public."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY (id);
ALTER TABLE public."student_activity"
    ADD CONSTRAINT "student_activity_pkey" PRIMARY KEY (id);
ALTER TABLE public."student_grades"
    ADD CONSTRAINT "student_grades_pkey" PRIMARY KEY (id);
ALTER TABLE public."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY (id);

-- UNIQUE
ALTER TABLE public."materials"
    ADD CONSTRAINT "unique_user_filename" UNIQUE (teacher_id, file_name);
ALTER TABLE public."mocktest_leaderboard"
    ADD CONSTRAINT "mocktest_leaderboard_student_id_area_key" UNIQUE (student_id, area);
ALTER TABLE public."profiles"
    ADD CONSTRAINT "profiles_email_key" UNIQUE (email);
ALTER TABLE public."student_grades"
    ADD CONSTRAINT "student_grades_period_id_student_code_key" UNIQUE (period_id, student_code);
ALTER TABLE public."students"
    ADD CONSTRAINT "students_student_code_key" UNIQUE (student_code);
ALTER TABLE public."students"
    ADD CONSTRAINT "students_user_id_key" UNIQUE (user_id);

-- CHECK
ALTER TABLE public."aula_memberships"
    ADD CONSTRAINT "aula_memberships_role_check" CHECK (role = ANY (ARRAY['student'::text, 'teacher'::text]));
ALTER TABLE public."chat_messages"
    ADD CONSTRAINT "chat_messages_sender_check" CHECK (sender = ANY (ARRAY['student'::text, 'assistant'::text]));
ALTER TABLE public."chat_sessions"
    ADD CONSTRAINT "chat_sessions_phase_check" CHECK (phase = ANY (ARRAY['assistant'::text, 'practice'::text, 'mocktest'::text]));
ALTER TABLE public."learning_groups"
    ADD CONSTRAINT "learning_groups_name_check" CHECK (char_length(btrim(name)) > 0);
ALTER TABLE public."materials"
    ADD CONSTRAINT "materials_grade_check" CHECK (grade >= 3 AND grade <= 11);
ALTER TABLE public."materials"
    ADD CONSTRAINT "materials_visibility_check" CHECK (visibility = ANY (ARRAY['private'::text, 'grade'::text, 'group'::text]));
ALTER TABLE public."mocktest_questions"
    ADD CONSTRAINT "mocktest_questions_difficulty_check" CHECK (difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'hard'::text]));
ALTER TABLE public."practice_exercises"
    ADD CONSTRAINT "practice_exercises_difficulty_check" CHECK (difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'hard'::text]));
ALTER TABLE public."practice_exercises"
    ADD CONSTRAINT "practice_exercises_question_type_check" CHECK (question_type = ANY (ARRAY['multiple_choice'::text, 'open_ended'::text, 'true_false'::text]));
ALTER TABLE public."profiles"
    ADD CONSTRAINT "profiles_role_check" CHECK (role = ANY (ARRAY['teacher'::text, 'student'::text]));
ALTER TABLE public."student_grades"
    ADD CONSTRAINT "student_grades_score_check" CHECK (score >= 0::numeric AND score <= 5::numeric);

-- FOREIGN KEY
ALTER TABLE public."aula_memberships"
    ADD CONSTRAINT "aula_memberships_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."chat_messages"
    ADD CONSTRAINT "chat_messages_session_id_fkey" FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id) ON DELETE CASCADE;
ALTER TABLE public."chat_sessions"
    ADD CONSTRAINT "chat_sessions_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."grade_periods"
    ADD CONSTRAINT "grade_periods_teacher_id_fkey" FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."learning_group_members"
    ADD CONSTRAINT "learning_group_members_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.learning_groups(id) ON DELETE CASCADE;
ALTER TABLE public."learning_group_members"
    ADD CONSTRAINT "learning_group_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public."learning_groups"
    ADD CONSTRAINT "learning_groups_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public."material_embeddings"
    ADD CONSTRAINT "material_embeddings_material_id_fkey" FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE CASCADE;
ALTER TABLE public."material_group_access"
    ADD CONSTRAINT "material_group_access_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.learning_groups(id) ON DELETE CASCADE;
ALTER TABLE public."material_group_access"
    ADD CONSTRAINT "material_group_access_material_id_fkey" FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE CASCADE;
ALTER TABLE public."materials"
    ADD CONSTRAINT "materials_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES public.profiles(id);
ALTER TABLE public."materials"
    ADD CONSTRAINT "materials_teacher_id_fkey" FOREIGN KEY (teacher_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public."mocktest_answers"
    ADD CONSTRAINT "mocktest_answers_question_id_fkey" FOREIGN KEY (question_id) REFERENCES public.mocktest_questions(id) ON DELETE CASCADE;
ALTER TABLE public."mocktest_answers"
    ADD CONSTRAINT "mocktest_answers_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."mocktest_leaderboard"
    ADD CONSTRAINT "mocktest_leaderboard_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."mocktest_questions"
    ADD CONSTRAINT "mocktest_questions_session_id_fkey" FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id) ON DELETE CASCADE;
ALTER TABLE public."mocktest_questions"
    ADD CONSTRAINT "mocktest_questions_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."practice_answers"
    ADD CONSTRAINT "practice_answers_exercise_id_fkey" FOREIGN KEY (exercise_id) REFERENCES public.practice_exercises(id) ON DELETE CASCADE;
ALTER TABLE public."practice_answers"
    ADD CONSTRAINT "practice_answers_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."practice_exercises"
    ADD CONSTRAINT "practice_exercises_session_id_fkey" FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id) ON DELETE CASCADE;
ALTER TABLE public."practice_exercises"
    ADD CONSTRAINT "practice_exercises_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."practice_leaderboard"
    ADD CONSTRAINT "practice_leaderboard_student_id_fkey" FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."student_grades"
    ADD CONSTRAINT "student_grades_period_id_fkey" FOREIGN KEY (period_id) REFERENCES public.grade_periods(id) ON DELETE CASCADE;
ALTER TABLE public."student_grades"
    ADD CONSTRAINT "student_grades_teacher_id_fkey" FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."students"
    ADD CONSTRAINT "students_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

COMMIT;
