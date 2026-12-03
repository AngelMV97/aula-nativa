# Database Security Findings

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-E1 / G3-E3 / G3-E4-C / G3-F1 / G3-F2 / G3-F3 |
| Reference date | 2026-12-02 |
| Assessment scope | Database and shared infrastructure |
| Remediation status | OPEN — PARTIAL LOCAL REMEDIATION |
| Production security readiness | NOT READY |

## 2. Purpose

This document consolidates the database security observations identified during the Aula Nativa inventory, baseline reconstruction and isolated functional validation.

Its objectives are to:

- Preserve identified security deficiencies.
- Distinguish structural observations from functionally confirmed behavior.
- Establish remediation priorities.
- Support incremental security migrations.
- Prevent unintended effects on Kuneo and shared Supabase infrastructure.

This document is an internal engineering assessment. It is not a penetration testing certification, regulatory compliance assessment or guarantee of production security.

## 3. Assessment methodology

The assessment included:

- Database catalog inspection.
- Constraint and relationship analysis.
- Row Level Security policy inspection.
- Relation, function, schema and default privilege inspection.
- Shared authentication infrastructure inspection.
- Storage configuration inspection.
- Isolated REST API validation.
- Isolated Storage API validation.
- PostgreSQL role-based authorization simulation.
- Synthetic identity and application data fixtures.

Functional validation was performed against an isolated local reconstruction.

No unauthorized remote access, destructive production operation or exploitation of real user data was performed.

## 4. Classification terminology

### 4.1 Severity

| Severity | Definition |
|---|---|
| CRITICAL | A deficiency that may directly expose sensitive data or fundamentally compromise an important security boundary |
| HIGH | A significant authorization, integrity or privilege deficiency requiring remediation before production release |
| MEDIUM | A deficiency with more limited impact or additional exploitation prerequisites |
| LOW | A limited security or operational weakness |
| REVIEW | An observation requiring further investigation before severity can be established |

Severity assignments represent the current internal engineering assessment.

### 4.2 Evidence status

| Status | Meaning |
|---|---|
| STATIC | Identified through database configuration or source inspection |
| CONFIRMED | Relevant behavior reproduced in isolated functional validation |
| PROVISIONAL | Observed behavior requiring additional ownership or authorization requirements |
| REVIEW | Additional investigation required |

### 4.3 Remediation status

| Status | Meaning |
|---|---|
| OPEN | Remediation remains pending. |
| PARTIALLY MITIGATED (LOCAL) | Relevant controls have been implemented and validated locally, but additional remediation is required. |
| MITIGATED (LOCAL) | The defined finding scope has been remediated and validated in the isolated environment. |
| CLOSED | Remediation has been completed, deployed where applicable and independently verified. |

Local remediation does not establish remote remediation.

Findings remain open at the production level until the corresponding deployment and verification requirements have been satisfied.

## 5. Findings register

| ID | Finding | Severity | Evidence | Status |
|---|---|---|---|---|
| DB-OBS01 | Materialized view refresh lifecycle not established | REVIEW | STATIC | OPEN |
| DB-OBS02 | Shared authentication trigger dependency | REVIEW | STATIC / CONFIRMED | OPEN |
| DB-OBS03 | Kuneo SECURITY DEFINER function configuration | REVIEW | STATIC | OPEN |
| DB-OBS04 | Excessive application relation privileges | HIGH | CONFIRMED | OPEN |
| DB-OBS05 | Excessive default privileges | HIGH | STATIC | OPEN |
| DB-OBS06 | Overly permissive Storage read policy | CRITICAL | CONFIRMED | LOCALLY MITIGATED FOR MATERIALS |
| DB-OBS07 | Storage upload authorization insufficiently restricted | HIGH | CONFIRMED / PROVISIONAL | LOCALLY MITIGATED FOR MATERIALS |
| DB-OBS08 | Material visibility not consistently enforced | HIGH | CONFIRMED | PARTIALLY MITIGATED |
| DB-OBS09 | Application membership not consistently enforced | HIGH | CONFIRMED | PARTIALLY MITIGATED (LOCAL) |
| DB-OBS10 | Insufficient teacher authorization boundaries | HIGH | CONFIRMED / STATIC | PARTIALLY MITIGATED (LOCAL) |
| DB-OBS11 | Client-controlled leaderboard integrity | HIGH | CONFIRMED | PARTIALLY MITIGATED (LOCAL) |
| DB-OBS12 | Client-controlled assistant message authorship | HIGH | CONFIRMED | OPEN |
| DB-OBS13 | Broad Kuneo function execution privileges | HIGH | STATIC | OPEN |

