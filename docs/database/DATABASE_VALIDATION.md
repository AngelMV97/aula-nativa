# Database Validation

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-E3 / G3-E4-B04 |
| Validation period | November 2026 |
| Validation environment | Isolated local Supabase |
| Validation type | Structural and functional baseline fidelity |
| Functional result | 81/81 PASS |
| Security remediation status | Pending |

## 2. Purpose

This document records the validation of the reconstructed Aula Nativa database baseline.

The validation objectives were to establish that:

- The application baseline can be reconstructed in an isolated environment.
- The reconstructed database catalog corresponds to the original inventory.
- Application functions, constraints and triggers reproduce the expected behavior.
- Existing authorization behavior can be evaluated independently of production data.
- Shared infrastructure can be reconstructed without modifying the remote project.
- Synthetic validation data can be removed after testing.

## 3. Validation result terminology

| Result | Meaning |
|---|---|
| Baseline PASS | Observed behavior corresponds to the reconstructed baseline |
| Baseline FAIL | Observed behavior differs from the expected baseline |
| Security PASS | Observed behavior satisfies the tested security expectation |
| Security FAIL | Observed behavior does not satisfy the tested security expectation |
| REVIEW | Additional investigation is required |

A baseline PASS may coexist with a security FAIL.

This distinction is essential because the baseline intentionally preserves the existing database configuration, including known authorization deficiencies.

## 4. Validation environment

| Component | Configuration |
|---|---|
| Container platform | Docker Desktop |
| Supabase CLI | 3.4.0 |
| PostgreSQL | 17.12 |
| pgvector | 0.8.2 |
| Supabase Vault | 0.3.2 |
| Application schema | `public` |
| Kuneo schema | Intentionally absent |
| Authentication data | Synthetic identities |
| Storage data | Synthetic temporary files |
| External AI API usage | None during database validation |

The validation workspace was maintained separately from the application repository.

No remote database migration, reset, schema modification or production-data import was performed.

## 5. Validation stages

| Stage | Responsibility | Result |
|---|---|---|
| G3-E3-A | Isolated environment preparation | PASS |
| G3-E3-B | Supabase and extension preparation | PASS |
| G3-E3-C | Application baseline reconstruction | PASS |
| G3-E3-D | Shared infrastructure reconstruction | PASS |
| G3-E3-E | Structural catalog comparison | PASS |
| G3-E3-F | Functional validation | 81/81 PASS |

## 6. Application reconstruction

The six application baseline migrations were successfully executed in their defined order.

The original pgvector 0.8.0 prerequisite was adapted only in the local copy of the first migration to match the available pgvector 0.8.2 installation.

The remaining five local application migration copies matched their original files.

The repository baseline was not modified to accommodate the local extension version.

## 7. Shared infrastructure reconstruction

The isolated environment reproduced:

- The shared authentication handler.
- The shared authentication trigger.
- The two inventoried storage buckets.
- The four inventoried storage policies.

The buckets were created without importing existing remote storage objects.

The initial reconstructed environment contained no real user or application data.

## 8. Structural catalog comparison

### 8.1 Structural objects

| Category | Validated count |
|---|---:|
| Application tables | 19 |
| Columns, including materialized view columns | 140 |
| Constraints | 62 |
| Indexes | 51 |
| Foreign keys referencing `auth.users` | 12 |
| Application functions | 3 |
| Shared authentication functions | 1 |
| Application triggers | 1 |
| Shared authentication triggers | 1 |
| Materialized views | 1 |
| Application RLS policies | 39 |
| Application relations included in ACL comparison | 20 |
| Functions included in ACL comparison | 4 |
| Schemas included in privilege comparison | 4 |
| Default privilege entries | 6 |
| Storage buckets | 2 |
| Storage policies | 4 |
| Storage relations included in ACL comparison | 2 |

### 8.2 Comparison results

The comparison found no missing or unexpected application objects within the validated scope.

Observed representation differences included:

