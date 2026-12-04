"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  RagError,
  normalizeRetrievalOptions,
  isValidEmbedding,
  retrieveAssistantContext,
  buildMaterialContext,
} = require("../utils/authorizedRag");

const SESSION_ID =
  "50000000-0000-4000-8000-000000000001";

const MATERIAL_A =
  "60000000-0000-4000-8000-000000000001";

const MATERIAL_B =
  "60000000-0000-4000-8000-000000000002";

const TOKEN = "synthetic-access-token";

const VECTOR = [
  1,
  ...Array(1535).fill(0),
];

function createFixture({
  data = [],
  error = null,
  shouldThrow = false,
} = {}) {
  const calls = [];

  function clientFactory(token) {
    calls.push({ token });

    return {
      async rpc(name, params) {
        calls.push({ name, params });

        if (shouldThrow) {
          throw new Error("Synthetic RPC failure");
        }

        return { data, error };
      },
    };
  }

  return { calls, clientFactory };
}

function retrieve(fixture, overrides = {}) {
  return retrieveAssistantContext({
    accessToken: TOKEN,
    sessionId: SESSION_ID,
    queryEmbedding: VECTOR,
    materialIds: null,
    topK: 5,
    clientFactory: fixture.clientFactory,
    ...overrides,
  });
}

function expectStatus(status) {
  return (error) =>
    error instanceof RagError &&
    error.status === status;
}


// ========================================================
// A. Retrieval parameters
// ========================================================

test("RAG-A01 Omitted selection permits automatic retrieval", () => {
  assert.deepEqual(
    normalizeRetrievalOptions(undefined),
    {
      materialIds: null,
      topK: 5,
    }
  );
});

test("RAG-A02 Empty selection remains empty", () => {
  assert.deepEqual(
    normalizeRetrievalOptions([]),
    {
      materialIds: [],
      topK: 5,
    }
  );
});

test("RAG-A03 Duplicate material IDs removed", () => {
  assert.deepEqual(
    normalizeRetrievalOptions([
      MATERIAL_A,
      MATERIAL_A,
      MATERIAL_B,
    ]).materialIds,
    [MATERIAL_A, MATERIAL_B]
  );
});

test("RAG-A04 Invalid material selection rejected", () => {
  for (const selection of [
    "invalid",
    ["invalid"],
    [null],
    Array(101).fill(MATERIAL_A),
  ]) {
    assert.throws(
      () => normalizeRetrievalOptions(selection),
      expectStatus(400)
    );
  }
});

test("RAG-A05 Invalid top-k rejected", () => {
  for (const topK of [
    0, 11, -1, 1.5, "5", null,
  ]) {
    assert.throws(
      () => normalizeRetrievalOptions(null, topK),
      expectStatus(400)
    );
  }
});

test("RAG-A06 Embedding validation", () => {
  assert.equal(isValidEmbedding(VECTOR), true);

  assert.equal(isValidEmbedding(null), false);

  assert.equal(
    isValidEmbedding([1, 0, 0]),
    false
  );

  assert.equal(
    isValidEmbedding(Array(1536).fill(0)),
    false
  );

  assert.equal(
    isValidEmbedding([
      Infinity,
      ...Array(1535).fill(0),
    ]),
    false
  );
});


// ========================================================
// B. RPC invocation
// ========================================================

test("RAG-B01 Authenticated token and RPC parameters preserved", async () => {
  const fixture = createFixture();

  await retrieve(fixture, {
    materialIds: [MATERIAL_A],
    topK: 3,
  });

  assert.deepEqual(fixture.calls, [
    {
      token: TOKEN,
    },
    {
      name: "aula_retrieve_assistant_context",
      params: {
        p_session_id: SESSION_ID,
        p_query_embedding: JSON.stringify(VECTOR),
        p_material_ids: [MATERIAL_A],
        p_top_k: 3,
      },
    },
  ]);
});

test("RAG-B02 Empty RPC response accepted without fallback", async () => {
  const fixture = createFixture();

  assert.deepEqual(
    await retrieve(fixture),
    []
  );

  assert.equal(fixture.calls.length, 2);
});

