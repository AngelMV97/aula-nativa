# Database Inventory

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-E1 / G3-E4-B01 |
| Inventory reference date | 2026-11-28 |
| Database platform | Supabase |
| Application schema | `public` |
| Shared application | Kuneo |
| Status | Baseline inventory completed |

## 2. Purpose

This document describes the database structure identified during the Aula Nativa database inventory and baseline reconstruction process.

Its objectives are to:

- Establish a reference for the existing database structure.
- Identify application-owned and shared database components.
- Document dependencies between Aula Nativa, Supabase-managed infrastructure, and Kuneo.
- Support reproducible database reconstruction.
- Provide a foundation for subsequent incremental migrations and security improvements.

This inventory represents the reconstructed baseline, not the chronological history of database changes or a certification of production readiness.

## 3. Database architecture

Aula Nativa and Kuneo currently share a Supabase project while maintaining separate application schemas.

| Schema | Responsibility |
|---|---|
| `public` | Aula Nativa application objects, shared functions, and Kuneo-facing RPC wrappers |
| `kuneo` | Kuneo application data and internal database logic |
| `auth` | Shared authentication and user identities |
| `storage` | Shared file storage infrastructure |
| `extensions` | Database extensions |
| `vault` | Supabase Vault infrastructure |
| `graphql` | GraphQL infrastructure |
| `graphql_public` | Public GraphQL interface |
| `realtime` | Supabase Realtime infrastructure |
| `pgbouncer` | Connection pooling infrastructure |

The `public` schema must not be interpreted as exclusively owned by Aula Nativa. Some functions within this schema serve shared infrastructure or Kuneo.

## 4. Aula Nativa application tables

The reconstructed application baseline contains 19 tables.

### 4.1 Identity and membership

| Table | Responsibility |
|---|---|
| `profiles` | Application profile information |
| `students` | Student-specific information |
| `aula_memberships` | Explicit Aula Nativa membership and application role |

### 4.2 Learning groups

| Table | Responsibility |
|---|---|
| `learning_groups` | Learning group definitions |
| `learning_group_members` | Membership relationships within learning groups |

### 4.3 Learning materials and retrieval

| Table | Responsibility |
|---|---|
| `materials` | Learning material metadata, ownership, and visibility |
| `material_embeddings` | Text fragments and vector representations |
| `material_group_access` | Material access relationships associated with learning groups |

### 4.4 Conversational assistant

| Table | Responsibility |
|---|---|
| `chat_sessions` | Conversational and learning sessions |
| `chat_messages` | Messages associated with sessions |

### 4.5 Practice activities

| Table | Responsibility |
|---|---|
| `practice_exercises` | Practice exercise definitions |
| `practice_answers` | Student practice responses |
| `practice_leaderboard` | Aggregated practice performance |

### 4.6 Mock examinations

| Table | Responsibility |
|---|---|
| `mocktest_questions` | Mock examination questions |
| `mocktest_answers` | Student mock examination responses |
| `mocktest_leaderboard` | Aggregated mock examination performance |

### 4.7 Academic monitoring

| Table | Responsibility |
|---|---|
| `grade_periods` | Academic grading periods |
| `student_grades` | Student assessment and grading records |
| `student_activity` | Learning activity records |

## 5. Structural inventory

| Object category | Count |
|---|---:|
| Aula Nativa tables | 19 |
| Materialized views | 1 |
| Columns, including the materialized view | 140 |
| Constraints | 62 |
| Indexes | 51 |
| Foreign keys referencing `auth.users` | 12 |
| Application RLS policies | 39 |
| Application functions | 3 |
| Application triggers | 1 |

All 19 application tables have Row Level Security enabled.

The presence of RLS does not establish that every access policy or privilege assignment satisfies the intended authorization model.

### 5.1 Constraints

| Constraint type | Count |
|---|---:|
| Primary key | 19 |
| Foreign key | 26 |
| CHECK | 11 |
| UNIQUE | 6 |
| Total | 62 |

All inventoried constraints were validated.

### 5.2 Indexes

| Index method | Count |
|---|---:|
| B-tree | 49 |
| IVFFlat | 1 |
| GIN | 1 |
| Total | 51 |

The IVFFlat index supports cosine-distance vector retrieval.

The GIN index is associated with the assessment data stored in `student_grades`.

## 6. Database functions

### 6.1 Aula Nativa functions

| Function | Responsibility |
|---|---|
| `aula_get_my_membership` | Retrieve the authenticated user's Aula Nativa membership |
| `aula_join_as_student` | Establish explicit student membership |
| `update_chat_session_timestamp` | Maintain the session update timestamp |

