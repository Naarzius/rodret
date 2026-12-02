-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.synka_team_kort_for_aktivitet(_aktivitet_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a record; _enhet uuid; _board uuid; _kol uuid; _klarkol uuid; _agare uuid; _nyckel text; _kort record;
BEGIN
  SELECT ak.*, m.enhet_id AS m_enhet, m.titel AS m_titel, m.skapad_av AS m_skapad
    INTO a FROM aktivitet ak JOIN verksamhetsmal m ON m.id = ak.mal_id WHERE ak.id = _aktivitet_id;
  IF NOT FOUND THEN RETURN; END IF;
  _nyckel := 'team_aktivitet:' || a.id;
  SELECT * INTO _kort FROM do_kort WHERE auto_nyckel = _nyckel LIMIT 1;

  IF a.ansvarig_user_id IS NULL THEN
    IF _kort.id IS NOT NULL AND _kort.klar_at IS NULL THEN DELETE FROM do_kort WHERE id = _kort.id; END IF;
    RETURN;
  END IF;

  IF _kort.id IS NOT NULL THEN
    UPDATE do_kort SET titel = 'Aktivitet: ' || a.titel, deadline = a.deadline,
      tilldelad_user_id = a.ansvarig_user_id, updated_at = now()
      WHERE id = _kort.id;
    RETURN;
  END IF;

  _enhet := a.m_enhet;
  _agare := COALESCE(auth.uid(), a.m_skapad, a.ansvarig_user_id);
  SELECT id INTO _board FROM do_board WHERE enhet_id = _enhet AND hela_teamet
    ORDER BY sortering, created_at LIMIT 1;
  IF _board IS NULL THEN
    INSERT INTO do_board (user_id, namn, enhet_id, hela_teamet, sortering, ar_standard)
      VALUES (_agare, 'Teamets do-board', _enhet, true, 0, false) RETURNING id INTO _board;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM do_kolumn WHERE board_id = _board) THEN
    INSERT INTO do_kolumn (user_id, board_id, namn, sortering, ar_klar) VALUES
      (_agare, _board, 'Att göra', 0, false), (_agare, _board, 'Pågående', 1, false), (_agare, _board, 'Klart', 2, true);
  END IF;
  SELECT id INTO _kol FROM do_kolumn WHERE board_id = _board AND NOT ar_klar ORDER BY sortering LIMIT 1;
  SELECT id INTO _klarkol FROM do_kolumn WHERE board_id = _board AND ar_klar ORDER BY sortering LIMIT 1;

  INSERT INTO do_kort (user_id, kolumn_id, titel, beskrivning, deadline, sortering, kalla, auto_nyckel,
                       lank_typ, lank_id, tilldelad_user_id, klar_at)
  VALUES (_agare,
    CASE WHEN a.status = 'klar' THEN COALESCE(_klarkol, _kol) ELSE _kol END,
    'Aktivitet: ' || a.titel, 'Tillhör målet "' || a.m_titel || '".', a.deadline,
    COALESCE((SELECT max(sortering) + 1 FROM do_kort WHERE kolumn_id = _kol), 0),
    'auto', _nyckel, 'mal', a.mal_id, a.ansvarig_user_id,
    CASE WHEN a.status = 'klar' THEN now() ELSE NULL END);
END $$;

CREATE OR REPLACE FUNCTION public.tg_aktivitet_team_kort() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.ansvarig_user_id IS DISTINCT FROM OLD.ansvarig_user_id
     OR NEW.titel IS DISTINCT FROM OLD.titel OR NEW.deadline IS DISTINCT FROM OLD.deadline THEN
    BEGIN PERFORM public.synka_team_kort_for_aktivitet(NEW.id); EXCEPTION WHEN others THEN NULL; END;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS aktivitet_team_kort ON public.aktivitet;

CREATE TRIGGER aktivitet_team_kort AFTER INSERT OR UPDATE ON public.aktivitet
  FOR EACH ROW EXECUTE FUNCTION public.tg_aktivitet_team_kort();

CREATE OR REPLACE FUNCTION public.tg_aktivitet_synka_kort() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (NEW.status = 'klar') IS DISTINCT FROM (OLD.status = 'klar') THEN
    PERFORM public.synka_kort_for_nycklar(ARRAY['aktivitet_ansvarig:'||NEW.id, 'aktivitet_forsenad:'||NEW.id, 'team_aktivitet:'||NEW.id], NEW.status = 'klar');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.tg_do_kort_synka_kalla() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    ELSIF _typ IN ('aktivitet_ansvarig','aktivitet_forsenad','team_aktivitet') THEN
      UPDATE public.aktivitet SET status = CASE WHEN _klar THEN 'klar'::aktivitet_status ELSE 'pagaende'::aktivitet_status END
        WHERE id = _id AND (status = 'klar') IS DISTINCT FROM _klar;
    END IF;
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NEW;
END $$;