- Boolean and null serialization.
- Redundant parentheses in CHECK constraint definitions.
- Function configuration array serialization.
- Schema qualification in trigger definitions.

These differences were evaluated as equivalent representations rather than structural discrepancies.

Storage owner privilege representation differences were also recorded separately from effective application-role privileges.

## 9. Validation environment observations

| ID | Observation | Disposition |
|---|---|---|
| DB-VAL-01 | PostgreSQL 17.11 versus 17.12 | Accepted environment difference |
| DB-VAL-02 | pgvector 0.8.0 versus 0.8.2 | Local prerequisite adaptation |
| DB-VAL-03 | Supabase Vault 0.3.1 versus 0.3.2 | Accepted environment difference |
| DB-VAL-04 | Storage owner ACL representation differences | Documented |
| DB-VAL-05 | Storage schema privilege representation differences | Documented |
| DB-VAL-06 | Kuneo schema excluded | Intentional scope limitation |
| DB-VAL-07 | Real application data excluded | Intentional isolation requirement |

These observations do not authorize equivalent changes in the remote shared project.

## 10. Functional validation summary

| Stage | Validation area | Passed | Total |
|---|---|---:|---:|
| F01 | Neutral authentication identity creation | 6 | 6 |
| F02 | Independent Aula Nativa enrollment | 8 | 8 |
| F03 | RPC authorization and idempotency | 12 | 12 |
| F04 | Referential integrity and constraints | 7 | 7 |
| F05 | Triggers and timestamps | 4 | 4 |
| F06 | RLS and database privileges | 24 | 24 |
| F07 | Storage behavior | 11 | 11 |
| F08 | Vector storage and retrieval foundations | 9 | 9 |
| **Total** | | **81** | **81** |

Functional baseline fidelity result: 100%.

## 11. F01 — Neutral identity creation

Result: 6/6 PASS.

The validation established that synthetic authentication identities could be created without automatically generating Aula Nativa profiles, student records or memberships.

This confirmed the neutral behavior of the reconstructed shared authentication handler.

## 12. F02 — Independent enrollment

Result: 8/8 PASS.

The validation established that explicit Aula Nativa student enrollment:

- Created the required application profile.
- Created the student record.
- Established application membership.
- Normalized the supplied student information.
- Did not create Aula Nativa membership for the independent non-member identity.

Authentication and application membership remained distinct.

## 13. F03 — RPC authorization and idempotency

Result: 12/12 PASS.

The validation covered:

- Repeated student enrollment.
- Preservation of existing enrollment information.
- Invalid student names.
- Invalid grade values.
- Invalid section values.
- Anonymous membership access restrictions.
- Anonymous enrollment restrictions.
- Teacher membership restrictions.
- Legacy teacher profile restrictions.
- Preservation of application state.

A third synthetic authentication identity was introduced to represent a teacher.

## 14. F04 — Referential integrity and constraints

Result: 7/7 PASS.

The validation confirmed the expected behavior of:

- Membership primary key uniqueness.
- Membership role constraints.
- Membership foreign keys.
- Chat session phase constraints.
- Chat message foreign keys.
- Chat message sender constraints.
- Cascading deletion of chat messages.

Expected PostgreSQL constraint errors were observed.

The test fixtures were removed through transaction rollback.

## 15. F05 — Triggers and timestamps

Result: 4/4 PASS.

The validation confirmed:

- Initial timestamp creation.
- Automatic session update timestamp modification.
- Preservation of the original creation timestamp.
- Restoration of the initial application state.

The session update trigger reproduced the expected baseline behavior.

## 16. F06 — RLS and database privileges

Result: 24/24 baseline fidelity PASS.

The validation used both application-facing REST requests and isolated PostgreSQL role simulation.

The first group of tests confirmed the expected access restrictions on profiles, students, membership records, learning groups, embeddings and other restricted relations.

The second group evaluated additional authorization behavior.

