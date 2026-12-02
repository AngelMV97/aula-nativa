# Database Authorization

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-F1 |
| Reference date | 2026-11-30 |
| Scope | Application identity and role authorization |
| Implementation status | IMPLEMENTED |
| Isolated validation status | PASS |
| Remote deployment status | NOT DEPLOYED |
| Production security readiness | NOT READY |

## 2. Purpose

This document establishes the application authorization contract and records the incremental database security remediation implemented during G3-F1.

Its objectives are to:

- Separate authentication identity from application authorization.
- Establish explicit application membership.
- Enforce authoritative application roles.
- Protect application resources through ownership and authorized relationships.
- Preserve application boundaries within shared Supabase infrastructure.
- Record implementation decisions, validation evidence and outstanding limitations.

This document complements the historical database inventory and baseline documentation without replacing them.

## 3. Authentication and application membership

Supabase Auth provides a shared authentication identity.

Authentication alone does not grant access to Aula Nativa application resources.

Aula Nativa authorization requires an explicit record in `public.aula_memberships`.

The membership role is the authoritative source of application authorization.

Historical profile roles and Auth user metadata must not independently grant application privileges.

Kuneo maintains its own application-specific profile and authorization mechanisms.

## 4. Platform enrollment boundaries

| Platform | Supported application roles |
|---|---|
| Aula Nativa mobile | Student |
| Aula Nativa web | Student and teacher |
| Kuneo | Independent application authorization |
| Supabase Auth | Shared authentication identity |

The planned mobile application assigns the student role through explicit enrollment.

Teacher identities must not be automatically converted into student memberships.

Platform-specific enrollment restrictions also require application-layer enforcement.

The current student enrollment RPC retains its existing name, grade and optional section parameters. Adaptation to the simplified mobile onboarding workflow remains outside G3-F1.

## 5. Authorization contract

| ID | Requirement |
|---|---|
| AUTH-01 | Authentication identity and application authorization must remain separate. |
| AUTH-02 | Application resource access requires explicit application membership where applicable. |
| AUTH-03 | Application membership is the authoritative source of application roles. |
| AUTH-04 | Authorization must deny access unless an applicable permission is established. |
| AUTH-05 | Personal resources must be protected by ownership. |
| AUTH-06 | Access to another user's educational resources requires an explicitly authorized relationship or visibility rule. |
| AUTH-07 | Trusted application results must be produced and maintained through authoritative operations. |
| AUTH-08 | Application authorization must preserve isolation between Aula Nativa and Kuneo. |
| AUTH-09 | Enrollment must respect platform-specific role and onboarding requirements. |

The contract defines the intended architecture. G3-F1 implements its identity and role foundations but does not complete every requirement.

## 6. Authorization functions

| Function | Execution context | Responsibility |
|---|---|---|
| `aula_get_my_membership()` | SECURITY DEFINER | Retrieve the current identity's membership |
| `aula_current_role()` | SECURITY INVOKER | Retrieve the authoritative application role |
| `aula_is_member()` | SECURITY INVOKER | Establish valid application membership |
| `aula_is_student()` | SECURITY INVOKER | Establish student membership |
| `aula_is_teacher()` | SECURITY INVOKER | Establish teacher membership |
| `aula_can_access_student(uuid)` | SECURITY DEFINER | Establish an authorized teacher-to-student relationship |
| `aula_join_as_student(text,integer,text)` | SECURITY DEFINER | Perform explicit student enrollment |

The authorization functions use explicit execution privileges.

Anonymous execution is denied.

Authenticated and service roles retain the required execution privileges.

The new authorization helpers use an empty search path and schema-qualified application references.

The relationship helper performs a restricted authorization check without exposing the underlying internal membership and learning group tables directly to clients.

## 7. Resource authorization

### 7.1 Profiles and student records

Application members may retrieve their own profile.

Student members may retrieve their own academic record.

Teacher access to student records requires:

- Valid teacher membership.
- Valid membership of the target student.
- An explicit learning group relationship.
- Ownership of the corresponding learning group by the teacher.

Historical teacher profiles alone do not grant access to student records.

### 7.2 Conversations

Student members may access and manage their own chat sessions according to the applicable policies.

Message access requires ownership of the parent chat session and valid student membership.

An educational relationship does not automatically authorize teachers to retrieve private student conversations.

Authoritative assistant message persistence remains pending.

### 7.3 Practice and mock examinations

Access to exercises, questions and answers requires valid student membership and record ownership.

Child resources must also belong to an authorized parent resource.

The policies restrict access to inconsistent cross-owner relationships.

