"use strict";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Middleware para comprobar que un material
 * pertenece al usuario autenticado.
 *
 * Debe ejecutarse DESPUÉS de requireAuth.
 */
function createRequireMaterialOwner(supabase, getMaterialId) {
  if (!supabase || typeof supabase.from !== "function") {
    throw new Error("A valid Supabase client is required");
  }

  if (typeof getMaterialId !== "function") {
    throw new Error("getMaterialId must be a function");
  }

  return async function requireMaterialOwner(req, res, next) {
    const userId = req.authUser?.id;

    if (!userId) {
      return res.status(401).json({
        ok: false,
        error: "Authentication required",
      });
    }

    const materialId = getMaterialId(req);

    if (
      typeof materialId !== "string" ||
      !UUID_REGEX.test(materialId)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Invalid materialId",
      });
    }

    try {
      const { data, error } = await supabase
        .from("materials")
        .select("id, owner_id")
        .eq("id", materialId)
        .maybeSingle();

      if (error) {
        console.error(
          "Material authorization query failed:",
          error.message
        );

        return res.status(503).json({
          ok: false,
          error: "Material authorization unavailable",
        });
      }

      // No revelar si un material ajeno existe.
      if (!data || data.owner_id !== userId) {
        return res.status(404).json({
          ok: false,
          error: "Material not found",
        });
      }

      req.authorizedMaterial = data;

      return next();
    } catch (error) {
      console.error(
        "Material authorization error:",
        error?.message || error
      );

      return res.status(503).json({
        ok: false,
        error: "Material authorization unavailable",
      });
    }
  };
}

module.exports = { createRequireMaterialOwner };