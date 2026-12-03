# Database Privilege Authorization

## 1. Purpose

This document defines the database privilege authorization contract for Aula Nativa and records the implementation and isolated validation of G3-F4 — Least Privilege Remediation.

The privilege model complements application membership, Row Level Security, material authorization and Storage authorization.

Database privileges establish which operations a database role may perform. Row Level Security establishes which records that role may access. Constraints and triggers establish additional integrity requirements.

These mechanisms are complementary and must not be treated as interchangeable.

## 2. Implementation status

| Category | Status |
|---|---|
| Authorization contract | Defined |
| Application dependency inventory | Completed |
| Relation privilege remediation | Locally validated |
| Function privilege remediation | Locally validated |
| Default privilege remediation | Partially mitigated and locally validated |
| Functional SQL regression | 59/59 PASS |
| Integrated API regression | 37/37 PASS |
| Remote deployment | Not performed |
| Production readiness | Not approved |

## 3. Scope

The G3-F4 remediation covers:

- Nineteen Aula Nativa application tables in the public schema.
- Application-facing functions and internal trigger functions.
- Effective anonymous and authenticated privileges.
- Preservation of existing trusted backend privileges.
- Explicit default privileges for objects created by postgres in the public schema.
- Functional preservation of previously implemented authorization mechanisms.

The following remain outside the application-specific remediation scope:

- Kuneo schema objects.
- Supabase-managed internal functions.
- Extension-owned functions.
- Shared authentication handler privilege remediation.
- Global function default privilege changes.
- Default privilege changes for other object creators.
- Privileged backend endpoint authorization.
- Remote deployment.

## 4. Privilege authorization contract

| ID | Requirement |
|---|---|
| PRV-01 | Application database privileges must follow a default-deny model. |
| PRV-02 | Anonymous clients must not receive direct access to Aula Nativa application tables. |
| PRV-03 | Authenticated clients must receive only operations required by the established application contract. |
| PRV-04 | Application tables must retain Row Level Security. |
| PRV-05 | Ordinary clients must not receive administrative relation privileges or grant options. |
| PRV-06 | Internal application tables must not be directly accessible to ordinary clients. |
| PRV-07 | Application-facing function execution must be explicitly authorized. |
| PRV-08 | Internal trigger functions must not expose unnecessary direct execution privileges. |
| PRV-09 | Legitimate trusted backend operations must remain functional. |
| PRV-10 | Future application objects must not depend on broad implicit client grants. |
| PRV-11 | Shared infrastructure and unrelated application authorization must be preserved. |
| PRV-12 | Database privileges must not replace backend authorization requirements. |
| PRV-13 | Validation must evaluate effective privileges and their grant origins. |
| PRV-14 | Historical migrations must remain unchanged. |
| PRV-15 | Remote privilege changes require explicit authorization and compatibility review. |

## 5. Application dependency classification

Application operations were classified according to their actual or established contractual callers.

The reviewed application dependencies include:

- Student academic record retrieval.
- Chat session management.
- Chat message persistence.
- Practice and mock examination persistence.
- Material registration and retrieval.
- Gradebook operations.
- Membership and enrollment RPCs.
- Trusted backend embedding and analytics operations.

Existing backend operations using service_role were preserved.

The retained client privileges represent the current application compatibility contract. They do not establish that every retained operation must remain client-accessible in the final architecture.

In particular, gradebook writes and assessment persistence require additional review during subsequent backend and integrity remediation.

## 6. Relation privilege inventory

Before G3-F4, eleven application tables retained broad anonymous and authenticated privileges.

Material-specific privileges had already been restricted during G3-F2.

The local inventory established:

| Category | Count |
|---|---:|
| Application tables | 19 |
| Tables with Row Level Security | 19 |
| Application materialized views | 1 |
| Application sequences | 0 |
| Application table column-level ACL entries | 0 |
| Application RLS policies | 35 |

