-- ISOLATED VALIDATION ONLY. Never execute against the existing shared project.
-- Deliberately reproduces insecure historical policies. Synthetic data only.
BEGIN;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects') THEN
        RAISE EXCEPTION 'Existing Storage policies; stop and inspect';
    END IF;
END;
$$;
CREATE POLICY "Allow read access" ON storage.objects AS PERMISSIVE FOR SELECT TO PUBLIC USING (true);
CREATE POLICY "Allow teachers to upload" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (auth.role() = 'authenticated'::text);
CREATE POLICY "Authenticated users can read materials" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (bucket_id = 'materials'::text);
CREATE POLICY "Authenticated users can upload materials" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (bucket_id = 'materials'::text);
COMMIT;
