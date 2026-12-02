import { useCallback, useEffect, useId, useRef } from "react";
import { useRouter } from "@tanstack/react-router";

const NYCKEL = "rodretSteg";

function stegI(state: unknown): string[] {
  const v = (state as Record<string, unknown> | null | undefined)?.[NYCKEL];
  return Array.isArray(v) ? (v as string[]) : [];
}

/**
 * Gör ett steg inne på en sida (t.ex. ett valt mål i en lista) till ett eget
 * steg i webbläsarens historik, så att Tillbaka bara backar just det steget.
 * Returnerar en funktion som stänger steget via historiken.
 */
export function useStegHistorik(aktiv: boolean, stang: () => void) {
  const router = useRouter();
  const id = useId();
  const pushad = useRef(false);
  const stangRef = useRef(stang);
  stangRef.current = stang;

  useEffect(() => {
    if (aktiv && !pushad.current) {
      const loc = router.history.location;
      const steg = [...stegI(loc.state), id];
      router.history.push(loc.href, { ...(loc.state as object), [NYCKEL]: steg } as never);
      pushad.current = true;
    }
  }, [aktiv, id, router]);

  useEffect(() => {
    return router.history.subscribe(() => {
      if (pushad.current && !stegI(router.history.location.state).includes(id)) {
        pushad.current = false;
        stangRef.current();
      }
    });
  }, [id, router]);

  // Lämnar sidan: inget mer att göra, historikposten blir kvar som vanligt.
  useEffect(() => () => { pushad.current = false; }, []);

  return useCallback(() => {
    if (pushad.current) router.history.back();
    else stangRef.current();
  }, [router]);
}