| Test | Baseline | Security |
|---|---|---|
| F06-T01–T15 | PASS | PASS |
| F06-T16 | PASS | FAIL |
| F06-T17 | PASS | FAIL |
| F06-T18 | PASS | PASS |
| F06-T19 | PASS | FAIL |
| F06-T20 | PASS | FAIL |
| F06-T21 | PASS | FAIL |
| F06-T22 | PASS | FAIL |
| F06-T23 | PASS | FAIL |
| F06-T24 | PASS | Not applicable |

Seven security expectation failures were observed.

The associated authorization findings are maintained in `DATABASE_SECURITY_FINDINGS.md`.

The privilege inspection in F06-T23 established the presence of excessive privileges. It did not demonstrate their execution through the REST API.

No destructive privilege operation was performed.

## 17. F07 — Storage validation

Result: 11/11 baseline fidelity PASS.

The validation used the actual local Storage API and synthetic text files.

The following areas were evaluated:

| Test | Validation area | Baseline |
|---|---|---|
| F07-T01 | Bucket configuration | PASS |
| F07-T02 | Authenticated private-bucket upload | PASS |
| F07-T03 | Authenticated public-bucket upload | PASS |
| F07-T04 | Public-bucket listing | PASS |
| F07-T05 | Private-bucket listing | PASS |
| F07-T06 | Public object retrieval | PASS |
| F07-T07 | Private object access restrictions | PASS |
| F07-T08 | Application membership restrictions | PASS |
| F07-T09 | Signed URL authorization | PASS |
| F07-T10 | Anonymous upload restrictions | PASS |
| F07-T11 | Synthetic object cleanup | PASS |

F07-T10 included two subtests covering both buckets and was counted as one composite test.

The observed storage authorization behavior did not consistently satisfy the intended security expectations.

Anonymous uploads were rejected in both buckets.

Detailed security implications are maintained in the security findings document.

### 17.1 Storage cleanup observation

After removing the synthetic files through Supabase Studio, two zero-byte `.emptyFolderPlaceholder` objects remained.

The original synthetic file records had been removed.

The residual objects were identified as empty-folder markers created by Studio.

Removing the complete synthetic folders restored both buckets to their initial empty state.

Final storage object counts:

| Bucket | Objects |
|---|---:|
| `course-materials` | 0 |
| `materials` | 0 |

No direct deletion of storage metadata was performed.

## 18. F08 — Vector storage and retrieval foundations

Result: 9/9 PASS.

Three synthetic vectors with 1536 dimensions were used.

The vectors were constructed to produce known cosine distances.

| Test | Observed result | Status |
|---|---|---|
| F08-T01 | pgvector 0.8.2 available | PASS |
| F08-T02 | Three valid embeddings stored | PASS |
| F08-T03 | Incorrect vector dimensions rejected with SQLSTATE 22000 | PASS |
| F08-T04 | Invalid material reference rejected with SQLSTATE 23503 | PASS |
| F08-T05 | Cosine distances: 0, 1 and 2 | PASS |
| F08-T06 | Retrieval order: A, B, C | PASS |
| F08-T07 | Valid IVFFlat cosine index with 100 lists | PASS |
| F08-T08 | Zero embeddings after cascading deletion | PASS |
| F08-T09 | Initial state restored | PASS |

The exact similarity-ranking test temporarily disabled index-based retrieval within the validation transaction.

The IVFFlat index was validated structurally rather than benchmarked using the small synthetic dataset.

No external embedding-generation service was required.

## 19. Final isolated environment state

After completion of the functional validation suite:

| Relation or category | Remaining records |
|---|---:|
| Authentication users | 3 |
| Aula Nativa profiles | 2 |
| Students | 1 |
| Aula Nativa memberships | 1 |
| Learning materials | 0 |
| Material embeddings | 0 |
| Storage objects in validated buckets | 0 |

The remaining authentication and application records are intentional synthetic validation identities.

They are retained in the isolated environment for subsequent security migration validation.

They are not included in the versioned baseline.

