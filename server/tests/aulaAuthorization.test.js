"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const {
  createRequireAuth,
} = require("../middleware/auth");

const {
  createRequireAulaStudent,
  createRequireAulaTeacher,
  createRequireOwnedSession,
} = require("../middleware/aulaAuthorization");

// Synthetic test identities, unrelated to actual Auth users.
const STUDENT_ID =
  "10000000-0000-4000-8000-000000000001";

const TEACHER_ID =
  "10000000-0000-4000-8000-000000000002";

const EXTERNAL_ID =
  "10000000-0000-4000-8000-000000000003";

const SESSION_ID =
  "20000000-0000-4000-8000-000000000001";

const PRACTICE_ID =
  "20000000-0000-4000-8000-000000000002";

const FOREIGN_ID =
  "20000000-0000-4000-8000-000000000003";

const MISSING_ID =
  "20000000-0000-4000-8000-000000000004";

const MOCKTEST_ID =
  "20000000-0000-4000-8000-000000000005";

const STUDENT_TOKEN = "synthetic-student-token";
const TEACHER_TOKEN = "synthetic-teacher-token";
const EXTERNAL_TOKEN = "synthetic-external-token";

function createFixture() {
  const users = new Map([
    [STUDENT_TOKEN, { id: STUDENT_ID }],
    [TEACHER_TOKEN, { id: TEACHER_ID }],
    [EXTERNAL_TOKEN, { id: EXTERNAL_ID }],
  ]);

  const memberships = [
    {
      user_id: STUDENT_ID,
      role: "student",
      joined_at: "2026-01-01T00:00:00Z",
    },
    {
      user_id: TEACHER_ID,
      role: "teacher",
      joined_at: "2026-01-01T00:00:00Z",
    },
  ];

  const sessions = [
    {
      id: SESSION_ID,
      student_id: STUDENT_ID,
      phase: "assistant",
      subject: "Mathematics",
      title: "Assistant validation",
    },
    {
      id: PRACTICE_ID,
      student_id: STUDENT_ID,
      phase: "practice",
      subject: "Mathematics",
      title: "Practice validation",
    },
    {
      id: FOREIGN_ID,
      student_id: EXTERNAL_ID,
      phase: "assistant",
      subject: "Physics",
      title: "Foreign session",
    },
    {
      id: MOCKTEST_ID,
      student_id: STUDENT_ID,
      phase: "mocktest",
      subject: "Mathematics",
      title: "Mocktest validation",
    },
  ];

  const state = {
    memberships,
    sessions,
    authFailure: false,
    databaseFailure: null,
    calls: [],
    handlerCalls: 0,
  };

  const supabase = {
    auth: {
      async getUser(token) {
        state.calls.push({ type: "auth" });

        if (state.authFailure) {
          throw new Error("Synthetic auth failure");
        }

        const user = users.get(token);

        return user
          ? { data: { user }, error: null }
          : {
              data: null,
              error: { message: "Invalid token" },
            };
      },
    },

    from(table) {
      const filters = [];

      const call = {
        type: "query",
        table,
        filters,
        columns: null,
      };

      state.calls.push(call);

      return {
        select(columns) {
          call.columns = columns;
          return this;
        },

        eq(column, value) {
          filters.push([column, value]);
          return this;
        },

        async maybeSingle() {
          if (state.databaseFailure === table) {
            return {
              data: null,
              error: { code: "TEST_FAILURE" },
            };
          }

          const rows =
            table === "aula_memberships"
              ? state.memberships
              : table === "chat_sessions"
                ? state.sessions
                : null;

          if (!rows) {
            throw new Error("Unexpected table");
          }

          const matches = rows.filter((row) =>
            filters.every(
              ([column, value]) => row[column] === value
            )
          );

          if (matches.length > 1) {
            return {
              data: null,
              error: { code: "PGRST116" },
            };
          }

          return {
            data: matches[0] || null,
            error: null,
          };
        },
      };
    },
  };

  return { state, supabase };
}

