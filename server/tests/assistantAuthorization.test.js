"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const createStudentRouter = require("../student");

const STUDENT_ID =
  "30000000-0000-4000-8000-000000000001";

const TEACHER_ID =
  "30000000-0000-4000-8000-000000000002";

const EXTERNAL_ID =
  "30000000-0000-4000-8000-000000000003";

const SESSION_ID =
  "40000000-0000-4000-8000-000000000001";

const FOREIGN_SESSION_ID =
  "40000000-0000-4000-8000-000000000002";

const PRACTICE_SESSION_ID =
  "40000000-0000-4000-8000-000000000003";

const MISSING_SESSION_ID =
  "40000000-0000-4000-8000-000000000004";

const MOCKTEST_SESSION_ID =
  "40000000-0000-4000-8000-000000000005";

function createFixture() {
  const state = {
    calls: [],
    failureTable: null,

    users: {
      "student-token": { id: STUDENT_ID },
      "teacher-token": { id: TEACHER_ID },
      "external-token": { id: EXTERNAL_ID },
    },

    tables: {
      aula_memberships: [
        {
          user_id: STUDENT_ID,
          role: "student",
        },
        {
          user_id: TEACHER_ID,
          role: "teacher",
        },
      ],

      chat_sessions: [
        {
          id: SESSION_ID,
          student_id: STUDENT_ID,
          phase: "assistant",
          subject: "Mathematics",
        },
        {
          id: FOREIGN_SESSION_ID,
          student_id: EXTERNAL_ID,
          phase: "assistant",
          subject: "Physics",
        },
        {
          id: PRACTICE_SESSION_ID,
          student_id: STUDENT_ID,
          phase: "practice",
          subject: "Mathematics",
        },
        {
          id: MOCKTEST_SESSION_ID,
          student_id: STUDENT_ID,
          phase: "mocktest",
          subject: "Mathematics",
        },
      ],

      students: [
        {
          user_id: STUDENT_ID,
          grade: 9,
        },
      ],
    },
  };

  const supabase = {
    auth: {
      async getUser(token) {
        const user = state.users[token];

        return user
          ? { data: { user }, error: null }
          : {
              data: null,
              error: { message: "Invalid token" },
            };
      },
    },

    from(table) {
      const call = {
        table,
        filters: [],
      };

      state.calls.push(call);

      if (!Object.hasOwn(state.tables, table)) {
        throw new Error(
          `Unexpected downstream access: ${table}`
        );
      }

      return {
        select(columns) {
          call.columns = columns;
          return this;
        },

        eq(column, value) {
          call.filters.push([column, value]);
          return this;
        },

        async maybeSingle() {
          if (state.failureTable === table) {
            return {
              data: null,
              error: { code: "TEST_FAILURE" },
            };
          }

          const matches = state.tables[table].filter(
            (row) => call.filters.every(
              ([column, value]) =>
                row[column] === value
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

  app.use(
    "/api",
    createStudentRouter(
      supabase,
      null,
      { useMock: true }
    )
  );

  const server = await new Promise(
    (resolve, reject) => {
      const instance = app.listen(
        0,
        "127.0.0.1",
        () => resolve(instance)
      );

      instance.once("error", reject);
    }
  );

  const baseUrl =
    `http://127.0.0.1:${server.address().port}`;

  async function request({
    token = "student-token",
    body = {
      question: "What is a function?",
      sessionId: SESSION_ID,
    },
  } = {}) {
    const headers = {
      "Content-Type": "application/json",
    };

    if (token !== null) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(
      `${baseUrl}/api/assistant/query`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }
    );

    return {
      status: response.status,
      body: await response.text(),
    };
  }

  try {
    await run({ request, state });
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

function expectTables(state, expected) {
  assert.deepEqual(
    state.calls.map((call) => call.table),
    expected
  );
}

test("C1A-T01 Missing token denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({ token: null });

    assert.equal(result.status, 401);
    expectTables(state, []);
  });
});

test("C1A-T02 Invalid token denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      token: "invalid-token",
    });

    assert.equal(result.status, 401);
    expectTables(state, []);
  });
});

test("C1A-T03 External identity denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      token: "external-token",
    });

    assert.equal(result.status, 403);
    expectTables(state, ["aula_memberships"]);
  });
});

test("C1A-T04 Teacher denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      token: "teacher-token",
    });

    assert.equal(result.status, 403);
    expectTables(state, ["aula_memberships"]);
  });
});

test("C1A-T05 Foreign session denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      body: {
        question: "What is a function?",
        sessionId: FOREIGN_SESSION_ID,
      },
    });

    assert.equal(result.status, 404);

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
    ]);
  });
});

test("C1A-T06 Practice session denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      body: {
        question: "What is a function?",
        sessionId: PRACTICE_SESSION_ID,
      },
    });

    assert.equal(result.status, 404);

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
    ]);
  });
});

test("C1A-T07 Mocktest session denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      body: {
        question: "What is a function?",
        sessionId: MOCKTEST_SESSION_ID,
      },
    });

    assert.equal(result.status, 404);

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
    ]);
  });
});

test("C1A-T08 Nonexistent session denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      body: {
        question: "What is a function?",
        sessionId: MISSING_SESSION_ID,
      },
    });

    assert.equal(result.status, 404);

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
    ]);
  });
});

test("C1A-T09 Invalid session ID denied", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      body: {
        question: "What is a function?",
        sessionId: "invalid-uuid",
      },
    });

    assert.equal(result.status, 400);
    expectTables(state, ["aula_memberships"]);
  });
});

test("C1A-T10 Authorized session reaches handler", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      body: {
        question: "x",
        sessionId: SESSION_ID,
      },
    });

    assert.equal(result.status, 400);

    assert.match(
      result.body,
      /Missing or too-short question/
    );

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
    ]);

    assert.deepEqual(
      state.calls[1].filters,
      [
        ["id", SESSION_ID],
        ["student_id", STUDENT_ID],
        ["phase", "assistant"],
      ]
    );
  });
});

test("C1A-T11 Student context lookup fails closed", async () => {
  await withApp(async ({ request, state }) => {
    state.failureTable = "students";

    const result = await request();

    assert.equal(result.status, 503);

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
      "students",
    ]);
  });
});

test("C1A-T12 Missing student profile denied", async () => {
  await withApp(async ({ request, state }) => {
    state.tables.students = [];

    const result = await request();

    assert.equal(result.status, 403);

    expectTables(state, [
      "aula_memberships",
      "chat_sessions",
      "students",
    ]);
  });
});

test("C1A-T13 Body cannot override identity", async () => {
  await withApp(async ({ request, state }) => {
    const result = await request({
      token: "external-token",
      body: {
        question: "What is a function?",
        sessionId: SESSION_ID,
        studentId: STUDENT_ID,
        student_id: STUDENT_ID,
        role: "student",
      },
    });

    assert.equal(result.status, 403);

    expectTables(state, ["aula_memberships"]);

    assert.deepEqual(
      state.calls[0].filters,
      [["user_id", EXTERNAL_ID]]
    );
  });
});

test("C1A-T14 Revoked membership denied", async () => {
  await withApp(async ({ request, state }) => {
    const first = await request({
      body: {
        question: "x",
        sessionId: SESSION_ID,
      },
    });

    assert.equal(first.status, 400);
    assert.match(
      first.body,
      /Missing or too-short question/
    );

    state.tables.aula_memberships =
      state.tables.aula_memberships.filter(
        (row) => row.user_id !== STUDENT_ID
      );

    state.calls.length = 0;

    const second = await request();

    assert.equal(second.status, 403);
    expectTables(state, ["aula_memberships"]);
  });
});