"use strict";

const AULA_ROLES = new Set(["student", "teacher"]);

const SESSION_PHASES = new Set([
  "assistant",
  "practice",
  "mocktest",
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return (
    typeof value === "string" &&
    UUID_PATTERN.test(value)
  );
}

function reject(res, status, error) {
  return res.status(status).json({
    ok: false,
    error,
  });
}

function validateSupabaseClient(supabase) {
  if (typeof supabase?.from !== "function") {
    throw new Error("A valid Supabase client is required");
  }
}

/**
 * Verifies current Aula Nativa membership.
 *
 * Identity must have been established by createRequireAuth.
 * Membership is retrieved on every protected request.
 */
function createRequireAulaMembership(
  supabase,
  allowedRoles = ["student", "teacher"]
) {
  validateSupabaseClient(supabase);

  if (
    !Array.isArray(allowedRoles) ||
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !AULA_ROLES.has(role))
  ) {
    throw new Error("Invalid Aula Nativa role configuration");
  }

  const roles = new Set(allowedRoles);

  return async function requireAulaMembership(req, res, next) {
    delete req.aulaMembership;

    const userId = req.authUser?.id;

    if (!isUuid(userId)) {
      return reject(res, 401, "Authentication required");
    }

    try {
      const { data: membership, error } = await supabase
        .from("aula_memberships")
        .select("user_id, role, joined_at")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) {
        console.error(
          "Aula membership lookup failed:",
          error.code || "UNKNOWN"
        );

        return reject(
          res,
          503,
          "Authorization service unavailable"
        );
      }

      if (
        !membership ||
        membership.user_id !== userId ||
        !roles.has(membership.role)
      ) {
        return reject(
          res,
          403,
          "Aula Nativa access denied"
        );
      }

      req.aulaMembership = Object.freeze({
        userId: membership.user_id,
        role: membership.role,
        joinedAt: membership.joined_at,
      });
    } catch (error) {
      console.error("Aula membership middleware failed");

      return reject(
        res,
        503,
        "Authorization service unavailable"
      );
    }

    return next();
  };
}

function createRequireAulaStudent(supabase) {
  return createRequireAulaMembership(
    supabase,
    ["student"]
  );
}

function createRequireAulaTeacher(supabase) {
  return createRequireAulaMembership(
    supabase,
    ["teacher"]
  );
}

/**
 * Verifies ownership and phase of a student session.
 *
 * Must run after authentication and student membership
 * authorization.
 */
function createRequireOwnedSession(
  supabase,
  {
    getSessionId = (req) => req.body?.sessionId,
    expectedPhase,
  } = {}
) {
  validateSupabaseClient(supabase);

  if (typeof getSessionId !== "function") {
    throw new Error("A session ID extractor is required");
  }

  if (!SESSION_PHASES.has(expectedPhase)) {
    throw new Error("A valid expected session phase is required");
  }

  return async function requireOwnedSession(req, res, next) {
    delete req.aulaSession;

    const userId = req.authUser?.id;
    const membership = req.aulaMembership;

    if (!isUuid(userId)) {
      return reject(res, 401, "Authentication required");
    }

    if (
      !membership ||
      membership.userId !== userId ||
      membership.role !== "student"
    ) {
      return reject(
        res,
        403,
        "Aula Nativa student access required"
      );
    }

    try {
      const sessionId = getSessionId(req);

      if (!isUuid(sessionId)) {
        return reject(res, 400, "Invalid or missing sessionId");
      }

      const { data: session, error } = await supabase
        .from("chat_sessions")
        .select(
          "id, student_id, phase, subject, title, created_at, updated_at"
        )
        .eq("id", sessionId)
        .eq("student_id", userId)
        .eq("phase", expectedPhase)
        .maybeSingle();

      if (error) {
        console.error(
          "Aula session lookup failed:",
          error.code || "UNKNOWN"
        );

        return reject(
          res,
          503,
          "Authorization service unavailable"
        );
      }

      if (
        !session ||
        session.id.toLowerCase() !== sessionId.toLowerCase() ||
        session.student_id !== userId ||
        session.phase !== expectedPhase
      ) {
        return reject(res, 404, "Session not found");
      }

      req.aulaSession = Object.freeze({
        ...session,
      });
    } catch (error) {
      console.error("Aula session middleware failed");

      return reject(
        res,
        503,
        "Authorization service unavailable"
      );
    }

    return next();
  };
}

module.exports = {
  createRequireAulaMembership,
  createRequireAulaStudent,
  createRequireAulaTeacher,
  createRequireOwnedSession,
};