async function withApp(run) {
  const { state, supabase } = createFixture();

  const app = express();
  app.use(express.json());

  const requireAuth = createRequireAuth(supabase);

  const requireStudent =
    createRequireAulaStudent(supabase);

  const requireTeacher =
    createRequireAulaTeacher(supabase);

  const requireSession =
    createRequireOwnedSession(supabase, {
      expectedPhase: "assistant",
    });

  function handler(req, res) {
    state.handlerCalls += 1;

    return res.json({
      ok: true,
      userId: req.authUser?.id,
      role: req.aulaMembership?.role,
      sessionId: req.aulaSession?.id,
      phase: req.aulaSession?.phase,
      subject: req.aulaSession?.subject,
    });
  }

  app.post(
    "/student",
    requireAuth,
    requireStudent,
    handler
  );

  app.post(
    "/teacher",
    requireAuth,
    requireTeacher,
    handler
  );

  app.post(
    "/session",
    requireAuth,
    requireStudent,
    requireSession,
    handler
  );

  // Verify fail-closed behavior when middleware is
  // accidentally mounted without its prerequisites.
  app.post(
    "/membership-only",
    requireStudent,
    handler
  );

  app.post(
    "/session-without-membership",
    requireAuth,
    requireSession,
    handler
  );

  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(
      0,
      "127.0.0.1",
      () => resolve(instance)
    );

    instance.once("error", reject);
  });

  const baseUrl =
    `http://127.0.0.1:${server.address().port}`;

  async function request(
    path,
    {
      token = STUDENT_TOKEN,
      authorization,
      body = {},
    } = {}
  ) {
    const headers = {
      "Content-Type": "application/json",
    };

    if (authorization !== undefined) {
      headers.Authorization = authorization;
    } else if (token !== null) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(baseUrl + path, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    return {
      status: response.status,
      body: await response.json(),
    };
  }

  try {
    await run({ request, state, supabase });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });

      server.closeAllConnections?.();
    });
  }
}

function expectDenied(result, state, status) {
  assert.equal(result.status, status);
  assert.equal(result.body.ok, false);
  assert.equal(state.handlerCalls, 0);
}

// ========================================================
// A. Authentication
// ========================================================

test("A-T01 Missing token returns 401", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request("/student", {
      token: null,
    });

    expectDenied(result, state, 401);
    assert.equal(state.calls.length, 0);
  });
});

test("A-T02 Malformed header returns 401", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request("/student", {
      authorization: "Basic invalid",
    });

    expectDenied(result, state, 401);
    assert.equal(state.calls.length, 0);
  });
});

test("A-T03 Invalid token returns 401", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request("/student", {
      token: "invalid-token",
    });

    expectDenied(result, state, 401);
    assert.equal(state.calls.length, 1);
  });
});

test("A-T04 Auth exception fails closed", async () => {
  await withApp(async ({ request, state }) => {
    state.authFailure = true;

    expectDenied(
      await request("/student"),
      state,
      503
    );
  });
});

// ========================================================
// B. Membership and role authorization
// ========================================================

test("B-T01 Student membership accepted", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request("/student");

    assert.equal(result.status, 200);
    assert.equal(result.body.userId, STUDENT_ID);
    assert.equal(result.body.role, "student");
    assert.equal(state.handlerCalls, 1);
  });
});

test("B-T02 Teacher denied student route", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/student", {
        token: TEACHER_TOKEN,
      }),
      state,
      403
    );
  });
});

test("B-T03 External identity denied", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/student", {
        token: EXTERNAL_TOKEN,
      }),
      state,
      403
    );
  });
});

test("B-T04 Teacher membership accepted", async () => {
  await withApp(async ({ request }) => {
    const result = await request("/teacher", {
      token: TEACHER_TOKEN,
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.role, "teacher");
    assert.equal(result.body.userId, TEACHER_ID);
  });
});

test("B-T05 Student denied teacher route", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/teacher"),
      state,
      403
    );
  });
});

test("B-T06 Membership lookup error fails closed", async () => {
  await withApp(async ({ request, state }) => {
    state.databaseFailure = "aula_memberships";

    expectDenied(
      await request("/student"),
      state,
      503
    );
  });
});

