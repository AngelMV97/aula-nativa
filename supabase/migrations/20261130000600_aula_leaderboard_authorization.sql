-- G3-F1-D05: Leaderboard authorization.
-- Related findings: DB-OBS09, DB-OBS11.
-- Ownership: AULA.
-- Isolated validation before remote deployment.
--
-- Direct client access is limited to personal
-- leaderboard statistics.
--
-- Shared rankings must be exposed through authorized
-- backend operations with privacy-preserving responses.
--
-- Score computation and submission integrity
-- remain pending in G3-F5.

BEGIN;

SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;


-- =====================================================
-- 1. Practice leaderboard
-- =====================================================

DROP POLICY "Anyone can view leaderboard"
ON public.practice_leaderboard;


CREATE POLICY "Students can view their own practice leaderboard entry"
ON public.practice_leaderboard
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


DROP POLICY "Students can update their own score"
ON public.practice_leaderboard;


DROP POLICY "Students can update their score"
ON public.practice_leaderboard;


-- =====================================================
-- 2. Mocktest leaderboard
-- =====================================================

DROP POLICY "Students can view all leaderboard entries"
ON public.mocktest_leaderboard;


CREATE POLICY "Students can view their own mocktest leaderboard entry"
ON public.mocktest_leaderboard
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    student_id = (SELECT auth.uid())
    AND (SELECT public.aula_is_student())
);


DROP POLICY "Students can insert/update their own leaderboard entry"
ON public.mocktest_leaderboard;


DROP POLICY "Students can update their own leaderboard entry"
ON public.mocktest_leaderboard;


-- =====================================================
-- 3. Scope preservation
-- =====================================================

-- No direct INSERT, UPDATE or DELETE policies.
-- Preserve existing table ACLs until G3-F4.
-- Preserve service-role access.
-- Preserve existing leaderboard records.
-- Preserve all foreign keys and constraints.
-- No changes to shared Auth, Storage or Kuneo.
--
-- Backend operations must independently enforce
-- membership, score integrity and privacy.

COMMIT;