Assessment answer confidentiality, authoritative correctness evaluation, phase consistency and duplicate submission prevention require further review.

### 7.4 Academic grades

Grade periods require valid teacher membership and ownership.

Student grade records additionally require an associated period belonging to the same teacher.

Academic grade records may represent students who do not have an Aula Nativa account.

The current gradebook model therefore retains its independent student code and name fields.

Database constraints and backend workflows must subsequently reinforce ownership consistency.

### 7.5 Student activity

Raw student activity is treated as private student information.

Student members may retrieve their own activity records.

Direct student activity insertion requires ownership and does not permit direct teacher or material attribution.

Teachers do not receive unrestricted access to raw activity metadata, even when an educational relationship exists.

Teacher-facing analytics must use appropriately authorized and filtered aggregate information.

Trusted event generation and activity integrity remain pending.

### 7.6 Leaderboards

Student members may retrieve their own leaderboard records.

Direct client INSERT, UPDATE and DELETE operations are not authorized by the leaderboard RLS policies.

Trusted backend operations retain the required access.

Global ranking visibility and privacy requirements must be established separately.

Authoritative score calculation and relation-level privilege restrictions remain pending.

### 7.7 Learning materials

Material authorization was outside the implemented G3-F1 policy scope.

G3-F2 subsequently established and validated the local material
metadata authorization foundation, including authoritative ownership,
role-based publication, private, grade, group and community visibility,
protected material attributes and material-group integrity.

The detailed contract, implementation evidence and remaining
limitations are maintained in
[Material authorization](MATERIAL_AUTHORIZATION.md).

Storage access and privileged backend authorization remain subject
to subsequent remediation.

The intended model includes:

| Visibility | Intended authorization |
|---|---|
| `private` | Material owner |
| `grade` | Authorized educational relationship and applicable grade |
| `group` | Authorized learning group relationship |
| `community` | Eligible Aula Nativa members without a required educational relationship |

Community visibility is a planned application-level concept, not anonymous public access.

The existing material visibility constraint and policies have not yet been migrated to this complete model.

Community publication eligibility and moderation requirements require further definition.

Material metadata, backend retrieval and Storage authorization must enforce compatible access requirements.

## 8. Enrollment consistency

The student enrollment RPC follows the authoritative membership model.

| Existing membership | Historical profile | Result |
|---|---|---|
| Student | Any or absent | Idempotent success |
| Teacher | Any or absent | Denied |
| Absent | Teacher | Denied by transitional safeguard |
| Absent | Student or absent | Eligible for explicit student enrollment |

Authentication and input validation occur before the enrollment decision.

Existing student memberships take precedence over historical profile roles and Auth metadata.

Repeated enrollment preserves existing academic and membership records.

New explicit enrollment may recover a residual academic record while preserving its identifier and existing student code.

The historical teacher profile safeguard is transitional and must be reviewed when legacy identity migration is complete.

Enrollment does not automatically repair missing or inconsistent historical records belonging to an existing member.

The identity-level locking mechanism is preserved, but concurrent enrollment across independent database connections has not yet been functionally validated.

## 9. Membership removal

Removing an application membership restricts access to the resources protected by membership-based authorization.

Existing application records are not automatically deleted.

Membership removal is not equivalent to shared authentication account deletion.

Membership removal is also not a permanent suspension mechanism. An eligible identity may explicitly enroll again.

Permanent suspension and account lifecycle requirements must be established separately.

## 10. Incremental migrations

All G3-F1 migrations are application-owned and were applied to the isolated validation environment.

| Migration | Responsibility |
|---|---|
| `20261130000100_aula_authorization_helpers.sql` | Authoritative role and membership helpers |
| `20261130000200_aula_profile_student_authorization.sql` | Profile and student access boundaries |
| `20261130000300_aula_chat_authorization.sql` | Conversation ownership and membership |
| `20261130000400_aula_learning_authorization.sql` | Practice and mock examination authorization |
| `20261130000500_aula_grades_activity_authorization.sql` | Teacher gradebook and private activity authorization |
| `20261130000600_aula_leaderboard_authorization.sql` | Leaderboard access and direct client write restrictions |
| `20261130000700_aula_enrollment_consistency.sql` | Authoritative enrollment decisions |

Migration directory: [supabase/migrations](../../supabase/migrations/).

The six historical baseline migrations remain unchanged.

No G3-F1 migration modifies Kuneo schema objects, shared Auth infrastructure or Storage policies.

## 11. Structural results

