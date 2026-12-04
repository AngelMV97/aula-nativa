"use strict";

/**
 * Middleware de autenticación para rutas Express.
 *
 * Recibe un cliente Supabase del servidor y valida
 * el access token de Supabase Auth.
 */
function createRequireAuth(supabase) {
  if (!supabase?.auth?.getUser) {
    throw new Error("A valid Supabase client is required");
  }

  return async function requireAuth(req, res, next) {
    try {
      const authorization = req.get("authorization");

      if (!authorization) {
        return res.status(401).json({
          ok: false,
          error: "Authentication required",
        });
      }

      const match = /^Bearer\s+(\S+)$/i.exec(authorization.trim());

      if (!match) {
        return res.status(401).json({
          ok: false,
          error: "Invalid Authorization header",
        });
      }

      const token = match[1];

      const { data, error } = await supabase.auth.getUser(token);

      if (error || !data?.user) {
        return res.status(401).json({
          ok: false,
          error: "Invalid or expired token",
        });
      }

      req.authUser = data.user;
      req.authAccessToken = token;

      return next();
    } catch (error) {
      console.error(
        "Authentication middleware error:",
        error?.message || error
      );

      return res.status(503).json({
        ok: false,
        error: "Authentication service unavailable",
      });
    }
  };
}

module.exports = { createRequireAuth };