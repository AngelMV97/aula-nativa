-- Reconstructed baseline, 2026-11-28. Isolated validation only.
-- Preserves known insecure legacy permissions; not a deployment hardening script.
BEGIN;
SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;

CREATE POLICY "Students can insert messages to their sessions" ON public."chat_messages"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((session_id IN ( SELECT chat_sessions.id
   FROM chat_sessions
  WHERE (chat_sessions.student_id = auth.uid()))));

CREATE POLICY "Students can view messages from their sessions" ON public."chat_messages"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((session_id IN ( SELECT chat_sessions.id
   FROM chat_sessions
  WHERE (chat_sessions.student_id = auth.uid()))));

CREATE POLICY "Students can create their own sessions" ON public."chat_sessions"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((student_id = auth.uid()));

CREATE POLICY "Students can delete their own sessions" ON public."chat_sessions"
    AS PERMISSIVE FOR DELETE
    TO "authenticated"
    USING ((student_id = auth.uid()));

CREATE POLICY "Students can update their own sessions" ON public."chat_sessions"
    AS PERMISSIVE FOR UPDATE
    TO "authenticated"
    USING ((student_id = auth.uid()));

CREATE POLICY "Students can view their own sessions" ON public."chat_sessions"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((student_id = auth.uid()));

CREATE POLICY "Teachers can delete their own periods" ON public."grade_periods"
    AS PERMISSIVE FOR DELETE
    TO PUBLIC
    USING ((auth.uid() = teacher_id));

CREATE POLICY "Teachers can insert their own periods" ON public."grade_periods"
    AS PERMISSIVE FOR INSERT
    TO PUBLIC
    WITH CHECK ((auth.uid() = teacher_id));

CREATE POLICY "Teachers can update their own periods" ON public."grade_periods"
    AS PERMISSIVE FOR UPDATE
    TO PUBLIC
    USING ((auth.uid() = teacher_id));

CREATE POLICY "Teachers can view their own periods" ON public."grade_periods"
    AS PERMISSIVE FOR SELECT
    TO PUBLIC
    USING ((auth.uid() = teacher_id));

CREATE POLICY "authenticated_select_materials" ON public."materials"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING (true);

CREATE POLICY "teachers_delete_own_materials" ON public."materials"
    AS PERMISSIVE FOR DELETE
    TO "authenticated"
    USING ((teacher_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "teachers_insert_materials" ON public."materials"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((teacher_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "teachers_update_own_materials" ON public."materials"
    AS PERMISSIVE FOR UPDATE
    TO "authenticated"
    USING ((teacher_id = ( SELECT auth.uid() AS uid)))
    WITH CHECK ((teacher_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Students can insert their own mocktest answers" ON public."mocktest_answers"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((auth.uid() = student_id));

CREATE POLICY "Students can view their own mocktest answers" ON public."mocktest_answers"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((auth.uid() = student_id));

CREATE POLICY "Students can insert/update their own leaderboard entry" ON public."mocktest_leaderboard"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((auth.uid() = student_id));

CREATE POLICY "Students can update their own leaderboard entry" ON public."mocktest_leaderboard"
    AS PERMISSIVE FOR UPDATE
    TO "authenticated"
    USING ((auth.uid() = student_id));

CREATE POLICY "Students can view all leaderboard entries" ON public."mocktest_leaderboard"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING (true);

CREATE POLICY "Students can insert their own mocktest questions" ON public."mocktest_questions"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((auth.uid() = student_id));

CREATE POLICY "Students can view their own mocktest questions" ON public."mocktest_questions"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((auth.uid() = student_id));

CREATE POLICY "Students can insert their own answers" ON public."practice_answers"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((student_id = auth.uid()));

CREATE POLICY "Students can view their own answers" ON public."practice_answers"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((student_id = auth.uid()));

CREATE POLICY "Students can insert their own exercises" ON public."practice_exercises"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((student_id = auth.uid()));

CREATE POLICY "Students can view their own exercises" ON public."practice_exercises"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((student_id = auth.uid()));

CREATE POLICY "Anyone can view leaderboard" ON public."practice_leaderboard"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING (true);

CREATE POLICY "Students can update their own score" ON public."practice_leaderboard"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((( SELECT auth.uid() AS uid) = student_id));

CREATE POLICY "Students can update their score" ON public."practice_leaderboard"
    AS PERMISSIVE FOR UPDATE
    TO "authenticated"
    USING ((( SELECT auth.uid() AS uid) = student_id));

CREATE POLICY "profiles_select_own" ON public."profiles"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "service_role_all_activity" ON public."student_activity"
    AS PERMISSIVE FOR ALL
    TO "service_role"
    USING (true)
    WITH CHECK (true);

CREATE POLICY "students_insert_own_activity" ON public."student_activity"
    AS PERMISSIVE FOR INSERT
    TO "authenticated"
    WITH CHECK ((student_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "teachers_view_activity" ON public."student_activity"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING (((teacher_id = ( SELECT auth.uid() AS uid)) OR (student_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY "Teachers can delete their own students' grades" ON public."student_grades"
    AS PERMISSIVE FOR DELETE
    TO PUBLIC
    USING ((auth.uid() = teacher_id));

CREATE POLICY "Teachers can insert their own students' grades" ON public."student_grades"
    AS PERMISSIVE FOR INSERT
    TO PUBLIC
    WITH CHECK ((auth.uid() = teacher_id));

CREATE POLICY "Teachers can update their own students' grades" ON public."student_grades"
    AS PERMISSIVE FOR UPDATE
    TO PUBLIC
    USING ((auth.uid() = teacher_id));

CREATE POLICY "Teachers can view their own students' grades" ON public."student_grades"
    AS PERMISSIVE FOR SELECT
    TO PUBLIC
    USING ((auth.uid() = teacher_id));

CREATE POLICY "Service role can manage students" ON public."students"
    AS PERMISSIVE FOR ALL
    TO "service_role"
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Students can view own record" ON public."students"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((auth.uid() = user_id));

CREATE POLICY "Teachers can view all students" ON public."students"
    AS PERMISSIVE FOR SELECT
    TO "authenticated"
    USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'teacher'::text)))));

COMMIT;
