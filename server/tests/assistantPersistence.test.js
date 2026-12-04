"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  AssistantPersistenceError,
  persistAssistantMessage,
} = require("../utils/assistantPersistence");


// ========================================================
// 01. Fixtures
// ========================================================

const STUDENT =
  "30000000-0000-4000-8000-000000000001";

const SESSION =
  "40000000-0000-4000-8000-000000000001";

const MESSAGE =
  "50000000-0000-4000-8000-000000000001";

const OTHER_SESSION =
  "40000000-0000-4000-8000-000000000002";

const TEXT = "Synthetic assistant response";

const METADATA = {
  suggestions: ["Try another example"],
  sources: [],
  used_rag: false,
};

const ROW = {
  id: MESSAGE,
  session_id: SESSION,
  sender: "assistant",
  message_text: TEXT,
  metadata: METADATA,
  created_at: "2026-12-03T18:00:00",
};


// ========================================================
// 02. Test helpers
// ========================================================

function createMock(result, exception = null) {
  const calls = [];

  return {
    calls,

    supabase: {
      async rpc(name, params) {
        calls.push({
          name,
          params,
        });

        if (exception) {
          throw exception;
        }

        return result;
      },
    },
  };
}

function input(supabase, overrides = {}) {
  return {
    supabase,
    studentId: STUDENT,
    sessionId: SESSION,
    messageText: TEXT,
    metadata: METADATA,
    ...overrides,
  };
}

function hasStatus(status) {
  return (error) =>
    error instanceof AssistantPersistenceError &&
    error.status === status;
}


// ========================================================
// A. Input validation
// ========================================================

test("PERSIST-A01 Invalid student ID rejected", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase, {
        studentId: "invalid",
      })
    ),
    hasStatus(503)
  );

  assert.equal(mock.calls.length, 0);
});


test("PERSIST-A02 Invalid session ID rejected", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase, {
        sessionId: null,
      })
    ),
    hasStatus(503)
  );

  assert.equal(mock.calls.length, 0);
});


test("PERSIST-A03 Empty and whitespace messages rejected", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  for (const messageText of [
    null,
    "",
    "   ",
    "\t\n\r",
  ]) {
    await assert.rejects(
      persistAssistantMessage(
        input(mock.supabase, {
          messageText,
        })
      ),
      hasStatus(503)
    );
  }

  assert.equal(mock.calls.length, 0);
});


test("PERSIST-A04 Oversized message rejected", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase, {
        messageText: "x".repeat(20001),
      })
    ),
    hasStatus(503)
  );

  assert.equal(mock.calls.length, 0);
});


test("PERSIST-A05 Invalid metadata rejected", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  for (const metadata of [
    null,
    [],
    "invalid",
    123,
  ]) {
    await assert.rejects(
      persistAssistantMessage(
        input(mock.supabase, {
          metadata,
        })
      ),
      hasStatus(503)
    );
  }

  assert.equal(mock.calls.length, 0);
});


test("PERSIST-A06 Oversized metadata rejected", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase, {
        metadata: {
          payload: "x".repeat(32769),
        },
      })
    ),
    hasStatus(503)
  );

  assert.equal(mock.calls.length, 0);
});


test("PERSIST-A07 Missing RPC client rejected", async () => {
  await assert.rejects(
    persistAssistantMessage(
      input({})
    ),
    hasStatus(503)
  );
});


// ========================================================
// B. RPC execution
// ========================================================

test("PERSIST-B01 Exact trusted RPC parameters", async () => {
  const mock = createMock({
    data: ROW,
    error: null,
  });

  const result = await persistAssistantMessage(
    input(mock.supabase)
  );

  assert.deepEqual(mock.calls, [
    {
      name: "aula_persist_assistant_message",
      params: {
        p_student_id: STUDENT,
        p_session_id: SESSION,
        p_message_text: TEXT,
        p_metadata: METADATA,
      },
    },
  ]);

  assert.deepEqual(result, ROW);
});


test("PERSIST-B02 Single-row array accepted", async () => {
  const mock = createMock({
    data: [ROW],
    error: null,
  });

  const result = await persistAssistantMessage(
    input(mock.supabase)
  );

  assert.deepEqual(result, ROW);
});


test("PERSIST-B03 Authorization failure returns 403", async () => {
  const mock = createMock({
    data: null,
    error: {
      code: "42501",
      message: "Synthetic authorization failure",
    },
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase)
    ),
    hasStatus(403)
  );

  assert.equal(mock.calls.length, 1);
});


test("PERSIST-B04 Database failure returns 503", async () => {
  const mock = createMock({
    data: null,
    error: {
      code: "TEST_FAILURE",
      message: "Synthetic database failure",
    },
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase)
    ),
    hasStatus(503)
  );

  assert.equal(mock.calls.length, 1);
});


test("PERSIST-B05 RPC exception returns 503", async () => {
  const mock = createMock(
    null,
    new Error("Synthetic connection failure")
  );

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase)
    ),
    hasStatus(503)
  );

  assert.equal(mock.calls.length, 1);
});


// ========================================================
// C. Persisted response validation
// ========================================================

test("PERSIST-C01 Missing or multiple rows rejected", async () => {
  for (const data of [
    null,
    [],
    [ROW, ROW],
  ]) {
    const mock = createMock({
      data,
      error: null,
    });

    await assert.rejects(
      persistAssistantMessage(
        input(mock.supabase)
      ),
      hasStatus(503)
    );
  }
});


test("PERSIST-C02 Incorrect sender rejected", async () => {
  const mock = createMock({
    data: {
      ...ROW,
      sender: "student",
    },
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase)
    ),
    hasStatus(503)
  );
});


test("PERSIST-C03 Incorrect session rejected", async () => {
  const mock = createMock({
    data: {
      ...ROW,
      session_id: OTHER_SESSION,
    },
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase)
    ),
    hasStatus(503)
  );
});


test("PERSIST-C04 Altered message content rejected", async () => {
  const mock = createMock({
    data: {
      ...ROW,
      message_text: "Unexpected content",
    },
    error: null,
  });

  await assert.rejects(
    persistAssistantMessage(
      input(mock.supabase)
    ),
    hasStatus(503)
  );
});


test("PERSIST-C05 Invalid persisted fields rejected", async () => {
  for (const overrides of [
    { id: null },
    { metadata: [] },
    { created_at: null },
    { created_at: "invalid-date" },
  ]) {
    const mock = createMock({
      data: {
        ...ROW,
        ...overrides,
      },
      error: null,
    });

    await assert.rejects(
      persistAssistantMessage(
        input(mock.supabase)
      ),
      hasStatus(503)
    );
  }
});