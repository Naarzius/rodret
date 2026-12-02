-- Sanitized schema-only migration; no organization seed data.
CREATE UNIQUE INDEX IF NOT EXISTS do_board_en_standard_per_user ON public.do_board (user_id) WHERE ar_standard AND enhet_id IS NULL;

CREATE OR REPLACE FUNCTION public.sakerstall_team_board(_enhet_id uuid, _agare uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _board uuid;
BEGIN
  SELECT id INTO _board FROM do_board WHERE enhet_id = _enhet_id AND hela_teamet ORDER BY sortering, created_at LIMIT 1;
  IF _board IS NULL THEN
    INSERT INTO do_board (user_id, namn, enhet_id, hela_teamet, sortering, ar_standard)
      VALUES (_agare, 'Teamets do-board', _enhet_id, true, 0, false) RETURNING id INTO _board;
    INSERT INTO do_kolumn (user_id, board_id, namn, sortering, ar_klar) VALUES
      (_agare, _board, 'Att göra', 0, false), (_agare, _board, 'Pågående', 1, false), (_agare, _board, 'Klart', 2, true);
  END IF;
  RETURN _board;
END $$;

REVOKE EXECUTE ON FUNCTION public.sakerstall_team_board(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.tg_chef_team_board()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.roll IN ('enhetschef','vice_chef') THEN
    PERFORM public.sakerstall_team_board(NEW.enhet_id, NEW.user_id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS chef_team_board ON public.enhet_behorighet;

CREATE TRIGGER chef_team_board AFTER INSERT OR UPDATE OF roll ON public.enhet_behorighet
FOR EACH ROW EXECUTE FUNCTION public.tg_chef_team_board();
