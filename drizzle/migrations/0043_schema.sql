-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.roll_namn(_r text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _r WHEN 'chef' THEN 'enhetschef' WHEN 'vice_chef' THEN 'vice chef'
    WHEN 'redigerare' THEN 'redigerare' WHEN 'medarbetare' THEN 'redigerare' WHEN 'lasare' THEN 'läsare' ELSE _r END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_enhet_behorighet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _enhet text; _extra text[] := '{}'; _u uuid;
BEGIN
  _u := COALESCE(NEW.user_id, OLD.user_id);
  IF _u = auth.uid() THEN RETURN COALESCE(NEW, OLD); END IF;
  SELECT namn INTO _enhet FROM organisationsenhet WHERE id = COALESCE(NEW.enhet_id, OLD.enhet_id);
  IF TG_OP = 'INSERT' THEN
    INSERT INTO notifikation (user_id, typ, titel, meddelande) VALUES (_u, 'behorighet_tillagd',
      'Du har lagts till på ' || _enhet,
      'Du har fått rollen ' || roll_namn(NEW.roll) || ' på ' || _enhet || ' i Rodret.'
      || CASE WHEN NEW.huvudansvarig THEN ' Du är ansvarig chef för enheten.' ELSE '' END);
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO notifikation (user_id, typ, titel, meddelande) VALUES (_u, 'behorighet_borttagen',
      'Du har tagits bort från ' || _enhet, 'Din behörighet på ' || _enhet || ' i Rodret har tagits bort.');
  ELSE
    IF NEW.roll IS DISTINCT FROM OLD.roll THEN
      _extra := _extra || ('ny roll: ' || roll_namn(NEW.roll)); END IF;
    IF NEW.huvudansvarig IS DISTINCT FROM OLD.huvudansvarig THEN
      _extra := _extra || CASE WHEN NEW.huvudansvarig THEN 'du är nu ansvarig chef' ELSE 'du är inte längre ansvarig chef' END; END IF;
    IF NEW.kan_redigera_mal IS DISTINCT FROM OLD.kan_redigera_mal THEN
      _extra := _extra || CASE WHEN NEW.kan_redigera_mal THEN 'du får registrera och redigera mål' ELSE 'du får inte längre redigera mål' END; END IF;
    IF NEW.kan_internkontroll IS DISTINCT FROM OLD.kan_internkontroll THEN
      _extra := _extra || CASE WHEN NEW.kan_internkontroll THEN 'du får arbeta med internkontroll' ELSE 'du har inte längre internkontroll' END; END IF;
    IF NEW.kan_se_hela_org IS DISTINCT FROM OLD.kan_se_hela_org THEN
      _extra := _extra || CASE WHEN NEW.kan_se_hela_org THEN 'du får se hela Organisationen' ELSE 'du ser nu bara din egen enhet' END; END IF;
    IF NEW.enhet_id IS DISTINCT FROM OLD.enhet_id THEN
      _extra := _extra || ('du har flyttats till ' || _enhet); END IF;
    IF array_length(_extra, 1) IS NULL THEN RETURN NEW; END IF;
    INSERT INTO notifikation (user_id, typ, titel, meddelande) VALUES (_u, 'behorighet_andrad',
      'Din behörighet har ändrats', _enhet || ': ' || array_to_string(_extra, ', ') || '.');
  END IF;
  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN others THEN RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS notis_enhet_behorighet ON public.enhet_behorighet;

CREATE TRIGGER notis_enhet_behorighet AFTER INSERT OR UPDATE OR DELETE ON public.enhet_behorighet
  FOR EACH ROW EXECUTE FUNCTION public.tg_notis_enhet_behorighet();

CREATE OR REPLACE FUNCTION public.tg_notis_systemroll() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _r record; _namn text;
BEGIN
  _r := COALESCE(NEW, OLD);
  IF _r.user_id = auth.uid() THEN RETURN _r; END IF;
  _namn := CASE _r.role::text WHEN 'admin' THEN 'administratör' WHEN 'controller' THEN 'controller'
    WHEN 'ledning' THEN 'ledning' WHEN 'internkontroll_ansvarig' THEN 'internkontrollansvarig'
    WHEN 'hallbarhet_ansvarig' THEN 'hållbarhetsansvarig' ELSE _r.role::text END;
  INSERT INTO notifikation (user_id, typ, titel, meddelande) VALUES (_r.user_id, 'behorighet_andrad',
    CASE WHEN TG_OP = 'INSERT' THEN 'Du har fått utökad behörighet' ELSE 'Din behörighet har ändrats' END,
    CASE WHEN TG_OP = 'INSERT' THEN 'Du har fått rollen ' || _namn || ' i Rodret.' ELSE 'Rollen ' || _namn || ' har tagits bort.' END);
  RETURN _r;
EXCEPTION WHEN others THEN RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS notis_systemroll ON public.user_roles;

CREATE TRIGGER notis_systemroll AFTER INSERT OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.tg_notis_systemroll();

CREATE OR REPLACE FUNCTION public.tg_notis_aktivitet_ansvarig() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.ansvarig_user_id IS NULL OR NEW.ansvarig_user_id = auth.uid() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.ansvarig_user_id IS NOT DISTINCT FROM OLD.ansvarig_user_id THEN RETURN NEW; END IF;
  INSERT INTO notifikation (user_id, typ, titel, meddelande, mal_id) VALUES (NEW.ansvarig_user_id, 'aktivitet_tilldelad',
    'Du är ansvarig för en aktivitet', NEW.titel || COALESCE(' — deadline ' || NEW.deadline::text, ''), NEW.mal_id);
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS notis_aktivitet_ansvarig ON public.aktivitet;

CREATE TRIGGER notis_aktivitet_ansvarig AFTER INSERT OR UPDATE ON public.aktivitet
  FOR EACH ROW EXECUTE FUNCTION public.tg_notis_aktivitet_ansvarig();

CREATE OR REPLACE FUNCTION public.tg_notis_uppgift_ansvarig() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.ansvarig_user_id IS NULL OR NEW.ansvarig_user_id = auth.uid() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.ansvarig_user_id IS NOT DISTINCT FROM OLD.ansvarig_user_id THEN RETURN NEW; END IF;
  INSERT INTO notifikation (user_id, typ, titel, meddelande, mal_id) VALUES (NEW.ansvarig_user_id, 'uppgift_tilldelad',
    'Du har fått en uppgift', NEW.text || COALESCE(' — deadline ' || NEW.deadline::text, ''), NEW.mal_id);
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS notis_uppgift_ansvarig ON public.mal_uppgift;

CREATE TRIGGER notis_uppgift_ansvarig AFTER INSERT OR UPDATE ON public.mal_uppgift
  FOR EACH ROW EXECUTE FUNCTION public.tg_notis_uppgift_ansvarig();

CREATE OR REPLACE FUNCTION public.tg_notis_mal_ansvarig() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t text;
BEGIN
  IF NEW.user_id = auth.uid() THEN RETURN NEW; END IF;
  SELECT titel INTO _t FROM verksamhetsmal WHERE id = NEW.mal_id;
  INSERT INTO notifikation (user_id, typ, titel, meddelande, mal_id) VALUES (NEW.user_id, 'mal_ansvarig',
    'Du är ansvarig för ett mål', _t, NEW.mal_id);
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS notis_mal_ansvarig ON public.mal_ansvarig;

CREATE TRIGGER notis_mal_ansvarig AFTER INSERT ON public.mal_ansvarig
  FOR EACH ROW EXECUTE FUNCTION public.tg_notis_mal_ansvarig();
