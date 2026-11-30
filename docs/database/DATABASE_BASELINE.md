# Database Baseline

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-E2 / G3-E4-B02 |
| Baseline reference date | 2026-11-28 |
| Validation date | 2026-11-29 |
| Baseline type | Reconstructed structural baseline |
| Related technical debt | TECH09 |
| Status | Structurally and functionally validated in an isolated environment |

## 2. Purpose

This document establishes the versioned database baseline for Aula Nativa.

The baseline was reconstructed from the existing Supabase database catalog because the application did not previously maintain a complete, version-controlled collection of SQL migrations.

Its objectives are to:

- Preserve the existing database structure in version-controlled SQL files.
- Establish a reproducible reference for subsequent database changes.
- Separate Aula Nativa application objects from shared infrastructure.
- Support isolated validation and incremental security improvements.
- Reduce the risk of undocumented database modifications.

## 3. Nature of the baseline

The baseline represents a consolidated reconstruction of the database structure observed during the inventory.

It is not:

- A recovery of the original chronological migration history.
- A backup of production data.
- A complete reconstruction of the shared Supabase project.
- A security-hardened database configuration.
- A production deployment authorization.

The reconstructed policies and privileges intentionally preserve the observed baseline behavior, including identified security deficiencies.

Security corrections must be introduced through subsequent incremental migrations.

## 4. Baseline scope

The application baseline includes:

- 19 application tables.
- 140 columns, including materialized view columns.
- 62 constraints.
- 51 indexes.
- 12 foreign keys referencing `auth.users`.
- Three application functions.
- One application trigger.
- One materialized view.
- 39 application RLS policies.
- Application relation and function privileges.
- Relevant schema and default privileges.

Shared authentication and storage components are maintained separately.

The Kuneo application schema and its public-schema RPC wrappers are excluded.

## 5. Repository organization

```text
supabase/
├── migrations/
│   ├── 20261128000100_aula_baseline_tables.sql
│   ├── 20261128000200_aula_baseline_constraints.sql
│   ├── 20261128000300_aula_baseline_indexes.sql
│   ├── 20261128000400_aula_baseline_functions_views_triggers.sql
│   ├── 20261128000500_aula_baseline_rls.sql
│   └── 20261128000600_aula_baseline_privileges.sql
└── shared-infrastructure/
    ├── 00_preflight.sql
    ├── 01_shared_auth.sql
    ├── 02_shared_storage_policies.sql
    └── README.md
```

## 6. Application migration sequence

| Order | Migration suffix | Responsibility |
|---|---|---|
| 1 | `aula_baseline_tables.sql` | Create application tables and establish required extension prerequisites |
| 2 | `aula_baseline_constraints.sql` | Establish primary keys, foreign keys, uniqueness and CHECK constraints |
| 3 | `aula_baseline_indexes.sql` | Reconstruct application indexes |
| 4 | `aula_baseline_functions_views_triggers.sql` | Reconstruct application functions, materialized view and trigger |
| 5 | `aula_baseline_rls.sql` | Reconstruct application RLS configuration and policies |
| 6 | `aula_baseline_privileges.sql` | Reconstruct relevant database privileges |

The migration identifiers establish the reconstruction order. They do not represent the historical creation dates of individual database objects.

The files must be applied in their defined order.

## 7. Prerequisites

The original baseline assumes:

- A provisioned Supabase-compatible PostgreSQL environment.
- Existing Supabase authentication infrastructure.
- Existing Supabase database roles.
- Availability of the required schemas.
- pgvector 0.8.0 installed in the `public` schema.
- Sufficient privileges to create the application objects and reproduce their authorization configuration.

The first migration explicitly checks the required pgvector version and schema.

The baseline does not provision an entire Supabase installation from an empty PostgreSQL server.

## 8. Original and validation environments

| Component | Inventoried environment | Isolated validation environment |
|---|---|---|
| PostgreSQL | 17.11 | 17.12 |
| pgvector | 0.8.0 | 0.8.2 |
| Supabase Vault | 0.3.1 | 0.3.2 |
| Authentication | Shared project identities | Synthetic identities |
| Kuneo schema | Present | Intentionally absent |
| Application data | Existing project data | Synthetic validation data |
| Storage objects | Existing project objects | Temporary synthetic objects |

The isolated validation environment was provisioned using Docker and Supabase CLI.

The original application migration files were copied into a separate local validation workspace.

Only the local copy of the first migration was adapted to accept pgvector 0.8.2 instead of 0.8.0.

The original repository migration retains its pgvector 0.8.0 prerequisite.

## 9. Validated reconstruction procedure

The reconstruction procedure was validated using the following sequence:

1. Provision an isolated Supabase environment.
2. Verify the required PostgreSQL and extension configuration.
3. Install the available compatible pgvector version.
4. Prepare local copies of the application migration files.
5. Adapt the local pgvector version prerequisite where necessary.
6. Execute the six application migrations in order using `psql`.
7. Perform the shared infrastructure preflight checks.
8. Reconstruct the shared authentication handler and trigger.
9. Reconstruct the shared storage policies.
10. Create the two required storage buckets.
11. Compare the reconstructed database catalog with the original inventory.
12. Execute the isolated functional validation suite.