## 6. Detailed findings

### DB-OBS01 — Materialized view refresh lifecycle

**Affected component:** `public.mv_daily_events`

**Severity:** REVIEW

The materialized view aggregates student activity by teacher and day.

Direct anonymous and authenticated access is restricted in the reconstructed baseline.

However, the operational refresh mechanism and refresh schedule were not established.

Potential implications include:

- Stale academic activity information.
- Inconsistent analytics.
- Undocumented privileged maintenance operations.

Required actions:

- Identify the intended refresh mechanism.
- Establish the responsible execution role.
- Verify that analytics access respects teacher authorization boundaries.
- Document refresh frequency and operational requirements.

This observation does not establish an existing unauthorized data disclosure.

### DB-OBS02 — Shared authentication trigger dependency

**Affected components:**

- `public.handle_new_user()`
- `auth.users`
- `on_auth_user_created`

**Severity:** REVIEW

The authentication trigger belongs to infrastructure shared by Aula Nativa and Kuneo.

The current reconstructed handler is neutral and does not automatically create application-specific records.

Functional tests confirmed neutral authentication identity creation.

The remaining concern is architectural: future modifications to the shared handler may unintentionally introduce cross-application side effects.

Required actions:

- Preserve neutral shared authentication behavior.
- Maintain explicit application enrollment.
- Require cross-application review for shared authentication changes.
- Establish application-specific account deletion procedures.

The current neutral handler is not classified as a confirmed authorization vulnerability.

### DB-OBS03 — Kuneo SECURITY DEFINER configuration

**Affected scope:** Kuneo database functions and associated public-schema RPC wrappers.

**Severity:** REVIEW

The shared project contains SECURITY DEFINER functions associated with Kuneo.

Their execution context, search path configuration and authorization checks require application-specific review.

The Aula Nativa inventory identified these functions but did not establish complete Kuneo security correctness.

Required actions:

- Review function ownership.
- Review explicit search path configuration.
- Review authorization checks.
- Review execution privileges.
- Validate behavior within the Kuneo application context.

Changes to these functions are outside the Aula Nativa-only baseline remediation scope.

### DB-OBS04 — Excessive application relation privileges

**Affected scope:** Application relation privileges.

**Severity:** HIGH

The inventory identified 12 application tables with broad privileges assigned to anonymous and authenticated roles.

These privileges included operations beyond the minimum requirements of ordinary application clients.

Row Level Security does not govern every relation-level operation. In particular, TRUNCATE is not controlled by row-level policies.

F06-T23 confirmed the presence of excessive TRUNCATE privileges for anonymous and authenticated roles.

No TRUNCATE operation was executed.

The test established a database privilege deficiency, not the availability of that operation through the application REST API.

Required actions:

- Define a minimum privilege matrix for every application relation.
- Remove unnecessary anonymous privileges.
- Restrict authenticated privileges to required operations.
- Preserve necessary backend access.
- Validate both permitted and prohibited application workflows.

### DB-OBS05 — Excessive default privileges

**Affected scope:** Default privileges associated with the `public` schema.

**Severity:** HIGH

The inventory identified broad default privilege assignments affecting future database objects.

The observed configuration included default grants associated with tables, sequences and functions.

These defaults may cause newly created objects to receive privileges that exceed their intended application requirements.

Required actions:

- Review default privileges by object creator and object type.
- Establish least-privilege defaults.
- Require explicit grants for application-facing objects.
- Review dependencies belonging to both applications before modifying shared schema defaults.
- Validate privileges on newly created test objects.

