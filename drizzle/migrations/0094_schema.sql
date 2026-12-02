-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS kontroll_bilagor_read ON storage.objects;

CREATE POLICY kontroll_bilagor_read ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'kontroll-bilagor' AND public.ik_kan_se_km(auth.uid(), public.mapp_uuid((storage.foldername(name))[1])));