## 20. Validation procedure observations

Several operational issues were identified and resolved during validation.

### 20.1 Fixture definition

An initial chat-session validation fixture omitted a required title field.

The fixture was corrected to match the reconstructed table definition.

The corrected integrity and timestamp tests passed.

### 20.2 SQL transport

An initial PowerShell execution method did not preserve JSON quoting when passing complex SQL directly as a process argument.

The validation procedure was changed to:

1. Write the SQL to a UTF-8 file.
2. Copy the file into the local database container.
3. Execute the file using `psql -f`.
4. Stop execution on SQL errors.

The revised method successfully preserved JSON content.

### 20.3 PowerShell session dependencies

An auxiliary execution function initially depended on a session variable that was unavailable.

The function was corrected to use explicit local defaults and terminate on errors.

### 20.4 Storage folder markers

Supabase Studio retained empty-folder markers after synthetic file removal.

The cleanup procedure was corrected to remove the complete synthetic folders.

These operational issues were resolved without modifying the original baseline.

## 21. Validation limitations

The completed validation does not establish:

- Security readiness.
- Production readiness.
- Regulatory compliance.
- Full Kuneo compatibility.
- Complete Supabase CLI migration lifecycle compatibility.
- Remote migration-history consistency.
- Production-scale vector retrieval performance.
- Semantic embedding quality.
- End-to-end RAG correctness.
- Complete frontend and backend integration.

The validation results apply to the reconstructed baseline and the documented isolated environment.

## 22. Conclusion

The reconstructed Aula Nativa baseline was successfully applied and validated in isolation.

All 81 functional fidelity tests passed.

The structural comparison established correspondence with the inventoried application database within the documented scope and accepted environment differences.

The validation also reproduced existing authorization deficiencies that require subsequent remediation.

The baseline is suitable as a versioned historical reference for incremental database development and security improvements.

It must not be interpreted as authorization to deploy the existing configuration to production.

The baseline fidelity result remains a historical reconstruction result.

Subsequent application security remediation is validated independently and must not be interpreted as part of the original 81-test baseline fidelity suite.

## 23. Incremental security validation

### 23.1 G3-F1 — Identity and role authorization

Seven incremental authorization migrations were applied to the isolated local database.

The historical baseline migrations and shared infrastructure reconstruction files remained unchanged.

| Validation stage | Result |
|---|---|
| Authorization helpers | 10/10 PASS |
| Profiles and students | 15/15 PASS |
| Chat sessions and messages | 19/19 PASS |
| Practice and mock examinations | 16/16 PASS |
| Grades and activity | 22/22 PASS |
| Leaderboards | 15/15 PASS |
| Enrollment consistency | 18/18 PASS |
| Structural regression | 8/8 PASS |
| Integrated authorization | 10/10 PASS |
| Scope preservation | 7/7 PASS |
| Combined result | 140/140 PASS |

### 23.2 Evidence classification

| Validation category | Result |
|---|---|
| Historical baseline fidelity | 81/81 PASS |
| G3-F1 individual functional validation | 115/115 PASS |
| G3-F1 integrated functional validation | 10/10 PASS |
| G3-F1 structural regression | 8/8 PASS |
| G3-F1 scope preservation | 7/7 PASS |

These categories represent different validation objectives.

Auxiliary assertions are excluded from the scenario totals.

### 23.3 Environment restoration

Functional validation used synthetic fixtures within database transactions.

The integrated regression confirmed restoration of the original identity relationships and application record counts after rollback.

The final scope preservation checks confirmed the expected shared Auth handler, Storage policies, material policies and local vector extension configuration.

### 23.4 Limitations

The G3-F1 validation does not establish complete production security, backend authorization, Kuneo functionality or remote migration correctness.

The migration sequence was applied manually to the isolated database. Supabase CLI migration lifecycle validation and remote migration history reconciliation remain pending.

Detailed authorization requirements, implementation decisions and outstanding limitations are maintained in [Database authorization](DATABASE_AUTHORIZATION.md).