The remediation does not modify the existing RLS policy definitions.

## 7. Authenticated relation privilege matrix

S = SELECT, I = INSERT, U = UPDATE, D = DELETE.

| Relation | S | I | U | D |
|---|---|---|---|---|
| aula_memberships | No | No | No | No |
| chat_messages | Yes | Yes | No | No |
| chat_sessions | Yes | Yes | Yes | Yes |
| grade_periods | Yes | Yes | Yes | Yes |
| learning_group_members | No | No | No | No |
| learning_groups | No | No | No | No |
| material_embeddings | No | No | No | No |
| material_group_access | No | No | No | No |
| materials | Yes | Yes | Yes | Yes |
| mocktest_answers | Yes | Yes | No | No |
| mocktest_leaderboard | Yes | No | No | No |
| mocktest_questions | Yes | Yes | No | No |
| practice_answers | Yes | Yes | No | No |
| practice_exercises | Yes | Yes | No | No |
| practice_leaderboard | Yes | No | No | No |
| profiles | Yes | No | No | No |
| student_activity | Yes | Yes | No | No |
| student_grades | Yes | Yes | Yes | Yes |
| students | Yes | No | No | No |

Anonymous access is denied for all nineteen application tables.

Neither anonymous nor authenticated clients receive TRUNCATE, REFERENCES, TRIGGER or MAINTAIN privileges on these tables.

No client grant options are retained.

The materialized view mv_daily_events remains inaccessible to ordinary clients.

## 8. Relation privilege remediation results

| Role | Before | After | Removed |
|---|---:|---:|---:|
| anon | 88 | 0 | 88 |
| authenticated | 94 | 32 | 62 |
| Total | 182 | 32 | 150 |

The effective client privilege count was reduced by approximately 82.4 percent.

The remaining authenticated privileges consist of:

| Operation | Count |
|---|---:|
| SELECT | 14 |
| INSERT | 10 |
| UPDATE | 4 |
| DELETE | 4 |
| Total | 32 |

These counts represent effective table-operation privileges, not the number of accessible records.

Row Level Security continues to govern record-level authorization.

## 9. Function execution contract

The local public-schema inventory contains twenty-two non-extension functions.

Thirteen application-facing functions retain authenticated and service_role execution privileges.

Eight internal trigger functions are restricted from direct anonymous, authenticated and service_role execution.

One shared authentication handler remains outside the application-specific execution remediation scope.

### 9.1 Application-facing functions

The following functions retain explicitly authorized authenticated and service_role execution:

- aula_can_access_student(uuid)
- aula_can_manage_material(uuid)
- aula_can_publish_material(text)
- aula_can_read_material(uuid)
- aula_can_read_material_object(text, text)
- aula_can_upload_material_object(text)
- aula_current_role()
- aula_get_my_membership()
- aula_is_member()
- aula_is_student()
- aula_is_teacher()
- aula_is_valid_material_storage_path(uuid, uuid, text)
- aula_join_as_student(text, integer, text)

Anonymous and PUBLIC execution are denied for these functions.

### 9.2 Internal trigger functions

The following functions do not retain direct client or service_role execution privileges:

- aula_cleanup_material_group_access()
- aula_guard_learning_group_owner()
- aula_guard_material_group_owner()
- aula_guard_material_storage_deletion()
- aula_guard_material_storage_reference()
- aula_protect_material_attributes()
- aula_validate_material_group_access()
- update_chat_session_timestamp()

Function ownership remains assigned to postgres.

Existing trigger definitions and automatic execution behavior are preserved.

### 9.3 Shared authentication handler

The existing handle_new_user() function and its associated shared authentication trigger remain unchanged.

Its execution privileges require coordinated shared infrastructure review.

Preservation of its existing privileges does not constitute approval of those privileges as the final security configuration.

## 10. Trigger execution behavior

Direct function execution privileges and automatic trigger execution are distinct.