Changes to default privileges do not automatically correct privileges on existing objects.

### DB-OBS06 — Overly permissive Storage read policy

**Affected components:**

- `storage.objects`
- `materials` bucket
- `course-materials` bucket
- Existing shared Storage read policies

**Severity:** CRITICAL

The reconstructed baseline contains a globally permissive Storage SELECT policy.

Isolated Storage API validation reproduced access behavior that exceeded the intended protection of private learning materials.

Relevant evidence:

| Test | Observed behavior |
|---|---|
| F07-T04 | Anonymous listing of the public bucket succeeded |
| F07-T05 | Anonymous listing of the private bucket succeeded |
| F07-T07 | Anonymous retrieval of a private synthetic object succeeded |
| F07-T08 | Authenticated non-member retrieval of a private synthetic object succeeded |
| F07-T09 | Authenticated non-member signed URL creation succeeded |

The signed URL was created successfully but was not subsequently used.

Anonymous retrieval of a private synthetic object represents the most significant confirmed confidentiality deficiency.

Public retrieval of intentionally public objects is not inherently a vulnerability.

The intended listing behavior of the public bucket must be established independently.

Required actions:

- Remove globally permissive read authorization.
- Establish bucket-specific access policies.
- Enforce application membership and material access requirements where appropriate.
- Review signed URL authorization.
- Establish the ownership and intended accessibility of public-bucket objects.
- Validate both anonymous and authenticated access boundaries.

The confirmed behavior was reproduced locally using synthetic objects. The assessment does not establish that real remote objects were accessed by unauthorized parties.

### DB-OBS07 — Insufficient Storage upload authorization

**Affected components:** Shared Storage INSERT policies.

**Severity:** HIGH

The existing upload policies do not consistently establish the required application membership, application role or object ownership.

Relevant evidence:

| Test | Observed behavior |
|---|---|
| F07-T02 | Legacy teacher identity without Aula Nativa membership uploaded to `materials` |
| F07-T03 | The same identity uploaded to `course-materials` |
| F07-T10 | Anonymous uploads were rejected in both buckets |

F07-T02 confirmed insufficient application membership enforcement.

F07-T03 remains provisional because the ownership and intended upload requirements of `course-materials` require further classification.

Required actions:

- Define application-specific upload permissions.
- Establish an object ownership convention.
- Enforce membership and role requirements where appropriate.
- Validate allowed object paths.
- Establish file validation and upload lifecycle requirements.
- Preserve legitimate Kuneo workflows.

### DB-OBS08 — Material visibility not consistently enforced

**Affected relation:** `public.materials`

**Severity:** HIGH

The application contains material ownership and visibility information, including private, grade and group access concepts.

However, the existing authenticated SELECT policy does not consistently enforce these visibility boundaries.

Relevant evidence:

| Test | Observed behavior |
|---|---|
| F06-T19 | Aula Nativa student accessed another owner's private material metadata |
| F06-T20 | Authenticated non-member accessed private material metadata |

Both behaviors were reproduced using isolated PostgreSQL role simulation.

Required actions:

- Establish a unified material authorization model.
- Enforce application membership.
- Enforce ownership and explicit visibility rules.
- Validate learning group relationships.
- Ensure backend retrieval uses equivalent authorization requirements.
- Align metadata access with Storage access.

Protecting material metadata alone is insufficient if the corresponding stored object remains accessible.

### DB-OBS09 — Application membership not consistently enforced

**Affected scope:** Application RLS policies and application-facing database operations.

**Severity:** HIGH

Aula Nativa maintains explicit application membership independently of Supabase authentication.

Several baseline authorization policies rely on authentication identity or record ownership without consistently establishing application membership.

F06-T17 confirmed that an authenticated non-member could create an Aula Nativa chat session.

Required actions:

- Establish explicit membership as an application authorization prerequisite.
- Review every application-facing policy.
- Review backend authorization independently.
- Preserve access to the membership and enrollment interfaces.
- Validate users with no membership, student membership and teacher membership.

The authentication-level non-member fixture does not represent a complete Kuneo account.

