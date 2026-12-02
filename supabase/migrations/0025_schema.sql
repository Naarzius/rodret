-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY "rapporter läs" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'rapporter');

CREATE POLICY "rapporter ladda upp" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'rapporter' AND owner = auth.uid());

CREATE POLICY "rapporter radera egen" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'rapporter' AND (owner = auth.uid() OR public.has_role(auth.uid(), 'admin')));
