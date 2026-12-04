"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const createRouter = require("../student");


// ========================================================
// 01. Synthetic fixtures
// ========================================================

const S = "30000000-0000-4000-8000-000000000001";
const T = "30000000-0000-4000-8000-000000000002";
const SID = "40000000-0000-4000-8000-000000000001";
const M = "60000000-0000-4000-8000-000000000001";

const V = [
  1,
  ...Array(1535).fill(0),
];

const row = {
  material_id: M,
  excerpt: "AUTHORIZED_FRAGMENT",
  score: 0.95,
};


// ========================================================
// 02. Integration test runner
// ========================================================

async function run(check, opts = {}) {
  const state = {
    tables: [],
    rpc: [],
    prompts: [],
    activity: [],
    orders: [],
    embeddings: 0,
    persistence: [],
    events: [],
  };

  const tables = {
    aula_memberships: [
      {
        user_id: S,
        role: "student",
      },
    ],

    chat_sessions: [
      {
        id: SID,
        student_id: S,
        phase: "assistant",
        subject: "Mathematics",
      },
    ],

    students: [
      {
        user_id: S,
        grade: 9,
      },
    ],

    chat_messages: Array.from(
      { length: 30 },
      (_, i) => ({
        id: String(i + 1).padStart(3, "0"),
        session_id: SID,
        sender: "student",
        message_text:
          `HISTORY_${String(i + 1).padStart(2, "0")}_END`,
        created_at: new Date(
          2026,
          0,
          1,
          0,
          i
        ).toISOString(),
      })
    ),
  };


  // ------------------------------------------------------
  // Mock administrative Supabase client
  // ------------------------------------------------------

  const db = {
    async rpc(name, params) {
        assert.equal(
            name,
            "aula_persist_assistant_message"
        );

        state.persistence.push({
            name,
            params,
        });

        state.events.push("persistence");

        if (opts.persistenceException) {
            throw new Error(
            "Synthetic persistence exception"
            );
        }

        if (opts.persistenceError) {
            return {
            data: null,
            error: opts.persistenceError,
            };
        }

        if (opts.invalidPersistenceResponse) {
            return {
            data: null,
            error: null,
            };
        }

        return {
            data: {
            id: "50000000-0000-4000-8000-000000000001",
            session_id: params.p_session_id,
            sender: "assistant",
            message_text: params.p_message_text,
            metadata: params.p_metadata,
            created_at: "2026-12-03T18:00:00",
            },
            error: null,
        };
    },
    auth: {
      getUser: async (token) => ({
        data: {
          user:
            token === "student-token"
              ? { id: S }
              : null,
        },
        error: null,
      }),
    },

    from(table) {
      state.tables.push(table);

      const filters = [];
      const orders = [];

      let rows = tables[table];

      return {
        select() {
          return this;
        },

        eq(k, v) {
          filters.push([k, v]);

          return this;
        },

        async maybeSingle() {
          return {
            data:
              rows.find((r) =>
                filters.every(
                  ([k, v]) => r[k] === v
                )
              ) || null,

            error: null,
          };
        },

        order(k, o) {
          orders.push([k, o]);
          state.orders.push([k, o]);

          return this;
        },

        async limit(n) {
          let result = rows.filter((r) =>
            filters.every(
              ([k, v]) => r[k] === v
            )
          );

          result.sort((a, b) => {
            for (const [k, o] of orders) {
              const d = String(a[k]).localeCompare(
                String(b[k])
              );

              if (d) {
                return o.ascending ? d : -d;
              }
            }

            return 0;
          });

          return {
            data: result.slice(0, n),
            error: null,
          };
        },

        async insert(payload) {
          assert.equal(
            table,
            "student_activity"
          );

          state.events.push("activity");

          state.activity.push(...payload);

          return {
            error: null,
          };
        },
      };
    },
  };


  // ------------------------------------------------------
  // Preserve original process configuration
  // ------------------------------------------------------

  const oldFetch = global.fetch;
  const oldKey = process.env.OPENAI_API_KEY;
  const oldMock = process.env.MOCK_EMBEDDINGS;

  let server;

  try {
    process.env.OPENAI_API_KEY =
      "synthetic-test-key";

    process.env.MOCK_EMBEDDINGS =
      "false";


    // ----------------------------------------------------
    // Intercept external OpenAI requests
    // ----------------------------------------------------

    global.fetch = async (url, init) => {
      if (
        String(url) ===
        "https://api.openai.com/v1/chat/completions"
      ) {
        state.events.push("generation");
        state.prompts.push(
          JSON.parse(init.body)
        );

        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: "Synthetic model answer",
                },
              },
            ],
          }),
          {
            status: 200,
          }
        );
      }

      throw new Error(
        "Unexpected outbound fetch"
      );
    };


    // ----------------------------------------------------
    // Mount the real production router
    // ----------------------------------------------------

    const app = express();

    app.use(express.json());

    app.use(
      "/api",
      createRouter(
        db,

        {
          embedQuery: async () => {
            state.embeddings++;

            return opts.invalidEmbedding
              ? [1]
              : V;
          },
        },

        {
          ragClientFactory: (token) => ({
            rpc: async (name, params) => {
              state.rpc.push({
                token,
                name,
                params,
              });

              return {
                data: opts.rows ?? [row],
                error: opts.error ?? null,
              };
            },
          }),
        }
      )
    );


    // ----------------------------------------------------
    // Start isolated local HTTP server
    // ----------------------------------------------------

    server = await new Promise(
      (resolve, reject) => {
        const s = app.listen(
          0,
          "127.0.0.1",
          () => resolve(s)
        );

        s.once("error", reject);
      }
    );


    // ----------------------------------------------------
    // Execute actual HTTP request
    // ----------------------------------------------------

    const response = await oldFetch(
      `http://127.0.0.1:${server.address().port}/api/assistant/query`,
      {
        method: "POST",

        headers: {
          Authorization: "Bearer student-token",
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          question: "What is a function?",
          sessionId: SID,
          ...opts.body,
        }),
      }
    );

    const body = await response.json();

    await check({
      status: response.status,
      body,
      ...state,
    });

  } finally {

    // ----------------------------------------------------
    // Restore original process configuration
    // ----------------------------------------------------

    global.fetch = oldFetch;

    for (const [k, v] of [
      ["OPENAI_API_KEY", oldKey],
      ["MOCK_EMBEDDINGS", oldMock],
    ]) {
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }

    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections?.();
      });
    }
  }
}


