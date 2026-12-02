-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS "rapporter läs" ON storage.objects;

CREATE POLICY "rapporter läs" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'rapporter' AND EXISTS (
  SELECT 1 FROM public.rapport_arkiv ra
  WHERE ra.file_path = storage.objects.name
    AND (ra.enhet_id IS NULL OR ra.skapad_av = (select auth.uid()) OR public.kan_se_enhet((select auth.uid()), ra.enhet_id))
));