### 23.5 G3-F2 — Material access authorization

Four incremental material authorization migrations were
applied successfully to the isolated validation database.

| Validation stage | Result |
|---|---|
| Material authorization helpers | 16/16 PASS |
| Material policy structure | 10/10 PASS |
| Effective material reads | 8/8 PASS |
| Material write authorization | 8/8 PASS |
| Protected attributes and constraints | 7/7 PASS |
| Material-group integrity | 7/7 PASS |
| Membership lifecycle | 5/5 PASS |
| Preservation and restoration | 5/5 PASS |
| Combined result | 66/66 PASS |

The integrated material access regression completed
40/40 scenarios successfully.

### 23.6 G3-F2 corrective validation

The initial integrated regression stopped at E02-T01.

An authorized INSERT RETURNING operation failed with
SQLSTATE 42501.

A targeted diagnostic distinguished successful insertion
without RETURNING from failed insertion with RETURNING.

The material SELECT policy was corrected to evaluate
owner authorization directly against the candidate row.

The original integrated regression was rerun without
changing its acceptance criteria.

All 40 integrated regression scenarios passed.

Diagnostic executions and auxiliary assertions are excluded
from the combined scenario totals.

### 23.7 Cumulative incremental validation

| Validation category | Result |
|---|---|
| G3-F1 incremental validation | 140/140 PASS |
| G3-F2 incremental validation | 66/66 PASS |
| G3-F3 incremental validation | 169/169 PASS |
| G3-F4 incremental validation | 133/133 PASS |
| Combined incremental validation | 508/508 PASS |

Historical baseline fidelity remains a separate validation
category with 81/81 successful scenarios.

The cumulative result represents completed validation
scenarios across the respective development stages.
It does not represent a single full regression execution.

### 23.8 G3-F2 restoration and limitations

The integrated regression confirmed restoration of the
expected synthetic identity and material record counts.

The original Aula student membership, external identity
boundary and historical teacher profile were preserved.

The validation scripts remain outside the application
repository.

G3-F2 does not establish concurrent transaction integrity,
complete backend authorization, Storage confidentiality,
functional Kuneo regression or remote migration correctness.

See [Material authorization](MATERIAL_AUTHORIZATION.md)
for the complete material authorization contract,
implementation decisions and remaining limitations.

### 23.9 G3-F3 — Storage authorization

Three application migrations and one shared infrastructure
authorization script were applied successfully to the
isolated validation database.

| Validation block | Result |
|---|---|
| Storage reference integrity | 18/18 PASS |
| Storage authorization helpers | 26/26 PASS |
| Storage policy structure | 12/12 PASS |
| Storage API regression | 55/55 PASS |
| Material authorization regression | 40/40 PASS |
| Integrated Storage regression | 18/18 PASS |
| Combined result | 169/169 PASS |

### 23.10 G3-F3 corrective validation

Initial Storage API regression attempts stopped during
synthetic identity verification.

The external identity identifier was corrected and the
authentication diagnostic was improved.

The successful regression used verified synthetic identities
and compatible local Supabase API keys.

No database authorization migration required modification.

Nineteen insertion rows from the original G3-F2 regression
were adapted to the structured Storage path requirements.

All 40 original MAT regression scenarios passed.

Diagnostic attempts and auxiliary checks are excluded from
the combined scenario totals.

### 23.11 G3-F3 integrated validation

Actual local Storage API requests established effective
document authorization, signed URL issuance and expiration,
educational relationship enforcement, object listing
restrictions and membership revocation behavior.

The historical course-materials behavior was preserved
in the evaluated scenarios.

The integrated listing regression returned three authorized
material folders for the student, five for the material
owner and zero for external and anonymous identities.

The inconsistent ownership fixture was inaccessible to
both the material owner and the student.

### 23.12 G3-F3 restoration and limitations

Synthetic physical objects were removed through the
Storage API.

Final fixture restoration checks passed.

