# Shared infrastructure baseline — G3-E2-E

Only for a disposable, isolated Supabase instance with synthetic data. Never run these scripts against the existing remote project. They are intentionally outside migrations/. No automatic execution.

1. Run 00_preflight.sql. Require PostgreSQL >=17, Supabase roles and managed Auth/Storage tables, pgvector 0.8.0 in public. Observed extensions: pgcrypto 1.3 and uuid-ossp 1.1 in extensions; pg_stat_statements 1.11 in extensions; plpgsql 1.0 in pg_catalog; supabase_vault 0.3.1 in vault. Do not relocate or upgrade shared extensions automatically. Check actual compatibility before applying migrations.
2. Apply the six Aula migrations only after preflight approval.
3. Run 01_shared_auth.sql only on a clean isolated instance with sufficient privileges to create a trigger on auth.users. Existing objects cause failure rather than replacement. If permissions fail, stop; do not change managed ownership.
4. Create empty buckets through Storage dashboard/API: materials (private), course-materials (public), both with no bucket-specific size or MIME restriction. The second is a synthetic compatibility fixture, not an ownership claim. Do not copy any of the remote 33 or 203 objects.
5. Run 02_shared_storage_policies.sql only in isolation with synthetic data. It deliberately reproduces insecure policies for comparison. Existing policies cause failure. Do not expose this instance publicly.

Managed Storage ACLs, schema ACLs and default ACLs are not altered; compare them in G3-E3. Kuneo objects are not recreated. No production migration history changes. Runtime validation pending.