### DB-OBS10 — Insufficient teacher authorization boundaries

**Affected scope:** Student access and teacher-specific database policies.

**Severity:** HIGH

Existing teacher authorization relies in part on legacy profile roles and record ownership.

These conditions do not consistently establish explicit Aula Nativa teacher membership or an authorized relationship with the affected student.

F06-T16 confirmed that a legacy teacher identity without Aula Nativa membership could access student information.

Required actions:

- Replace legacy role-only authorization with explicit application membership.
- Establish teacher-to-student authorization relationships.
- Restrict access according to authorized learning groups or equivalent relationships.
- Review grade and activity policies.
- Validate access between unrelated teachers and students.

### DB-OBS11 — Client-controlled leaderboard integrity

**Affected relations:**

- `public.practice_leaderboard`
- `public.mocktest_leaderboard`

**Severity:** HIGH

The baseline permits client-side operations affecting leaderboard records.

F06-T21 confirmed that an authenticated student could directly establish an arbitrary practice leaderboard score.

Equivalent mock examination integrity concerns require additional validation.

Required actions:

- Remove unnecessary direct client score modification privileges.
- Establish authoritative score calculation.
- Validate submitted activity and assessment records.
- Prevent duplicate or inconsistent score updates.
- Review leaderboard visibility and personal data exposure.

### DB-OBS12 — Client-controlled assistant message authorship

**Affected relation:** `public.chat_messages`

**Severity:** HIGH

The baseline permits message insertion within an authorized chat session without consistently restricting the sender role according to the actual message producer.

F06-T22 confirmed that an authenticated student could insert a message attributed to the assistant.

Required actions:

- Restrict client-generated messages to authorized student authorship.
- Establish authoritative assistant message persistence.
- Validate session ownership and application membership.
- Protect conversation integrity.
- Coordinate database changes with frontend and backend behavior.

### DB-OBS13 — Broad Kuneo function execution privileges

**Affected scope:** Functions in the `kuneo` schema.

**Severity:** HIGH

The inventory identified broad execution privileges on Kuneo database functions.

Of the 33 inventoried non-extension functions in the `kuneo` schema, 30 retained execution privileges for anonymous and authenticated roles.

The remaining three internal functions had restricted execution privileges.

The existence of EXECUTE privileges alone does not establish that every affected function permits unauthorized data access.

Required actions:

- Classify functions according to their intended callers.
- Review internal authorization checks.
- Review SECURITY DEFINER execution contexts.
- Remove unnecessary execution privileges.
- Perform Kuneo-specific regression validation.

This finding must be addressed within a coordinated Kuneo security review.

## 7. Functional security evidence

### 7.1 F06 — Database authorization

| Test | Finding | Security result |
|---|---|---|
| F06-T16 | DB-OBS10 | FAIL |
| F06-T17 | DB-OBS09 | FAIL |
| F06-T19 | DB-OBS08 | FAIL |
| F06-T20 | DB-OBS08 | FAIL |
| F06-T21 | DB-OBS11 | FAIL |
| F06-T22 | DB-OBS12 | FAIL |
| F06-T23 | DB-OBS04 | FAIL |

Total failed security expectations: 7.

### 7.2 F07 — Storage authorization

| Test | Finding | Security result |
|---|---|---|
| F07-T02 | DB-OBS07 | FAIL |
| F07-T03 | DB-OBS07 | FAIL — provisional |
| F07-T04 | DB-OBS06 | FAIL |
| F07-T05 | DB-OBS06 | FAIL |
| F07-T07 | DB-OBS06 | FAIL |
| F07-T08 | DB-OBS06 | FAIL |
| F07-T09 | DB-OBS06 | FAIL |

Total failed security expectations: 7, including one provisional result.

### 7.3 Interpretation

The functional validation completed 81 baseline fidelity tests successfully.

Fourteen security expectation failures were recorded across F06 and F07.

These failures represent repeated evidence for several underlying findings, not fourteen independent vulnerabilities.

The functional test suite was not an exhaustive security assessment.

