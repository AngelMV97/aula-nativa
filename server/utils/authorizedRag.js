"use strict";

const { createClient } = require("@supabase/supabase-js");

const EMBEDDING_DIMENSIONS = 1536;
const MAX_MATERIAL_IDS = 100;
const MAX_TOP_K = 10;
const MAX_CONTEXT_CHARS = 1500;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class RagError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "RagError";
    this.status = status;
  }
}

function normalizeRetrievalOptions(
  materialIds,
  topK = 5
) {
  if (
    !Number.isInteger(topK) ||
    topK < 1 ||
    topK > MAX_TOP_K
  ) {
    throw new RagError(
      400,
      "Invalid retrieval limit"
    );
  }

  if (materialIds === undefined || materialIds === null) {
    return {
      materialIds: null,
      topK,
    };
  }

  if (
    !Array.isArray(materialIds) ||
    materialIds.length > MAX_MATERIAL_IDS ||
    materialIds.some(
      (id) =>
        typeof id !== "string" ||
        !UUID_PATTERN.test(id)
    )
  ) {
    throw new RagError(
      400,
      "Invalid material selection"
    );
  }

  return {
    materialIds: [
      ...new Set(
        materialIds.map((id) => id.toLowerCase())
      ),
    ],
    topK,
  };
}

function isValidEmbedding(embedding) {
  return (
    Array.isArray(embedding) &&
    embedding.length === EMBEDDING_DIMENSIONS &&
    embedding.every(
      (value) =>
        typeof value === "number" &&
        Number.isFinite(value)
    ) &&
    embedding.some((value) => value !== 0)
  );
}

function createUserScopedClient(accessToken) {
  if (
    typeof accessToken !== "string" ||
    !accessToken
  ) {
    throw new RagError(
      401,
      "Authentication required"
    );
  }

  const url = process.env.SUPABASE_URL;

  const publicKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!url || !publicKey) {
    throw new RagError(
      503,
      "Document retrieval unavailable"
    );
  }

  return createClient(url, publicKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function retrieveAssistantContext({
  accessToken,
  sessionId,
  queryEmbedding,
  materialIds,
  topK = 5,
  clientFactory = createUserScopedClient,
}) {
  const options = normalizeRetrievalOptions(
    materialIds,
    topK
  );

  if (
    typeof sessionId !== "string" ||
    !UUID_PATTERN.test(sessionId)
  ) {
    throw new RagError(400, "Invalid session ID");
  }

  if (!isValidEmbedding(queryEmbedding)) {
    throw new RagError(
      503,
      "Document retrieval unavailable"
    );
  }

  const client = clientFactory(accessToken);

  let result;

  try {
    result = await client.rpc(
      "aula_retrieve_assistant_context",
      {
        p_session_id: sessionId,
        p_query_embedding: JSON.stringify(
          queryEmbedding
        ),
        p_material_ids: options.materialIds,
        p_top_k: options.topK,
      }
    );
  } catch {
    throw new RagError(
      503,
      "Document retrieval unavailable"
    );
  }

  if (result.error) {
    const code = result.error.code;

    console.error(
      "Authorized RAG retrieval failed:",
      code || "UNKNOWN"
    );

    if (code === "42501") {
      throw new RagError(
        403,
        "Document retrieval access denied"
      );
    }

    if (code === "22023") {
      throw new RagError(
        400,
        "Invalid retrieval parameters"
      );
    }

    throw new RagError(
      503,
      "Document retrieval unavailable"
    );
  }

  if (!Array.isArray(result.data)) {
    throw new RagError(
      503,
      "Invalid document retrieval response"
    );
  }

  return result.data;
}

function buildMaterialContext(rows) {
  let materialContext = "";
  const sources = [];

  for (const row of rows) {
    if (
      typeof row?.material_id !== "string" ||
      !UUID_PATTERN.test(row.material_id) ||
      typeof row.excerpt !== "string" ||
      typeof row.score !== "number" ||
      !Number.isFinite(row.score)
    ) {
      throw new RagError(
        503,
        "Invalid document retrieval response"
      );
    }

    const excerpt = row.excerpt.trim().slice(0, 500);

    if (!excerpt) continue;

    const separator = materialContext
      ? "\n---\n"
      : "";

    const remaining =
      MAX_CONTEXT_CHARS -
      materialContext.length -
      separator.length;

    if (remaining <= 0) break;

    const piece = excerpt.slice(0, remaining);

    materialContext += separator + piece;

    sources.push({
      material_id: row.material_id,
      excerpt: piece,
      score: row.score,
    });
  }

  const materialIds = [
    ...new Set(
      sources.map((source) => source.material_id)
    ),
  ];

  return {
    materialContext,
    sources,
    materialIds,
  };
}

module.exports = {
  RagError,
  normalizeRetrievalOptions,
  isValidEmbedding,
  createUserScopedClient,
  retrieveAssistantContext,
  buildMaterialContext,
};