All six application migrations were successfully executed.

The reconstruction was validated through direct SQL file execution. A complete Supabase CLI migration-history and database-reset lifecycle has not yet been validated.

The baseline must not be automatically applied to the existing remote database.

## 10. Baseline integrity manifest

The following SHA-256 manifest identifies the original files prepared for version control.

| File | Bytes | SHA-256 |
|---|---:|---|
| `supabase/migrations/20261128000100_aula_baseline_tables.sql` | 10762 | `447cba91d6764f482a08274009a1a44ca6c0fa51da462d0fd04564c0f40e83de` |
| `supabase/migrations/20261128000200_aula_baseline_constraints.sql` | 8821 | `ca616c9531c2bd437f969dc51ce94c611a48065b8a3443226df0f6392a90d28d` |
| `supabase/migrations/20261128000300_aula_baseline_indexes.sql` | 2889 | `062a6b372184ce79336ccf30c9c8c891100c06778be3673f6564488c4848554e` |
| `supabase/migrations/20261128000400_aula_baseline_functions_views_triggers.sql` | 5093 | `0c8c288f50e565fe868c5f54f392fa541327ef0f712786aa2067dfa61e212d97` |
| `supabase/migrations/20261128000500_aula_baseline_rls.sql` | 7396 | `52fa5e67108b53983859afa9740781e340c2d51b05400c88eeb47d9dd52fc2a9` |
| `supabase/migrations/20261128000600_aula_baseline_privileges.sql` | 12038 | `5e9af98195fecd45fbc6bf98a0915c250876af63c1e139a97c48131f045418a9` |
| `supabase/shared-infrastructure/00_preflight.sql` | 779 | `6a50a7f833ffecc5177cddbd8a99aeb95c9ce98c915ee5183e9351d7a95f3e0d` |
| `supabase/shared-infrastructure/01_shared_auth.sql` | 1408 | `96bc04dd7c1ce09f7e5ac1897a68456e3345cee97a92094a473157a1783a1352` |
| `supabase/shared-infrastructure/02_shared_storage_policies.sql` | 950 | `0cd6d4ccef9f41d4c0d6ef3510cbf8e6f17976e0f94b2b69787cab8be55aa560` |
| `supabase/shared-infrastructure/README.md` | 1635 | `3fc1e71ee0161e1f481a467a61c4b9e1cd7412e7410135bec26fd17455472981` |

Total inventoried files: 10.

### 10.1 Integrity verification

The original working-tree hashes were generated using PowerShell's `Get-FileHash` command with SHA-256.

```powershell
Get-ChildItem supabase/migrations -Filter "*.sql" -File |
    Get-FileHash -Algorithm SHA256
```

Shared infrastructure files can be verified using:

```powershell
Get-ChildItem supabase/shared-infrastructure -File |
    Get-FileHash -Algorithm SHA256
```

Hashes identify exact file bytes. Changes in line endings, encoding, whitespace or comments may produce different hashes without changing SQL semantics.

Git line-ending normalization must be considered when comparing working-tree files with committed content.

### 10.2 Local adaptation

The first migration used in the isolated validation environment has a different hash because its pgvector prerequisite was adapted locally.

The other five application migration copies matched their original files during validation.

The local adaptation is not part of the original baseline manifest.

## 11. Baseline preservation

After versioning, the original application migrations should remain unchanged.

Subsequent database changes should be represented through new incremental migrations.

Any exceptional correction to a historical baseline file must be explicitly justified, reviewed and documented.

Shared infrastructure changes require additional consideration because they may affect both Aula Nativa and Kuneo.

## 12. Validation status

The isolated validation process completed:

- Application baseline reconstruction.
- Shared infrastructure reconstruction.
- Structural catalog comparison.
- 81 functional baseline fidelity tests.

All 81 functional fidelity tests passed.

This result does not imply that all security expectations passed.

Detailed validation results and security observations are maintained in separate documents.

## 13. Excluded artifacts

The following artifacts are not part of the baseline:

- Real user records.
- Production documents or storage objects.
- Authentication tokens.
- Database passwords.
- API keys.
- Local Docker volumes.
- Local Supabase runtime configuration.
- Temporary SQL validation files.
- Synthetic test identities and fixtures.
- Unreviewed raw catalog exports.

## 14. Outstanding limitations

The following activities remain outside the completed baseline validation:

- Full Supabase CLI migration lifecycle validation.
- Remote migration-history reconciliation.
- Complete Kuneo regression testing.
- Production deployment validation.
- Security remediation.
- Production-scale vector retrieval benchmarking.
- End-to-end RAG integration testing.

## 15. Related documentation

- [Database inventory](DATABASE_INVENTORY.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Migration strategy](MIGRATION_STRATEGY.md)