### 7.4 G3-F1 — Local authorization remediation

G3-F1 implemented seven incremental application authorization migrations.

The isolated validation completed:

- 115/115 individual functional scenarios.
- 10/10 integrated authorization scenarios.
- 8/8 structural regression checks.
- 7/7 scope preservation checks.

Combined validation result: 140/140 PASS.

| Finding | Local remediation evidence | Remaining requirements |
|---|---|---|
| DB-OBS09 | Membership-based authorization helpers, resource policies and integrated enrollment regression | Material authorization, Storage authorization and backend enforcement |
| DB-OBS10 | Membership-based teacher authorization, explicit student relationships, gradebook ownership and private activity policies | Backend authorization, aggregate analytics and ownership integrity |
| DB-OBS11 | Removal of direct client leaderboard write policies | Relation privileges, trusted score calculation and submission integrity |

Equivalent G3-F1 functional scenarios confirmed corrections to the behaviors originally observed in F06-T16, F06-T17 and F06-T21.

The original baseline evidence remains unchanged. These original test identifiers were not rerun literally as a separate suite.

The remaining eleven original failed security expectations require further remediation or classification.

No finding is considered closed in production.

Detailed authorization requirements and validation limitations are maintained in [Database authorization](DATABASE_AUTHORIZATION.md).

### 7.5 G3-F2 — Local material authorization remediation

G3-F2 implemented four incremental material authorization migrations.

The migrations established:

- Authoritative material ownership.
- Role-based publication eligibility.
- Private, grade, group and community visibility.
- Membership-based material read and management policies.
- Protected material attributes.
- Material-group association integrity.
- Material-specific least-privilege client grants.

The combined G3-F2 validation completed 66/66 scenarios successfully.

The integrated regression confirmed that external authenticated
identities cannot read material metadata without Aula membership,
and that shared material access requires the appropriate
visibility and educational relationship conditions.

Equivalent scenarios address the database read behaviors
originally observed in F06-T19 and F06-T20.

DB-OBS08 is partially mitigated in the isolated database.

DB-OBS04 is additionally mitigated for the materials relation,
but its broader relation privilege scope remains outstanding.

Privileged backend material operations, RAG retrieval,
practice retrieval and Storage access require further remediation.

The corrective migration for INSERT RETURNING behavior and
the detailed authorization contract are documented in
[Material authorization](MATERIAL_AUTHORIZATION.md).

These results do not establish remote remediation.

### 7.6 G3-F3 — Local Storage authorization remediation

G3-F3 implemented three application migrations and one
separately managed shared infrastructure authorization script.

The implementation established structured material references,
reference uniqueness, effective MAT-based object reads,
registered material uploads and direct deletion protection.

The historical global Storage policies were restricted to
course-materials. The overlapping materials policies were
replaced with application-specific authorization policies.

The combined G3-F3 validation completed 169/169 scenarios.

Actual Storage API requests confirmed authorized document
access, external identity isolation, educational relationship
enforcement, signed URL authorization and expiration,
object listing restrictions and fixture restoration.

DB-OBS06 and DB-OBS07 are locally mitigated for the
materials bucket.

The historical course-materials behavior was preserved.
Its broader security review remains pending.

DB-OBS08 remains partially mitigated because privileged
backend operations and authorized RAG and practice retrieval
require further remediation.

See [Storage authorization](STORAGE_AUTHORIZATION.md)
for the complete contract, implementation and limitations.

No remote remediation is established by these results.

### 7.7 G3-F4 — Local least privilege remediation

G3-F4 implemented two incremental application migrations and one separately managed shared default privilege script.

The implementation restricted existing application relation privileges, removed unnecessary direct execution privileges from the chat timestamp trigger function and restricted explicit client default grants for objects created by postgres in the public schema.

The effective client privilege count across the nineteen application tables decreased from 182 to 32.

Anonymous application table privileges decreased from 88 to zero. Authenticated application table privileges decreased from 94 to 32.

The combined independent validation completed 133/133 scenarios successfully.