// ========================================================
// 03. Assertion helpers
// ========================================================

const prompt = (s) =>
  s.prompts[0].messages[1].content;


const success = (s) => {
  assert.equal(s.status, 200);

  assert.equal(
    s.body.answer,
    "Synthetic model answer"
  );

  assert.equal(
    s.prompts.length,
    1
  );

  assert.equal(
    s.persistence.length,
    1
  );

  assert.equal(
    s.body.message.sender,
    "assistant"
  );

  assert.equal(
    s.body.message.session_id,
    SID
  );

  assert.equal(
    s.body.message.message_text,
    s.body.answer
  );

  assert.deepEqual(
    s.body.message.metadata.suggestions,
    s.body.suggestions
  );

  assert.deepEqual(
    s.body.message.metadata.sources,
    s.body.sources
  );

  assert.deepEqual(
    s.events,
    [
      "generation",
      "persistence",
      "activity",
    ]
  );
};


const denied = (s, status) => {
  assert.equal(
    s.status,
    status
  );

  assert.equal(
    s.prompts.length,
    0
  );

  assert.equal(
    s.activity.length,
    0
  );

  assert.equal(
    s.persistence.length,
    0
  );
};


// ========================================================
// 04. Assistant router integration tests
// ========================================================


// --------------------------------------------------------
// T01. Authorized document context reaches the model
// --------------------------------------------------------

test(
  "C05A-T01 Authorized context reaches model",
  () =>
    run((s) => {
      success(s);

      assert.ok(
        prompt(s).includes(row.excerpt)
      );
    })
);


// --------------------------------------------------------
// T02. Validated JWT and session forwarded to RPC
// --------------------------------------------------------

test(
  "C05A-T02 Validated JWT and session forwarded",
  () =>
    run((s) => {
      success(s);

      assert.deepEqual(s.rpc, [
        {
          token: "student-token",

          name: "aula_retrieve_assistant_context",

          params: {
            p_session_id: SID,

            p_query_embedding:
              JSON.stringify(V),

            p_material_ids: null,

            p_top_k: 5,
          },
        },
      ]);
    })
);


// --------------------------------------------------------
// T03. Explicit material selection respected
// --------------------------------------------------------

test(
  "C05A-T03 Explicit selection",
  () =>
    run(
      (s) => {
        success(s);

        assert.deepEqual(
          s.rpc[0].params.p_material_ids,
          [M]
        );

        assert.equal(
          s.rpc[0].params.p_top_k,
          2
        );
      },

      {
        body: {
          materialIds: [M],
          top_k: 2,
        },
      }
    )
);