G3-F4 revoked unnecessary direct execution privileges from update_chat_session_timestamp().

The existing update_chat_sessions_updated_at trigger remained enabled.

Functional validation established that:

- Authenticated students cannot directly execute the trigger function.
- Authorized session updates remain functional.
- The trigger automatically updates the session timestamp.
- Existing material attribute and Storage reference guards remain operational.

Equivalent timestamp behavior was confirmed through actual REST requests.

## 11. Default privilege remediation

Default privileges affect objects created in the future. They do not automatically change existing object privileges.

The shared infrastructure remediation restricts explicit default grants for objects created by postgres in the public schema.

The affected object categories are:

- Tables.
- Sequences.
- Functions.

Explicit anonymous and authenticated default grants were removed.

A total of twenty-four individual default privilege assignments were removed.

Existing relation privileges, existing function privileges and unrelated default privilege entries were preserved.

## 12. Residual default privilege limitations

The schema-specific remediation does not eliminate PostgreSQL's built-in global PUBLIC execution privilege for newly created functions.

Consequently, a newly created function may remain executable by ordinary clients through PUBLIC until its privileges are explicitly restricted.

This residual behavior was reproduced during future-object validation.

The validation also confirmed that an explicit function privilege revocation removes the unintended client access while preserving the required trusted backend privilege.

Default privileges associated with supabase_admin and other object creators remain unchanged.

Default privileges in storage, auth, extensions and unrelated schemas remain outside this remediation.

DB-OBS05 therefore remains partially mitigated.

## 13. Future object authorization requirements

New application objects must establish their authorization contract within the same migration transaction that creates them.

New application tables must:

- Enable Row Level Security.
- Explicitly remove unintended client and PUBLIC privileges.
- Grant only the required operations.
- Define the necessary authorization policies.
- Preserve only the intended trusted backend access.

New application functions must:

- Establish explicit ownership.
- Declare the intended SECURITY INVOKER or SECURITY DEFINER behavior.
- Configure a controlled search path.
- Remove unintended PUBLIC and client execution privileges.
- Explicitly grant execution to the intended callers.

Internal trigger functions must not receive unnecessary direct execution grants.

Detailed migration conventions are maintained in [Migration strategy](MIGRATION_STRATEGY.md).

## 14. Implementation files

### 14.1 Application migrations

- [20261203000100_aula_relation_least_privilege.sql](../../supabase/migrations/20261203000100_aula_relation_least_privilege.sql)
- [20261203000200_aula_function_least_privilege.sql](../../supabase/migrations/20261203000200_aula_function_least_privilege.sql)

The application migrations restrict existing application relation and function privileges.

### 14.2 Shared infrastructure script

- [04_public_default_privileges.sql](../../supabase/shared-infrastructure/04_public_default_privileges.sql)

The shared infrastructure script is maintained separately because public-schema default privileges may affect both applications.

Its successful isolated validation does not authorize remote execution.

## 15. Structural and privilege validation

| Validation | Result |
|---|---|
| Relation privilege contract | 12/12 PASS |
| Function privilege contract | 12/12 PASS |
| Future object privilege behavior | 13/13 PASS |
| Combined structural validation | 37/37 PASS |

The validation established:

- Exact authenticated table privilege requirements.
- Complete anonymous application table restrictions.
- Preservation of Row Level Security.
- Absence of unintended client grant options.
- Restricted internal function execution.
- Preservation of application-facing function execution.
- Preservation of shared authentication behavior.
- Expected future table and sequence privileges.
- Explicitly documented residual global function execution behavior.

## 16. Functional SQL regression

| Validation | Result |
|---|---|
| Effective privilege denial | 18/18 PASS |
| Authorized application operations | 22/22 PASS |
| RPC, helpers and triggers | 19/19 PASS |
| Combined SQL regression | 59/59 PASS |

