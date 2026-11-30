-- Reconstructed Aula Nativa baseline; inventory 2026-11-28.
-- Isolated Supabase environment only. Do not apply to the existing remote database.
BEGIN;
SET LOCAL search_path = pg_catalog, public, extensions;

-- Independent indexes only; constraint-backed indexes are created in migration 002.
-- IVFFlat on empty tables is structurally valid; evaluate rebuilding after data loading.

CREATE INDEX idx_aula_memberships_role ON public.aula_memberships USING btree (role);
CREATE INDEX idx_chat_messages_session ON public.chat_messages USING btree (session_id);
CREATE INDEX idx_chat_sessions_student_phase ON public.chat_sessions USING btree (student_id, phase);
CREATE INDEX idx_grade_periods_teacher ON public.grade_periods USING btree (teacher_id);
CREATE INDEX idx_learning_group_members_user ON public.learning_group_members USING btree (user_id);
CREATE INDEX idx_learning_groups_owner ON public.learning_groups USING btree (owner_id);
CREATE INDEX material_embeddings_embedding_idx ON public.material_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists='100');
CREATE INDEX idx_material_group_access_group ON public.material_group_access USING btree (group_id);
CREATE INDEX idx_materials_grade_subject ON public.materials USING btree (grade, subject);
CREATE INDEX idx_materials_owner_id ON public.materials USING btree (owner_id);
CREATE INDEX idx_materials_subject ON public.materials USING btree (subject);
CREATE INDEX idx_materials_visibility_grade ON public.materials USING btree (visibility, grade);
CREATE INDEX idx_practice_answers_exercise ON public.practice_answers USING btree (exercise_id);
CREATE INDEX idx_practice_answers_student ON public.practice_answers USING btree (student_id);
CREATE INDEX idx_practice_exercises_session ON public.practice_exercises USING btree (session_id);
CREATE INDEX idx_practice_exercises_student ON public.practice_exercises USING btree (student_id);
CREATE UNIQUE INDEX idx_leaderboard_student_subject ON public.practice_leaderboard USING btree (student_id, subject);
CREATE INDEX student_activity_created_at_idx ON public.student_activity USING btree (created_at);
CREATE INDEX student_activity_teacher_id_created_at_idx ON public.student_activity USING btree (teacher_id, created_at);
CREATE INDEX student_activity_teacher_id_idx ON public.student_activity USING btree (teacher_id);
CREATE INDEX idx_student_grades_assessments ON public.student_grades USING gin (assessments);
CREATE INDEX idx_student_grades_period ON public.student_grades USING btree (period_id);
CREATE INDEX idx_student_grades_teacher ON public.student_grades USING btree (teacher_id);
CREATE INDEX idx_students_grade_section ON public.students USING btree (grade, section);
CREATE INDEX idx_students_student_code ON public.students USING btree (student_code);
CREATE INDEX idx_students_user_id ON public.students USING btree (user_id);

COMMIT;
