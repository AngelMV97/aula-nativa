# Migration Strategy

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-E4-D |
| Reference date | 2026-11-29 |
| Related technical debt | TECH09 |
| Migration model | Version-controlled incremental migrations |
| Remote deployment status | Not authorized by this document |

## 2. Purpose

This document establishes the database migration strategy for Aula Nativa following the reconstruction and isolated validation of its database baseline.

The strategy is intended to:

- Maintain a reproducible database structure.
- Prevent undocumented schema changes.
- Preserve historical migration integrity.
- Support incremental security remediation.
- Protect shared infrastructure.
- Minimize unintended effects on Kuneo.
- Establish controlled validation and deployment procedures.

## 3. Baseline preservation

The six reconstructed application baseline migrations establish the historical structural reference.

They are maintained in:

`supabase/migrations/`

The original baseline must remain distinguishable from subsequent database changes.

New functionality, security corrections and structural changes should be implemented through additional migration files.

Existing baseline migrations should not be rewritten to conceal previously identified deficiencies.

The baseline intentionally preserves the inventoried authorization configuration.

## 4. Migration ownership

Every proposed migration must be classified before implementation.

| Classification | Scope |
|---|---|
| AULA | Aula Nativa application-owned objects |
| KUNEO | Kuneo application-owned objects |
| SHARED | Infrastructure or configuration affecting both applications |
| PLATFORM | Supabase-managed or PostgreSQL platform dependencies |

Objects located in the `public` schema must be classified individually.

Schema location does not establish application ownership.

Shared authentication, Storage, extensions, project roles and default privileges require additional review.

## 5. Migration naming convention

Application migrations should use the following naming convention:

```text
YYYYMMDDHHMMSS_descriptive_change_name.sql
```

The timestamp identifier must be unique and preserve the intended migration order.

Names should describe the actual database change rather than only its project-management identifier.

Illustrative examples:

```text
YYYYMMDDHHMMSS_aula_restrict_material_access.sql
YYYYMMDDHHMMSS_aula_enforce_membership_policies.sql
YYYYMMDDHHMMSS_aula_restrict_leaderboard_writes.sql
```

These examples are naming illustrations, not existing migrations or authorized implementation steps.

The corresponding development stage and security finding identifiers should be recorded in migration comments and commit descriptions.

## 6. Migration content requirements

Each incremental migration should document:

- Its purpose.
- Related requirements or security findings.
- Affected objects.
- Required prerequisites.
- Application ownership classification.
- Expected authorization changes.
- Relevant compatibility considerations.

Where supported by the affected operations, related SQL changes should be executed transactionally.

Migration scripts should fail explicitly when essential prerequisites are not satisfied.

Unexpected database states should not be silently ignored.

## 7. Environment separation

### 7.1 Application repository

The application repository contains:

- Version-controlled application migrations.
- Shared infrastructure reference scripts.
- Database documentation.
- Reviewed application source code.

It must not contain production credentials, real user data or local database volumes.

### 7.2 Isolated validation environment

The isolated environment is used for:

- Database reconstruction.
- Incremental migration development.
- Structural comparison.
- Synthetic authorization testing.
- Constraint and trigger testing.
- Regression validation.
- Recovery procedure assessment.

The environment must remain independent of the remote project.

Synthetic identities and fixtures must not contain real personal information.

### 7.3 Remote shared environment

The remote Supabase project is shared by Aula Nativa and Kuneo.

Remote changes require explicit review and authorization.

The remote project must not be treated as a disposable development database.

## 8. Standard migration workflow

### Step 1 — Define the requirement

Identify the functionality, defect or security finding to be addressed.

Establish expected behavior and acceptance criteria before modifying the database.

### Step 2 — Identify dependencies

Inspect the affected:

- Relations.
- Constraints.
- Functions.
- Triggers.
- RLS policies.
- Privileges.
- Storage policies.
- Frontend operations.
- Backend operations.
- Shared infrastructure dependencies.

Determine whether Kuneo may be affected.

### Step 3 — Prepare the migration

Create a new migration file with a unique identifier.

Preserve previously versioned migration files.

Avoid unrelated structural changes within the same migration.

### Step 4 — Apply locally

Execute the migration against the isolated validation environment.

Verify that the execution completes successfully.

Record unexpected behavior and resolve implementation errors before proceeding.

### Step 5 — Validate

Perform targeted structural and functional checks.

For security migrations, verify both allowed and prohibited operations.

Repeat relevant previously completed tests.

Do not assume that a successful SQL execution establishes correct application behavior.

### Step 6 — Review

Review the migration diff, authorization implications and application compatibility.

Document recovery considerations and any remaining limitations.

### Step 7 — Version