// --------------------------------------------------------
// T04. Empty selection skips document retrieval
// --------------------------------------------------------

test(
  "C05A-T04 Empty selection skips retrieval",
  () =>
    run(
      (s) => {
        success(s);

        assert.equal(
          s.rpc.length,
          0
        );

        assert.equal(
          s.embeddings,
          0
        );

        assert.deepEqual(
          s.body.sources,
          []
        );
      },

      {
        body: {
          materialIds: [],
        },
      }
    )
);


// --------------------------------------------------------
// T05. Empty retrieval permits general response
// --------------------------------------------------------

test(
  "C05A-T05 Empty retrieval uses general context",
  () =>
    run(
      (s) => {
        success(s);

        assert.equal(
          s.rpc.length,
          1
        );

        assert.deepEqual(
          s.body.sources,
          []
        );

        assert.ok(
          prompt(s).includes(
            "No se recuperaron fragmentos documentales"
          )
        );

        assert.equal(
          s.activity[0].metadata.used_rag,
          false
        );
      },

      {
        rows: [],
      }
    )
);


// --------------------------------------------------------
// T06. Invalid retrieval parameters rejected
// --------------------------------------------------------

test(
  "C05A-T06 Invalid parameters rejected",
  () =>
    run(
      (s) => {
        denied(s, 400);

        assert.equal(
          s.rpc.length,
          0
        );

        assert.equal(
          s.embeddings,
          0
        );
      },

      {
        body: {
          top_k: 11,
        },
      }
    )
);


// --------------------------------------------------------
// T07. RPC authorization failure
// --------------------------------------------------------

test(
  "C05A-T07 RPC authorization failure",
  () =>
    run(
      (s) => {
        denied(s, 403);
      },

      {
        error: {
          code: "42501",
        },
      }
    )
);


// --------------------------------------------------------
// T08. RPC unavailable
// --------------------------------------------------------

test(
  "C05A-T08 RPC unavailable",
  () =>
    run(
      (s) => {
        denied(s, 503);
      },

      {
        error: {
          code: "TEST_FAILURE",
        },
      }
    )
);


// --------------------------------------------------------
// T09. Invalid embedding prevents retrieval
// --------------------------------------------------------

test(
  "C05A-T09 Invalid embedding",
  () =>
    run(
      (s) => {
        denied(s, 503);

        assert.equal(
          s.rpc.length,
          0
        );
      },

      {
        invalidEmbedding: true,
      }
    )
);


// --------------------------------------------------------
// T10. No administrative material queries
// --------------------------------------------------------

test(
  "C05A-T10 No administrative material queries",
  () =>
    run((s) => {
      success(s);

      assert.deepEqual(
        s.tables,
        [
          "aula_memberships",
          "chat_sessions",
          "students",
          "chat_messages",
          "student_activity",
        ]
      );
    })
);


// --------------------------------------------------------
// T11. Arbitrary teacher override ignored
// --------------------------------------------------------

test(
  "C05A-T11 Teacher override ignored",
  () =>
    run(
      (s) => {
        success(s);

        assert.equal(
          s.activity[0].teacher_id,
          null
        );

        assert.equal(
          s.rpc[0].params.p_material_ids,
          null
        );

        assert.equal(
          Object.hasOwn(
            s.rpc[0].params,
            "teacherId"
          ),
          false
        );
      },

      {
        body: {
          teacherId: T,
        },
      }
    )
);


// --------------------------------------------------------
// T12. Sources match the model context
// --------------------------------------------------------

test(
  "C05A-T12 Sources match model context",
  () =>
    run((s) => {
      success(s);

      assert.deepEqual(
        s.body.sources,
        [row]
      );

      assert.ok(
        prompt(s).includes(row.excerpt)
      );
    })
);


// --------------------------------------------------------
// T13. Activity actor derived from authenticated identity
// --------------------------------------------------------

test(
  "C05A-T13 Activity actor derived from auth",
  () =>
    run(
      (s) => {
        success(s);

        assert.equal(
          s.activity[0].student_id,
          S
        );

        assert.equal(
          s.activity[0].material_id,
          M
        );

        assert.equal(
          s.activity[0].metadata.session_id,
          SID
        );
      },

      {
        body: {
          studentId: T,
          student_id: T,
        },
      }
    )
);


// --------------------------------------------------------
// T14. Latest twenty messages in chronological order
// --------------------------------------------------------

