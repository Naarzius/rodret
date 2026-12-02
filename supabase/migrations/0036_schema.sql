-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY "kontroll_bilagor_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'kontroll-bilagor');

CREATE POLICY "kontroll_bilagor_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'kontroll-bilagor');

CREATE POLICY "kontroll_bilagor_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'kontroll-bilagor');
