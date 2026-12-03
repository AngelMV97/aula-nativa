# Shared infrastructure baseline — G3-E2-E

Only for a disposable, isolated Supabase instance with synthetic data. Never run these scripts against the existing remote project. They are intentionally outside migrations/. No automatic execution.

1. Run 00_preflight.sql. Require PostgreSQL >=17, Supabase roles and managed Auth/Storage tables, pgvector 0.8.0 in public. Observed extensions: pgcrypto 1.3 and uuid-ossp 1.1 in extensions; pg_stat_statements 1.11 in extensions; plpgsql 1.0 in pg_catalog; supabase_vault 0.3.1 in vault. Do not relocate or upgrade shared extensions automatically. Check actual compatibility before applying migrations.
2. Apply the six Aula migrations only after preflight approval.
3. Run 01_shared_auth.sql only on a clean isolated instance with sufficient privileges to create a trigger on auth.users. Existing objects cause failure rather than replacement. If permissions fail, stop; do not change managed ownership.
4. Create empty buckets through Storage dashboard/API: materials (private), course-materials (public), both with no bucket-specific size or MIME restriction. The second is a synthetic compatibility fixture, not an ownership claim. Do not copy any of the remote 33 or 203 objects.
5. Run 02_shared_storage_policies.sql only in isolation with synthetic data. It deliberately reproduces insecure policies for comparison. Existing policies cause failure. Do not expose this instance publicly.

Managed Storage ACLs, schema ACLs and default ACLs are not altered; compare them in G3-E3. Kuneo objects are not recreated. No production migration history changes. Runtime validation pending.

## G3-F3 — Incremental Storage authorization

The historical reconstruction scripts remain unchanged.

The following incremental script establishes the
locally validated material Storage authorization policies:

`03_aula_storage_authorization.sql`

Ownership classification: SHARED.

Required preceding application migrations:

1. 20261202000500_aula_material_storage_integrity.sql
2. 20261202000600_aula_storage_authorization_helpers.sql
3. 20261202000700_aula_material_storage_lifecycle.sql

The script requires the expected historical Storage
policy inventory and bucket configuration.

It restricts historical global policies to course-materials
and establishes application-specific materials authorization.

No bucket configuration, shared Auth handler or Kuneo
schema modification is introduced.

Local application: PASS.

Combined G3-F3 validation: 169/169 PASS.

Remote deployment: PENDING.

The script must not be automatically executed against
the remote project.

Remote deployment requires renewed preflight verification,
application compatibility, shared dependency review
and explicit authorization.

See [Storage authorization](../../docs/database/STORAGE_AUTHORIZATION.md).

## G3-F4 — Public-schema default privilege remediation

The incremental shared infrastructure script [04_public_default_privileges.sql](04_public_default_privileges.sql) restricts explicit anonymous and authenticated default grants for objects created by postgres in the public schema.

The affected object categories are tables, sequences and functions.

The script preserves:

- Existing relation privileges.
- Existing function privileges.
- Unrelated default privilege entries.
- Existing shared authentication infrastructure.
- Default privileges associated with other object creators.
- Default privileges in unrelated schemas.

The script was successfully applied to the isolated validation database after the G3-F4 application relation and function privilege migrations.

Independent future-object validation completed 13/13 scenarios.

Residual global PUBLIC execution for newly created functions remains documented and requires explicit function privilege revocation in future application migrations.

This script is not an ordinary application migration.

Remote execution remains pending explicit authorization and coordinated Aula Nativa and Kuneo compatibility review.

See [Database privilege authorization](../../docs/database/DATABASE_PRIVILEGES.md) for the complete contract and validation limitations.