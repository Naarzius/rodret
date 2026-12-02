-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.ik_arsavslut (
  ar integer NOT NULL PRIMARY KEY,
  analys_text text,
  analys_skapad_at timestamp with time zone,
  analys_skapad_av uuid REFERENCES auth.users(id),
  godkand_at timestamp with time zone,
  godkand_av uuid REFERENCES auth.users(id),
  godkand_av_namn text,
  godkand_kommentar text,
  atgarder_overforda_at timestamp with time zone,
  atgarder_overforda_antal integer,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ik_arsavslut TO authenticated;

GRANT ALL ON public.ik_arsavslut TO service_role;

ALTER TABLE public.ik_arsavslut ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade kan lasa arsavslut"
  ON public.ik_arsavslut FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin och internkontrollansvarig kan skapa arsavslut"
  ON public.ik_arsavslut FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'internkontroll_ansvarig'));

CREATE POLICY "Admin och internkontrollansvarig kan andra arsavslut"
  ON public.ik_arsavslut FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'internkontroll_ansvarig'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'internkontroll_ansvarig'));

CREATE POLICY "Admin kan radera arsavslut"
  ON public.ik_arsavslut FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_ik_arsavslut_updated
  BEFORE UPDATE ON public.ik_arsavslut
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