test(
  "C05A-T14 Latest twenty messages in chronological order",
  () =>
    run((s) => {
      success(s);

      assert.deepEqual(
        s.orders,
        [
          [
            "created_at",
            {
              ascending: false,
              nullsFirst: false,
            },
          ],
          [
            "id",
            {
              ascending: false,
            },
          ],
        ]
      );

      assert.deepEqual(
        prompt(s).match(
          /HISTORY_\d{2}_END/g
        ),

        Array.from(
          { length: 20 },
          (_, i) =>
            `HISTORY_${i + 11}_END`
        )
      );

      assert.equal(
        s.activity[0].metadata.conversation_length,
        20
      );
    })
);


// ========================================================
// 05. Authoritative persistence integration
// ========================================================

function persistenceDenied(s, status) {
  assert.equal(s.status, status);

  assert.equal(s.prompts.length, 1);

  assert.equal(s.persistence.length, 1);

  assert.equal(s.activity.length, 0);

  assert.equal(
    Object.hasOwn(s.body, "answer"),
    false
  );

  assert.equal(
    Object.hasOwn(s.body, "message"),
    false
  );

  assert.deepEqual(
    s.events,
    [
      "generation",
      "persistence",
    ]
  );
}


// --------------------------------------------------------
// T01. Successful authoritative persistence
// --------------------------------------------------------

test(
  "C2B-T01 Authoritative response persisted",
  () =>
    run((s) => {
      success(s);

      assert.equal(
        s.body.message.id,
        "50000000-0000-4000-8000-000000000001"
      );

      assert.equal(
        s.body.message.created_at,
        "2026-12-03T18:00:00"
      );

      assert.deepEqual(
        s.persistence,
        [
          {
            name: "aula_persist_assistant_message",
            params: {
              p_student_id: S,
              p_session_id: SID,
              p_message_text: s.body.answer,
              p_metadata: {
                suggestions: s.body.suggestions,
                sources: s.body.sources,
                used_rag: true,
              },
            },
          },
        ]
      );
    })
);


// --------------------------------------------------------
// T02. Client cannot override authoritative fields
// --------------------------------------------------------

test(
  "C2B-T02 Client cannot override persisted fields",
  () =>
    run(
      (s) => {
        success(s);

        const params =
          s.persistence[0].params;

        assert.equal(
          params.p_student_id,
          S
        );

        assert.equal(
          params.p_session_id,
          SID
        );

        assert.equal(
          params.p_message_text,
          "Synthetic model answer"
        );

        assert.equal(
          Object.hasOwn(
            params,
            "p_sender"
          ),
          false
        );

        assert.equal(
          Object.hasOwn(
            params,
            "p_created_at"
          ),
          false
        );

        assert.equal(
          Object.hasOwn(
            params.p_metadata,
            "forged"
          ),
          false
        );
      },

      {
        body: {
          studentId: T,
          student_id: T,
          sender: "student",
          answer: "Forged response",
          created_at: "2000-01-01",
          metadata: {
            forged: true,
          },
        },
      }
    )
);


// --------------------------------------------------------
// T03. General answer persisted without RAG
// --------------------------------------------------------

test(
  "C2B-T03 General answer persisted without RAG",
  () =>
    run(
      (s) => {
        success(s);

        assert.deepEqual(
          s.body.message.metadata.sources,
          []
        );

        assert.equal(
          s.body.message.metadata.used_rag,
          false
        );

        assert.equal(
          s.rpc.length,
          0
        );
      },

      {
        body: {
          materialIds: [],
        },
      }
    )
);


// --------------------------------------------------------
// T04. Authorization revoked before persistence
// --------------------------------------------------------

test(
  "C2B-T04 Persistence authorization failure",
  () =>
    run(
      (s) => {
        persistenceDenied(s, 403);
      },

      {
        persistenceError: {
          code: "42501",
        },
      }
    )
);


// --------------------------------------------------------
// T05. Database persistence failure
// --------------------------------------------------------

test(
  "C2B-T05 Database persistence failure",
  () =>
    run(
      (s) => {
        persistenceDenied(s, 503);
      },

      {
        persistenceError: {
          code: "TEST_FAILURE",
        },
      }
    )
);


// --------------------------------------------------------
// T06. Unexpected persistence exception
// --------------------------------------------------------

test(
  "C2B-T06 Persistence exception fails closed",
  () =>
    run(
      (s) => {
        persistenceDenied(s, 503);
      },

      {
        persistenceException: true,
      }
    )
);


// --------------------------------------------------------
// T07. Invalid database response
// --------------------------------------------------------

test(
  "C2B-T07 Invalid persisted response rejected",
  () =>
    run(
      (s) => {
        persistenceDenied(s, 503);
      },

      {
        invalidPersistenceResponse: true,
      }
    )
);