Actual SQL operations confirmed denial of unauthorized TRUNCATE, message modification, leaderboard modification, internal relation access and schema creation.

Authorized student and teacher operations remained functional.

The regression used synthetic identities and transactional fixtures.

All temporary application records were removed through rollback.

## 17. Integrated API and backend regression

| Validation | Result |
|---|---|
| Authentication and identity | 3/3 PASS |
| REST and RPC authorization | 10/10 PASS |
| Chat operations | 6/6 PASS |
| Material and Storage authorization | 9/9 PASS |
| Backend and shared infrastructure | 6/6 PASS |
| Cleanup and restoration | 3/3 PASS |
| Combined API regression | 37/37 PASS |

Actual JWT-authenticated requests confirmed preservation of the student authorization boundary and exclusion of authenticated non-members.

Authorized private material registration, upload, retrieval and signed URL issuance remained functional.

External identity, anonymous and non-member teacher material retrieval attempts were denied.

Trusted backend material status updates, embedding retrieval and analytics view access remained functional.

The existing course-materials upload and public retrieval behavior was preserved.

Synthetic records and Storage objects were removed after validation.

## 18. Combined validation result

| Validation category | Result |
|---|---|
| Structural and privilege validation | 37/37 PASS |
| Functional SQL regression | 59/59 PASS |
| Integrated API regression | 37/37 PASS |
| Total independent validation | 133/133 PASS |

Migration-internal assertions and corrective diagnostic executions are excluded from these totals.

The initial function remediation runner stopped while processing a PostgreSQL NOTICE through Windows PowerShell.

Subsequent effective privilege inspection and independent function validation confirmed the expected applied state.

The original complete migration output was not recovered.

The initial functional SQL regression also encountered a temporary schema alias resolution error.

The validation script was corrected to resolve the actual temporary schema name. The complete 59-scenario regression subsequently passed without application migration changes.

## 19. Security finding disposition

| Finding | Local disposition |
|---|---|
| DB-OBS04 | Mitigated within the Aula Nativa application relation scope |
| DB-OBS05 | Partially mitigated |
| DB-OBS11 | Direct leaderboard writes blocked at both ACL and RLS layers |
| DB-OBS12 | Authoritative message authorship remains outstanding |

DB-OBS11 remains subject to trusted score calculation and assessment integrity requirements.

Previously established material and Storage authorization protections remain operational within the tested scope.

No finding is considered remediated in production solely because of these isolated results.

## 20. Remaining limitations

G3-F4 does not establish:

- Complete Kuneo schema compatibility.
- Complete backend endpoint authorization.
- Authoritative assessment and leaderboard calculation.
- Authoritative assistant message persistence.
- Complete application integration.
- Production migration-history consistency.
- Complete future-object privilege isolation for every database creator.
- Remote deployment readiness.

The service_role regression establishes database access preservation, not authorization correctness of the Express application.

The local environment does not contain the Kuneo schema.

Shared bucket preservation and external identity isolation must not be interpreted as complete Kuneo regression coverage.

The recorded validation totals describe successive completed suites rather than one full historical regression execution.

## 21. Recovery and deployment considerations

Existing remote privileges must be inventoried again before applying G3-F4 remotely.

The application privilege matrix must be reconciled with the current deployed application requirements.

Shared default privilege changes require explicit review of Kuneo object creation and migration dependencies.

Historical migrations must not be rewritten to introduce the new privilege model.

Any corrective privilege restoration must use reviewed, explicit grants rather than indiscriminate restoration of broad client privileges.

Remote execution requires a separate authorized deployment procedure.

## 22. Related documentation

- [Database authorization](DATABASE_AUTHORIZATION.md)
- [Material authorization](MATERIAL_AUTHORIZATION.md)
- [Storage authorization](STORAGE_AUTHORIZATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Migration strategy](MIGRATION_STRATEGY.md)
- [Shared infrastructure](../../supabase/shared-infrastructure/README.md)