test("B-T07 Body cannot override authenticated identity", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request("/student", {
      token: EXTERNAL_TOKEN,
      body: {
        userId: STUDENT_ID,
        student_id: STUDENT_ID,
        role: "student",
      },
    });

    expectDenied(result, state, 403);

    const query = state.calls.find(
      (call) => call.table === "aula_memberships"
    );

    assert.deepEqual(query.filters, [
      ["user_id", EXTERNAL_ID],
    ]);
  });
});

test("B-T08 Revoked membership denied on next request", async () => {
  await withApp(async ({ request, state }) => {
    assert.equal(
      (await request("/student")).status,
      200
    );

    state.memberships = state.memberships.filter(
      (row) => row.user_id !== STUDENT_ID
    );

    const result = await request("/student");

    assert.equal(result.status, 403);
    assert.equal(state.handlerCalls, 1);

    assert.equal(
      state.calls.filter(
        (call) => call.table === "aula_memberships"
      ).length,
      2
    );
  });
});

test("B-T09 Missing authentication prerequisite denied", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/membership-only"),
      state,
      401
    );

    assert.equal(state.calls.length, 0);
  });
});

// ========================================================
// C. Session ownership and phase
// ========================================================

test("C-T01 Owned assistant session accepted", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request("/session", {
      body: { sessionId: SESSION_ID },
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.sessionId, SESSION_ID);
    assert.equal(result.body.phase, "assistant");
    assert.equal(result.body.subject, "Mathematics");

    const query = state.calls.find(
      (call) => call.table === "chat_sessions"
    );

    assert.deepEqual(query.filters, [
      ["id", SESSION_ID],
      ["student_id", STUDENT_ID],
      ["phase", "assistant"],
    ]);
  });
});

test("C-T02 Missing session ID returns 400", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session"),
      state,
      400
    );

    assert.equal(
      state.calls.some(
        (call) => call.table === "chat_sessions"
      ),
      false
    );
  });
});

test("C-T03 Invalid UUID returns 400", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        body: { sessionId: "invalid-uuid" },
      }),
      state,
      400
    );
  });
});

test("C-T04 Foreign session returns 404", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        body: { sessionId: FOREIGN_ID },
      }),
      state,
      404
    );
  });
});

test("C-T05 Missing session returns 404", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        body: { sessionId: MISSING_ID },
      }),
      state,
      404
    );
  });
});

test("C-T06 Practice session rejected by assistant route", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        body: { sessionId: PRACTICE_ID },
      }),
      state,
      404
    );
  });
});

test("C-T07 Mocktest session rejected by assistant route", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        body: { sessionId: MOCKTEST_ID },
      }),
      state,
      404
    );
  });
});

test("C-T08 Body cannot override expected phase", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        body: {
          sessionId: PRACTICE_ID,
          phase: "practice",
        },
      }),
      state,
      404
    );
  });
});

test("C-T09 Session lookup error fails closed", async () => {
  await withApp(async ({ request, state }) => {
    state.databaseFailure = "chat_sessions";

    expectDenied(
      await request("/session", {
        body: { sessionId: SESSION_ID },
      }),
      state,
      503
    );
  });
});

test("C-T10 Missing membership prerequisite denied", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session-without-membership", {
        body: { sessionId: SESSION_ID },
      }),
      state,
      403
    );
  });
});

test("C-T11 Nonmember denied before session lookup", async () => {
  await withApp(async ({ request, state }) => {
    expectDenied(
      await request("/session", {
        token: EXTERNAL_TOKEN,
        body: { sessionId: SESSION_ID },
      }),
      state,
      403
    );

    assert.equal(
      state.calls.some(
        (call) => call.table === "chat_sessions"
      ),
      false
    );
  });
});

test("C-T12 Invalid middleware configuration rejected", () => {
  const { supabase } = createFixture();

  assert.throws(
    () => createRequireOwnedSession(supabase, {
      expectedPhase: "unknown",
    }),
    /valid expected session phase/
  );

  assert.throws(
    () => createRequireOwnedSession(supabase),
    /valid expected session phase/
  );
});