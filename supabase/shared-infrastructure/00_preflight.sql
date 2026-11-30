-- Read-only inventory; run in the isolated environment before baseline.
SELECT current_setting('server_version') AS server_version, current_database() AS database_name;
SELECT e.extname, e.extversion, n.nspname AS schema_name FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace ORDER BY e.extname;
SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname IN ('postgres','anon','authenticated','service_role','supabase_auth_admin','supabase_storage_admin');
SELECT to_regclass('auth.users') AS auth_users, to_regclass('storage.buckets') AS buckets, to_regclass('storage.objects') AS objects;
SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','kuneo') AND c.relkind IN ('r','p','v','m') ORDER BY 1,2;