Commit the reviewed migration together with relevant documentation and coordinated application changes.

A committed migration is not necessarily a deployed migration.

### Step 8 — Authorize remote deployment

Remote deployment is a separate activity.

Confirm the target environment, migration history, prerequisites, dependencies and recovery plan.

Obtain explicit authorization before modifying the remote project.

### Step 9 — Verify deployment

After an authorized deployment:

- Confirm the migration outcome.
- Inspect the resulting database structure.
- Perform targeted security verification.
- Perform relevant application smoke tests.
- Record deployment status.
- Investigate unexpected differences.

## 9. Security migration requirements

Security migrations must follow the principle of least privilege.

The intended authorization model should distinguish:

- Anonymous users.
- Authenticated users without Aula Nativa membership.
- Aula Nativa student members.
- Aula Nativa teacher members.
- Authorized backend operations.
- Shared platform operations.

Authentication alone must not establish Aula Nativa application membership.

Record ownership alone may be insufficient when additional membership or relationship requirements apply.

The authorization model must be consistently enforced across database policies, Storage access and backend operations.

## 10. Privilege management

Relation privileges and Row Level Security policies must be reviewed independently.

Granting broad relation privileges and relying exclusively on RLS is not the intended long-term authorization strategy.

Future privilege migrations should:

- Remove unnecessary grants.
- Preserve required application operations.
- Review function execution privileges.
- Review default privileges.
- Avoid introducing unintended privileges on newly created objects.
- Consider shared schema dependencies.

Backend service-role access must remain restricted to trusted server-side operations.

Privileged credentials must never be included in client-side code or migration files.

## 11. Shared infrastructure changes

Shared infrastructure scripts are maintained in:

`supabase/shared-infrastructure/`

This directory is intentionally separate from the application migration directory.

Changes affecting shared infrastructure require:

1. Ownership classification.
2. Aula Nativa dependency assessment.
3. Kuneo dependency assessment.
4. Compatibility requirements.
5. Isolated validation.
6. Relevant regression testing.
7. Explicit remote deployment authorization.

The existing shared infrastructure reconstruction scripts must not be automatically reapplied to the remote project.

Future shared changes should be versioned and coordinated separately from ordinary Aula Nativa-only migrations.

## 12. Coordinated application changes

Some database security improvements require frontend or backend modifications.

Examples include:

- Authoritative assistant message persistence.
- Authoritative leaderboard score calculation.
- Material ownership and visibility enforcement.
- Application-specific file access.
- Teacher-to-student authorization relationships.

Such changes require an explicit compatibility and deployment sequence.

Database restrictions must not be introduced without considering legitimate application operations that currently depend on the affected permissions.

Security deficiencies must not be preserved indefinitely solely to avoid updating application code.

## 13. Validation requirements

Every migration must have a validation plan appropriate to its scope.

| Change category | Minimum validation |
|---|---|
| Table or column changes | Structure, defaults and compatibility |
| Constraint changes | Valid and invalid data scenarios |
| Function changes | Authorization, inputs, outputs and execution context |
| Trigger changes | Expected side effects and data integrity |
| RLS changes | Authorized and unauthorized access |
| Privilege changes | Effective role privileges and required operations |
| Storage changes | Object access, ownership and lifecycle behavior |
| Shared changes | Application-specific regression and dependency checks |

Existing synthetic validation identities may be reused where appropriate.

Test fixtures must remain separate from application migrations.

## 14. Recovery strategy

Every migration must include recovery considerations.

Recovery planning should distinguish:

- Transaction rollback during failed execution.
- Corrective forward migrations.
- Reversible configuration changes.
- Data restoration requirements.
- Application compatibility recovery.

A transaction rollback cannot undo a migration that has already committed.

Not every migration can be safely reversed.

Destructive or irreversible changes require additional review, verified backups where applicable, and an explicit recovery plan.

Corrective forward migrations are preferred when reverting historical migrations would compromise migration history or data integrity.

## 15. Supabase CLI lifecycle

The baseline was successfully reconstructed through direct SQL file execution using `psql`.

A complete Supabase CLI migration lifecycle has not yet been validated.

Before adopting automated remote migration deployment, the following must be established:

- Local migration discovery behavior.
- Migration execution order.
- Clean environment reconstruction.
- Migration history tracking.
- Compatibility with the pgvector prerequisite.
- Shared infrastructure provisioning order.
- Remote migration-history reconciliation.

The original baseline must not be automatically applied to an existing database that already contains its objects.

Migration-history reconciliation must be planned and verified separately.

## 16. Remote operation restrictions

Until remote migration-history reconciliation and deployment procedures have been validated, the following operations must not be performed automatically:

- Linking the isolated validation workspace to the remote project.
- Applying the reconstructed baseline to the existing remote database.
- Resetting the remote database.
- Modifying remote migration-history records.
- Automatically deploying all local migrations.
- Reapplying shared infrastructure reconstruction scripts.

These restrictions remain in effect until a dedicated deployment procedure has been reviewed and authorized.

## 17. Version control requirements

Database changes must be represented by reviewable repository commits.

Commits should include:

- Relevant migration files.
- Related application changes where necessary.
- Updated technical documentation.
- Validation summaries.
- Security finding references where applicable.

Commits must not include:

- Environment files containing credentials.
- Authentication tokens.
- Database connection secrets.
- Real user records.
- Production documents.
- Docker volumes.
- Unreviewed database dumps.
- Temporary validation fixtures containing environment-specific information.

Migration files should remain immutable after versioning, except through explicitly documented exceptional corrections.

## 18. Migration status tracking

The following states should be distinguished:

| State | Meaning |
|---|---|
| DRAFT | Migration under development |
| LOCAL VALIDATED | Migration successfully tested in isolation |
| REVIEWED | Migration and its dependencies reviewed |
| VERSIONED | Migration committed to the repository |
| DEPLOYMENT AUTHORIZED | Remote application explicitly approved |
| DEPLOYED | Migration applied to the intended remote environment |
| VERIFIED | Post-deployment validation completed |

Versioning does not imply remote deployment.

Local security remediation does not imply remote security remediation.

### G3-F1 migration status

| Migration version | Responsibility | Local status | Remote status |
|---|---|---|---|
| 20261130000100 | Authorization helpers | VALIDATED | NOT DEPLOYED |
| 20261130000200 | Profiles and students | VALIDATED | NOT DEPLOYED |
| 20261130000300 | Chat authorization | VALIDATED | NOT DEPLOYED |
| 20261130000400 | Learning authorization | VALIDATED | NOT DEPLOYED |
| 20261130000500 | Grades and activity | VALIDATED | NOT DEPLOYED |
| 20261130000600 | Leaderboard authorization | VALIDATED | NOT DEPLOYED |
| 20261130000700 | Enrollment consistency | VALIDATED | NOT DEPLOYED |

All seven migrations are classified as AULA-owned.

Combined isolated validation result: 140/140 PASS.

The migrations were applied manually to the isolated database. This status does not imply Supabase CLI migration history registration.

Remote migration history reconciliation and deployment authorization remain pending.

### G3-F2 migration status

| Migration | Local application | Validation | Remote deployment |
|---|---|---|---|
| 20261202000100_aula_material_authorization_helpers.sql | APPLIED | PASS | PENDING |
| 20261202000200_aula_material_ownership_visibility.sql | APPLIED | PASS | PENDING |
| 20261202000300_aula_material_group_integrity.sql | APPLIED | PASS | PENDING |
| 20261202000400_aula_material_read_policy_consistency.sql | APPLIED | PASS | PENDING |

The four migrations are application-owned.

The corrective migration preserves the historical
implementation and validation sequence instead of
rewriting previously applied migrations.

The combined G3-F2 validation completed 66/66 scenarios.

The migration sequence was applied manually to the
isolated database.

Supabase CLI migration history registration and remote
migration history reconciliation remain pending.

Material-specific privilege reduction was included in
G3-F2 to prevent direct client operations outside RLS
protection.

Broader relation and default privilege remediation
remains within G3-F4.

See [Material authorization](MATERIAL_AUTHORIZATION.md)
for implementation details and limitations.

### G3-F3 migration status

| Migration | Local application | Validation | Remote deployment |
|---|---|---|---|
| 20261202000500_aula_material_storage_integrity.sql | APPLIED | PASS | PENDING |
| 20261202000600_aula_storage_authorization_helpers.sql | APPLIED | PASS | PENDING |
| 20261202000700_aula_material_storage_lifecycle.sql | APPLIED | PASS | PENDING |

The three migrations are classified as AULA-owned.

The following separately managed script is classified
as SHARED:

`supabase/shared-infrastructure/03_aula_storage_authorization.sql`

Its local application and validation completed successfully.

The shared authorization script must remain outside
the automatic application migration directory.

The combined G3-F3 validation completed 169/169 scenarios.

Historical baseline and previously validated incremental
migration files remain unchanged.

The application migrations must precede the shared
Storage authorization script.

Remote deployment requires frontend and backend
compatibility, renewed inventory verification, migration
history reconciliation and explicit authorization.

See [Storage authorization](STORAGE_AUTHORIZATION.md)
for implementation and recovery considerations.

## 19. Definition of done

An incremental database change is ready for versioning when:

- Its purpose and ownership are documented.
- The migration executes successfully in isolation.
- Relevant structural and functional tests pass.
- Required security expectations pass.
- Application compatibility has been evaluated.
- Shared infrastructure implications have been assessed.
- Recovery considerations are documented.
- No sensitive or environment-specific artifacts are included.

Remote deployment completion requires separate authorization and verification.

## 20. Initial remediation direction

The reconstructed baseline provides the foundation for the next security development stages.

Initial remediation priorities include:

- Storage confidentiality.
- Application membership enforcement.
- Material visibility enforcement.
- Least-privilege database access.
- Teacher authorization boundaries.
- Authoritative application data integrity.
- Coordinated shared infrastructure review.

Detailed findings are maintained in `DATABASE_SECURITY_FINDINGS.md`.

Implementation order must be established according to dependencies and validated application requirements.

### Incremental security remediation roadmap

| Phase | Responsibility | Status |
|---|---|---|
| G3-F1 | Identity and role authorization | LOCALLY VALIDATED |
| G3-F2 | Material access authorization | LOCALLY VALIDATED |
| G3-F3 | Storage security | LOCALLY VALIDATED |
| G3-F4 | Least privilege and default grants | PENDING |
| G3-F5 | Trusted data and score integrity | PENDING |
| G3-F6 | Shared infrastructure review | PENDING |
| G3-F7 | Security consolidation | PENDING |

G3-F1 establishes authorization dependencies required by subsequent material and Storage remediation.

G3-F2 establishes the material metadata authorization
foundation required by subsequent Storage and privileged
backend authorization remediation.

G3-F3 establishes the locally validated material Storage
authorization foundation.

G3-F4 addresses broader application relation privileges
and default privilege management.

Critical remote Storage confidentiality remediation
remains pending authorized deployment.

The implementation sequence does not reduce the severity of outstanding findings.

Coordinated frontend and backend changes must be validated before production deployment.

## G3-F4 — Least privilege migration requirements

G3-F4 established the locally validated application privilege contract.

The application migrations restrict existing application relation and function privileges.

The separately managed shared infrastructure script restricts explicit client default grants for future objects created by postgres in the public schema.

The combined independent validation completed 133/133 scenarios.

See [Database privilege authorization](DATABASE_PRIVILEGES.md) for the detailed implementation and validation results.

### Future application table creation

Every new application table must establish its authorization requirements within its creation transaction.

The following SQL is an illustrative migration pattern, not an executable migration:

```sql
ALTER TABLE public.example
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.example
FROM PUBLIC, anon, authenticated;

GRANT SELECT
ON TABLE public.example
TO authenticated;
```

The actual migration must define the appropriate ownership, trusted backend privileges and RLS policies.

Additional client operations must be explicitly justified.

### Future application-facing function creation

Every new application-facing function must establish explicit ownership, execution context, controlled search path and caller privileges.

Illustrative privilege pattern:

```sql
ALTER FUNCTION public.example_function(uuid)
    OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.example_function(uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.example_function(uuid)
TO authenticated, service_role;
```

The final execution grants must correspond to the intended callers.

SECURITY DEFINER must be used only when required by the authorization design.

### Future internal trigger function creation

Internal trigger functions must not expose unnecessary direct execution privileges.

Illustrative privilege pattern:

```sql
ALTER FUNCTION public.example_trigger_function()
    OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.example_trigger_function()
FROM PUBLIC, anon, authenticated, service_role;
```

The associated trigger must be created and functionally validated within the intended migration sequence.

### Default privilege limitations

Schema-specific default privilege restrictions do not eliminate PostgreSQL's built-in global PUBLIC execution privilege for new functions.

Explicit function privilege revocation remains mandatory.

Default privileges are specific to the object creator and object category.

Migration authors must not assume that restrictions established for postgres also apply to objects created by supabase_admin or other roles.

### Shared infrastructure restrictions

The script 04_public_default_privileges.sql must remain separate from ordinary application migrations.

Remote execution requires:

- A current default privilege inventory.
- Review of both applications' migration dependencies.
- Review of object creation roles.
- Explicit authorization.
- Coordinated compatibility validation.

Successful isolated validation does not authorize remote execution.

### Next remediation stage

G3-F5 addresses trusted data integrity, including authoritative message authorship, assessment persistence and leaderboard calculation.

Database privilege restrictions must be coordinated with the frontend and privileged backend workflows before additional client operations are removed.

Historical migrations remain immutable.

## 22. Related documentation

- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Database authorization](DATABASE_AUTHORIZATION.md)
- [Material authorization](MATERIAL_AUTHORIZATION.md)
- [Storage authorization](STORAGE_AUTHORIZATION.md)
- [Database privilege authorization](DATABASE_PRIVILEGES.md)