| Metric | Historical baseline | After G3-F1 |
|---|---:|---:|
| Application tables | 19 | 19 |
| Application tables with RLS enabled | 19 | 19 |
| Application RLS policies | 39 | 35 |
| Internal application tables without direct client policies | 5 | 5 |
| Practice leaderboard policies | 3 | 1 |
| Mock examination leaderboard policies | 3 | 1 |

The reduction of four RLS policies results from removing direct client leaderboard write authorization.

Existing relation-level privileges are not comprehensively remediated by G3-F1.

## 12. Validation evidence

| Stage | Validation area | Result |
|---|---|---|
| F1-C | Authorization helpers | 10/10 PASS |
| F1-D01 | Profiles and students | 15/15 PASS |
| F1-D02 | Chat sessions and messages | 19/19 PASS |
| F1-D03 | Practice and mock examinations | 16/16 PASS |
| F1-D04 | Grades and activity | 22/22 PASS |
| F1-D05 | Leaderboards | 15/15 PASS |
| F1-D06 | Enrollment consistency | 18/18 PASS |
| F1-E01 | Structural regression | 8/8 PASS |
| F1-E02 | Integrated authorization | 10/10 PASS |
| F1-E03 | Scope preservation | 7/7 PASS |
| Total | Combined validation evidence | 140/140 PASS |

Validation classification:

- Individual functional scenarios: 115/115 PASS.
- Integrated functional scenarios: 10/10 PASS.
- Structural regression: 8/8 PASS.
- Scope preservation: 7/7 PASS.

Auxiliary assertions are not counted as independent scenarios.

The combined result is not equivalent to 140 independent functional security tests.

The integrated regression confirmed the transition from an authenticated non-member identity to an authorized student, personal resource access, isolation between students and subsequent access restriction following membership removal.

Synthetic transactional fixtures were restored after validation.

## 13. Scope preservation

The isolated regression confirmed preservation of:

- Shared authentication trigger configuration.
- Neutral shared authentication handler.
- Existing Storage bucket visibility.
- Existing Storage policy definitions.
- Existing material policy definitions.
- Local vector extension configuration.
- Original synthetic identity relationships.

Preservation of historical material and Storage policies does not establish their security correctness.

The known confidentiality deficiencies in those policies remain subject to subsequent remediation.

## 14. Outstanding application authorization observations

| ID | Observation |
|---|---|
| AUTH-OBS01 | Backend teacher authorization may accept matching identity without establishing teacher membership. |
| AUTH-OBS02 | Backend authorization references historical profile fields that do not match the current database model. |
| AUTH-OBS03 | Academic student-code linking requires explicit educational relationship boundaries. |
| AUTH-OBS04 | Gradebook endpoints require authoritative membership and ownership checks. |
| AUTH-OBS05 | Enhanced analytics endpoints require explicit authorization and relationship review. |
| AUTH-OBS06 | Raw activity metadata may contain private conversational information. |
| AUTH-OBS07 | Service-side activity attribution requires trusted identity and resource validation. |
| AUTH-OBS08 | Grade and period ownership consistency requires stronger integrity guarantees. |

These observations originate from the application dependency review and must be reassessed during coordinated backend remediation.

The database policy changes do not automatically protect operations performed through service-role clients.

## 15. Validation limitations

G3-F1 does not establish:

- Production deployment or production security readiness.
- Complete backend endpoint authorization.
- Complete material metadata or Storage confidentiality.
- Least-privilege relation and default grants.
- Authoritative assessment results or assistant message authorship.
- Complete database integrity for service-role writes.
- Concurrent enrollment correctness across independent connections.
- Complete mobile onboarding behavior.
- Permanent membership suspension.
- Functional Kuneo regression.
- Supabase CLI migration lifecycle or remote migration history reconciliation.

The local environment contains synthetic identities representing application authorization boundaries, not a complete Kuneo installation.

The validation scripts were maintained outside the application repository.

## 16. Implementation status

G3-F1 establishes the initial application identity and role authorization foundation.

G3-F2 extends this foundation with locally validated material
metadata authorization and educational relationship enforcement.

See [Material authorization](MATERIAL_AUTHORIZATION.md)
for the material-specific authorization contract and validation evidence.

The relevant migrations have been applied and validated in the isolated environment.

Remote deployment requires separate authorization, compatibility review, migration history reconciliation and post-deployment verification.

Production release remains blocked by the outstanding confidentiality, privilege, backend authorization and data integrity findings.

## 17. Related documentation

- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Migration strategy](MIGRATION_STRATEGY.md)
- [Material authorization](MATERIAL_AUTHORIZATION.md)