-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_do_kort_synka_kalla()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _typ text; _id uuid; _klar boolean;
BEGIN
  IF NEW.auto_nyckel IS NULL OR (NEW.klar_at IS NULL) = (OLD.klar_at IS NULL) THEN RETURN NEW; END IF;
  _typ := split_part(NEW.auto_nyckel, ':', 1);
  BEGIN _id := split_part(NEW.auto_nyckel, ':', 2)::uuid; EXCEPTION WHEN others THEN RETURN NEW; END;
  _klar := NEW.klar_at IS NOT NULL;
  BEGIN
    IF _typ = 'uppgift' THEN
      UPDATE public.mal_uppgift SET klar = _klar, klar_at = CASE WHEN _klar THEN now() ELSE NULL END
        WHERE id = _id AND klar IS DISTINCT FROM _klar;
    ELSIF _typ IN ('aktivitet_ansvarig','aktivitet_forsenad') THEN
      UPDATE public.aktivitet SET status = CASE WHEN _klar THEN 'klar'::aktivitet_status ELSE 'pagaende'::aktivitet_status END
        WHERE id = _id AND (status = 'klar') IS DISTINCT FROM _klar;
    END IF;
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS do_kort_synka_kalla ON public.do_kort;

CREATE TRIGGER do_kort_synka_kalla AFTER UPDATE OF klar_at ON public.do_kort
FOR EACH ROW EXECUTE FUNCTION public.tg_do_kort_synka_kalla();

CREATE OR REPLACE FUNCTION public.synka_kort_for_nycklar(_nycklar text[], _klar boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; _mal uuid;
BEGIN
  FOR r IN SELECT k.id, k.kolumn_id, kol.board_id FROM public.do_kort k JOIN public.do_kolumn kol ON kol.id = k.kolumn_id
           WHERE k.auto_nyckel = ANY(_nycklar) AND (k.klar_at IS NOT NULL) IS DISTINCT FROM _klar LOOP
    SELECT id INTO _mal FROM public.do_kolumn
      WHERE board_id IS NOT DISTINCT FROM r.board_id AND ar_klar = _klar
      ORDER BY sortering LIMIT 1;
    UPDATE public.do_kort SET klar_at = CASE WHEN _klar THEN now() ELSE NULL END,
      kolumn_id = COALESCE(_mal, kolumn_id)
      WHERE id = r.id;
  END LOOP;
END $$;

REVOKE EXECUTE ON FUNCTION public.synka_kort_for_nycklar(text[], boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.tg_aktivitet_synka_kort()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (NEW.status = 'klar') IS DISTINCT FROM (OLD.status = 'klar') THEN
    PERFORM public.synka_kort_for_nycklar(ARRAY['aktivitet_ansvarig:'||NEW.id, 'aktivitet_forsenad:'||NEW.id], NEW.status = 'klar');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS aktivitet_synka_kort ON public.aktivitet;

CREATE TRIGGER aktivitet_synka_kort AFTER UPDATE OF status ON public.aktivitet
FOR EACH ROW EXECUTE FUNCTION public.tg_aktivitet_synka_kort();

CREATE OR REPLACE FUNCTION public.tg_mal_uppgift_synka_kort()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.klar IS DISTINCT FROM OLD.klar THEN
    PERFORM public.synka_kort_for_nycklar(ARRAY['uppgift:'||NEW.id], NEW.klar);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS mal_uppgift_synka_kort ON public.mal_uppgift;

CREATE TRIGGER mal_uppgift_synka_kort AFTER UPDATE OF klar ON public.mal_uppgift
FOR EACH ROW EXECUTE FUNCTION public.tg_mal_uppgift_synka_kort();
