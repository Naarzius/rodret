-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.mapp_uuid(_t text) RETURNS uuid LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN RETURN _t::uuid; EXCEPTION WHEN others THEN RETURN NULL; END $$;

CREATE OR REPLACE FUNCTION public.km_enhet(_km_id uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.enhet_id FROM public.kontrollmoment k JOIN public.risk r ON r.id = k.risk_id JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE k.id = _km_id
$$;

DROP POLICY IF EXISTS "insert mal_historik" ON public.mal_historik;

CREATE POLICY "insert mal_historik" ON public.mal_historik FOR INSERT TO authenticated
WITH CHECK (public.has_enhet_access(auth.uid(), public.mal_enhet(mal_id)) OR public.is_granskare(auth.uid()));

DROP POLICY IF EXISTS "auth write mal_process" ON public.mal_process;

CREATE POLICY "auth write mal_process" ON public.mal_process FOR INSERT TO authenticated
WITH CHECK (public.kan_redigera_mal(auth.uid(), public.mal_enhet(mal_id)) OR public.is_granskare(auth.uid()));

DROP POLICY IF EXISTS "auth delete mal_process" ON public.mal_process;

CREATE POLICY "auth delete mal_process" ON public.mal_process FOR DELETE TO authenticated
USING (public.kan_redigera_mal(auth.uid(), public.mal_enhet(mal_id)) OR public.is_granskare(auth.uid()));

DROP POLICY IF EXISTS "system insert notifikation" ON public.notifikation;

CREATE POLICY "system insert notifikation" ON public.notifikation FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() OR public.is_granskare(auth.uid()) OR public.has_role(auth.uid(),'admin')
  OR EXISTS (SELECT 1 FROM public.enhet_behorighet a JOIN public.enhet_behorighet b ON a.enhet_id = b.enhet_id
             WHERE a.user_id = auth.uid() AND b.user_id = notifikation.user_id)
);

DROP POLICY IF EXISTS "auth read mal-bilagor" ON storage.objects;

DROP POLICY IF EXISTS "auth upload mal-bilagor" ON storage.objects;

DROP POLICY IF EXISTS "auth delete mal-bilagor own" ON storage.objects;

CREATE POLICY "auth read mal-bilagor" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'mal-bilagor' AND (public.has_enhet_access(auth.uid(), public.mal_enhet(public.mapp_uuid((storage.foldername(name))[1]))) OR public.is_granskare(auth.uid()) OR public.has_role(auth.uid(),'admin')));

CREATE POLICY "auth upload mal-bilagor" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'mal-bilagor' AND owner = auth.uid() AND (public.has_enhet_access(auth.uid(), public.mal_enhet(public.mapp_uuid((storage.foldername(name))[1]))) OR public.is_granskare(auth.uid())));

CREATE POLICY "auth delete mal-bilagor own" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'mal-bilagor' AND (owner = auth.uid() OR public.has_role(auth.uid(),'admin')));

DROP POLICY IF EXISTS "kontroll_bilagor_read" ON storage.objects;

DROP POLICY IF EXISTS "kontroll_bilagor_insert" ON storage.objects;

DROP POLICY IF EXISTS "kontroll_bilagor_delete" ON storage.objects;

CREATE POLICY "kontroll_bilagor_read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'kontroll-bilagor' AND (public.has_enhet_access(auth.uid(), public.km_enhet(public.mapp_uuid((storage.foldername(name))[1]))) OR public.kan_internkontroll(auth.uid(), public.km_enhet(public.mapp_uuid((storage.foldername(name))[1]))) OR public.has_role(auth.uid(),'admin')));

CREATE POLICY "kontroll_bilagor_insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'kontroll-bilagor' AND owner = auth.uid() AND (public.has_enhet_access(auth.uid(), public.km_enhet(public.mapp_uuid((storage.foldername(name))[1]))) OR public.kan_internkontroll(auth.uid(), public.km_enhet(public.mapp_uuid((storage.foldername(name))[1])))));

CREATE POLICY "kontroll_bilagor_delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'kontroll-bilagor' AND (owner = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.kan_internkontroll(auth.uid(), public.km_enhet(public.mapp_uuid((storage.foldername(name))[1])))));

DROP POLICY IF EXISTS "rapporter läs" ON storage.objects;

CREATE POLICY "rapporter läs" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'rapporter' AND EXISTS (SELECT 1 FROM public.rapport_arkiv ra WHERE ra.file_path = storage.objects.name));