The membership functions are implemented as SECURITY DEFINER functions.

Their execution privileges and authorization behavior form part of the database security review.

### 6.2 Shared authentication function

The `public.handle_new_user` function belongs to the shared authentication infrastructure.

It is maintained separately from the Aula Nativa application migrations.

### 6.3 Kuneo-facing functions

The inventory also identified four public-schema RPC wrappers associated with Kuneo.

These functions are intentionally excluded from the Aula Nativa application baseline.

## 7. Triggers

| Trigger | Relation | Responsibility |
|---|---|---|
| `update_chat_sessions_updated_at` | `public.chat_sessions` | Update the session timestamp before an update |
| `on_auth_user_created` | `auth.users` | Execute the shared authentication handler after user creation |

The authentication trigger is a shared infrastructure component and must not be treated as an exclusively Aula Nativa-owned object.

## 8. Materialized view

The application contains the materialized view:

`public.mv_daily_events`

It aggregates learning activity events by teacher and day using `public.student_activity` as its source.

Direct access by anonymous and authenticated application roles is restricted in the reconstructed baseline.

The operational refresh mechanism was not established during the inventory and remains an open observation.

## 9. Database extensions

| Extension | Inventoried version | Schema |
|---|---|---|
| `pg_stat_statements` | 1.11 | `extensions` |
| `pgcrypto` | 1.3 | `extensions` |
| `plpgsql` | 1.0 | `pg_catalog` |
| `supabase_vault` | 0.3.1 | `vault` |
| `uuid-ossp` | 1.1 | `extensions` |
| `vector` | 0.8.0 | `public` |

The application baseline requires pgvector 0.8.0 in the `public` schema.

The isolated validation environment used pgvector 0.8.2 and Supabase Vault 0.3.2. These differences are documented validation-environment adaptations rather than changes to the original baseline.

## 10. Vector retrieval infrastructure

The `public.material_embeddings` table stores:

- A reference to the parent learning material.
- Text content associated with the embedding.
- A vector with 1536 dimensions.
- Creation metadata.

The vector index is defined using:

- Index method: IVFFlat.
- Operator class: `vector_cosine_ops`.
- Lists: 100.

The relationship between learning materials and embeddings includes cascading deletion.

Functional vector validation is documented in `DATABASE_VALIDATION.md`.

## 11. Shared authentication dependencies

The inventory identified 25 foreign keys referencing `auth.users` across the two application schemas:

| Application schema | Foreign keys |
|---|---:|
| `public` | 12 |
| `kuneo` | 13 |
| Total | 25 |

These relationships use cascading deletion.

No direct foreign key relationships between the Aula Nativa and Kuneo application schemas were identified.

Nevertheless, both applications depend on the same authentication identities. Deleting a shared authentication user may therefore affect records belonging to both applications.

Application membership and authentication identity must remain separate concepts.

## 12. Shared storage inventory

| Bucket | Visibility | Objects at inventory time |
|---|---|---:|
| `course-materials` | Public | 203 |
| `materials` | Private | 33 |

The object counts are historical inventory observations, not current operational guarantees.

Four shared storage policies were identified.

Bucket visibility, storage policies, and application-level authorization must be evaluated independently.

The shared storage configuration and its ownership boundaries are documented in `SHARED_INFRASTRUCTURE.md`.

## 13. Kuneo inventory boundary

The shared project inventory identified the following Kuneo components:

| Object category | Count |
|---|---:|
| Tables | 23 |
| Ordinary views | 6 |
| Non-extension functions in the `kuneo` schema | 33 |
| Public-schema RPC wrappers | 4 |
| Non-internal triggers in the `kuneo` schema | 13 |

These components are not included in the Aula Nativa application migrations.

The isolated Aula Nativa validation environment intentionally excludes the Kuneo application schema and its data.

Consequently, Aula Nativa baseline validation must not be interpreted as a complete Kuneo regression test.

## 14. Inventory limitations

The inventory does not establish:

- The chronological history of previous database changes.
- The complete operational ownership of every storage object.
- The refresh schedule of the materialized view.
- Production readiness or regulatory compliance.
- The security correctness of all existing authorization policies.
- The operational performance of vector retrieval under production workloads.

Identified security observations are maintained separately in `DATABASE_SECURITY_FINDINGS.md`.

## 15. Related documentation

- [Database baseline](DATABASE_BASELINE.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Migration strategy](MIGRATION_STRATEGY.md)