The original synthetic identities and application
membership state were preserved.

G3-F3 does not establish complete concurrent operation
integrity, privileged backend authorization, production
file validation, full Kuneo functionality or remote
migration correctness.

The validation scripts remain outside the repository.

See [Storage authorization](STORAGE_AUTHORIZATION.md)
for the detailed implementation and outstanding requirements.

## 24. G3-F4 — Least privilege remediation

Two application migrations and one shared infrastructure default privilege script were successfully applied to the isolated validation database.

### 24.1 Validation results

| Validation stage | Result |
|---|---|
| Relation privilege validation | 12/12 PASS |
| Function privilege validation | 12/12 PASS |
| Future object privilege validation | 13/13 PASS |
| Effective privilege denial | 18/18 PASS |
| Authorized application operations | 22/22 PASS |
| RPC, helpers and triggers | 19/19 PASS |
| Integrated API and backend regression | 37/37 PASS |
| Combined result | 133/133 PASS |

Migration-internal assertions and corrective diagnostics are excluded from the independent scenario totals.

### 24.2 Effective privilege reduction

| Role | Before | After |
|---|---:|---:|
| anon | 88 | 0 |
| authenticated | 94 | 32 |
| Combined | 182 | 32 |

All nineteen application tables retained Row Level Security.

Existing trusted backend privileges and unrelated application policy definitions were preserved.

### 24.3 Functional SQL validation

The 59-scenario regression used actual SQL operations under simulated anonymous and authenticated database roles.

Unauthorized administrative operations and internal relation access were denied.

Authorized student and teacher operations remained functional.

Automatic chat timestamp updates remained operational after removal of unnecessary direct trigger function execution privileges.

Transactional fixtures were removed through rollback.

### 24.4 Integrated API validation

The 37-scenario integrated regression used actual local Auth, REST and Storage API requests.

The validation confirmed the three synthetic authentication identities, including the correct external identity UUID.

Authorized student operations, private material retrieval, signed URL issuance and trusted backend access remained functional.

External identity material download and signed URL creation were denied.

The existing course-materials upload and public retrieval behavior was preserved.

Independent cleanup verification confirmed removal of the generated application records and Storage objects.

### 24.5 Corrective validation observations

Windows PowerShell initially interpreted a PostgreSQL NOTICE as a terminating native command error during function remediation.

The execution helper was corrected to distinguish native command exit status from informational stderr output.

Subsequent privilege inspection confirmed that the function remediation had been applied.

The independent function privilege validation completed 12/12 scenarios. The original complete migration output was not recovered.

The initial functional SQL regression encountered a temporary schema alias resolution error when granting schema usage.

The validation script was corrected to resolve the actual temporary schema name.

The complete 59-scenario regression subsequently passed without changing the application migrations.

### 24.6 Evidence limitations

The G3-F4 results apply to the isolated validation environment.

The local environment does not include the Kuneo schema.

Service-role API access preservation does not establish authorization correctness of privileged application endpoints.

Residual global PUBLIC execution for newly created functions remains documented.

The shared default privilege remediation requires separate compatibility review before remote deployment.

The earlier G3-F3 result remains a recorded historical suite total. A discrepancy in an external identity UUID used in earlier validation material was subsequently identified.

The G3-F4 integrated API regression verified the correct synthetic identity through actual authentication and confirmed denial of private material retrieval and signed URL issuance.

This additional evidence does not constitute a literal rerun of every historical G3-F3 scenario.

See [Database privilege authorization](DATABASE_PRIVILEGES.md) for the complete implementation and authorization contract.

## 25. Related documentation

- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Migration strategy](MIGRATION_STRATEGY.md)
- [Database authorization](DATABASE_AUTHORIZATION.md)
- [Material authorization](MATERIAL_AUTHORIZATION.md)
- [Storage authorization](STORAGE_AUTHORIZATION.md)
- [Database privilege authorization](DATABASE_PRIVILEGES.md)