test("RAG-B03 Empty material selection preserved in RPC", async () => {
  const fixture = createFixture();

  await retrieve(fixture, {
    materialIds: [],
  });

  assert.deepEqual(
    fixture.calls[1].params.p_material_ids,
    []
  );
});

test("RAG-B04 Authorization error fails closed", async () => {
  const fixture = createFixture({
    data: null,
    error: { code: "42501" },
  });

  await assert.rejects(
    retrieve(fixture),
    expectStatus(403)
  );

  assert.equal(fixture.calls.length, 2);
});

test("RAG-B05 Invalid RPC parameters rejected", async () => {
  const fixture = createFixture({
    data: null,
    error: { code: "22023" },
  });

  await assert.rejects(
    retrieve(fixture),
    expectStatus(400)
  );
});

test("RAG-B06 Database error fails closed", async () => {
  const fixture = createFixture({
    data: null,
    error: { code: "TEST_FAILURE" },
  });

  await assert.rejects(
    retrieve(fixture),
    expectStatus(503)
  );
});

test("RAG-B07 RPC exception fails closed", async () => {
  const fixture = createFixture({
    shouldThrow: true,
  });

  await assert.rejects(
    retrieve(fixture),
    expectStatus(503)
  );
});

test("RAG-B08 Invalid embedding prevents RPC invocation", async () => {
  const fixture = createFixture();

  await assert.rejects(
    retrieve(fixture, {
      queryEmbedding: [1, 2, 3],
    }),
    expectStatus(503)
  );

  assert.equal(fixture.calls.length, 0);
});

test("RAG-B09 Malformed RPC response rejected", async () => {
  const fixture = createFixture({
    data: null,
  });

  await assert.rejects(
    retrieve(fixture),
    expectStatus(503)
  );
});


// ========================================================
// C. Context construction
// ========================================================

test("RAG-C01 Empty retrieval produces empty context", () => {
  assert.deepEqual(
    buildMaterialContext([]),
    {
      materialContext: "",
      sources: [],
      materialIds: [],
    }
  );
});

test("RAG-C02 Sources match included context", () => {
  const result = buildMaterialContext([
    {
      material_id: MATERIAL_A,
      excerpt: "First authorized fragment",
      score: 0.95,
    },
    {
      material_id: MATERIAL_B,
      excerpt: "Second authorized fragment",
      score: 0.8,
    },
  ]);

  assert.equal(
    result.materialContext,
    "First authorized fragment\n---\nSecond authorized fragment"
  );

  assert.deepEqual(
    result.materialIds,
    [MATERIAL_A, MATERIAL_B]
  );

  assert.equal(result.sources.length, 2);
});

test("RAG-C03 Context length bounded to 1500 characters", () => {
  const rows = Array.from(
    { length: 10 },
    (_, i) => ({
      material_id: MATERIAL_A,
      excerpt: String(i).repeat(700),
      score: 1 - i * 0.05,
    })
  );

  const result = buildMaterialContext(rows);

  assert.equal(
    result.materialContext.length,
    1500
  );

  assert.equal(result.sources.length, 3);

  assert.equal(
    result.sources[0].excerpt.length,
    500
  );

  assert.equal(
    result.sources[2].excerpt.length,
    490
  );

  assert.equal(
    result.materialContext,
    result.sources
      .map((source) => source.excerpt)
      .join("\n---\n")
  );

  assert.deepEqual(
    result.materialIds,
    [MATERIAL_A]
  );
});

test("RAG-C04 Empty fragments ignored", () => {
  const result = buildMaterialContext([
    {
      material_id: MATERIAL_A,
      excerpt: "   ",
      score: 0.9,
    },
  ]);

  assert.equal(result.materialContext, "");
  assert.equal(result.sources.length, 0);
});

test("RAG-C05 Malformed source rejected", () => {
  assert.throws(
    () => buildMaterialContext([
      {
        material_id: MATERIAL_A,
        excerpt: "Invalid score fixture",
        score: NaN,
      },
    ]),
    expectStatus(503)
  );
});