| Finding | Local remediation evidence | Remaining requirements |
|---|---|---|
| DB-OBS04 | Exact application privilege matrix, effective TRUNCATE denial and preservation of authorized operations | Remote verification and subsequent application contract review |
| DB-OBS05 | Restricted explicit postgres public-schema defaults and future-object validation | Residual global PUBLIC function execution, other object creators and shared compatibility |
| DB-OBS11 | Direct leaderboard writes denied through both ACL and RLS restrictions | Authoritative score calculation and assessment integrity |
| DB-OBS12 | Existing chat authorization and message modification restrictions preserved | Authoritative assistant message persistence |

Actual REST and Storage API requests confirmed preservation of the tested authorization boundaries.

DB-OBS04 is locally mitigated within the Aula Nativa application relation scope.

DB-OBS05 remains partially mitigated.

The shared authentication handler and Kuneo-specific functions remain outside the application privilege remediation scope.

See [Database privilege authorization](DATABASE_PRIVILEGES.md) for the complete privilege contract, implementation details and remaining limitations.

No remote remediation is established by these results.

## 8. Proposed remediation sequence

| Priority | Remediation area | Related findings |
|---|---|---|
| P0 | Storage confidentiality and authorization boundaries | DB-OBS06, DB-OBS07 |
| P0 | Material confidentiality and membership-based access | DB-OBS08, DB-OBS09 |
| P1 | Existing and default database privileges | DB-OBS04, DB-OBS05 |
| P1 | Teacher authorization and learning relationships | DB-OBS10 |
| P1 | Authoritative leaderboard and conversation integrity | DB-OBS11, DB-OBS12 |
| Coordinated | Shared authentication and Kuneo function review | DB-OBS02, DB-OBS03, DB-OBS13 |
| Operational | Materialized view refresh lifecycle | DB-OBS01 |

This sequence establishes security priorities rather than a mandatory SQL execution order.

Implementation order must account for dependencies between database policies, frontend behavior, backend authorization and shared infrastructure.

## 9. Remediation acceptance criteria

A finding may be closed only after:

1. The intended authorization requirements have been established.
2. The relevant implementation has been reviewed.
3. The original failing security expectation has been retested successfully.
4. Legitimate application behavior remains functional.
5. Related authorization boundaries have been tested.
6. Shared infrastructure effects have been assessed.
7. Remaining limitations have been documented.

An isolated remediation result does not establish that the remote project has been remediated.

Remote verification must be recorded separately following an authorized deployment.

## 10. Production readiness decision

The reconstructed baseline and the current isolated remediation state are not approved for production release.

G3-F1 has established and validated the initial application identity and role authorization foundation.

G3-F2 has established and validated material metadata
authorization and material-group integrity in the isolated
database.

Material-specific client privileges have also been restricted.

G3-F3 has established and validated material Storage
authorization in the isolated environment.

DB-OBS06 and DB-OBS07 are locally mitigated for materials.

DB-OBS08 remains partially mitigated because equivalent
authorization has not yet been established across privileged
backend operations and authorized material retrieval.

The relevant membership, teacher authorization and direct
leaderboard write deficiencies have been partially mitigated
in the isolated environment.

G3-F4 has established and validated the application relation and function privilege contract in the isolated environment.

DB-OBS04 is locally mitigated within the Aula Nativa application relation scope.

DB-OBS05 remains partially mitigated because residual global function execution privileges and default privileges associated with other object creators require further review.

Trusted data integrity, privileged backend authorization, shared infrastructure review and coordinated application compatibility remain outstanding.

The remote project has not received the G3-F1, G3-F2, G3-F3 or G3-F4 remediation sequence.

Production release remains blocked until the remaining
security requirements have been implemented, validated
and deployed through an explicitly authorized procedure.

## 11. Related documentation

- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Migration strategy](MIGRATION_STRATEGY.md)
- [Database authorization](DATABASE_AUTHORIZATION.md)
- [Material authorization](MATERIAL_AUTHORIZATION.md)
- [Storage authorization](STORAGE_AUTHORIZATION.md)
- [Database privilege authorization](DATABASE_PRIVILEGES.md)