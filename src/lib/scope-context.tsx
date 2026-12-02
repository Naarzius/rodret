import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchOrganisationsenheter, type Organisationsenhet } from "@/lib/data";
import { usePermissions } from "@/hooks/use-permissions";
import { useAuth } from "@/hooks/use-auth";
import { initialScope, isNewScopeLogin, type ScopeValue } from "@/lib/scope-start";
export type { ScopeValue } from "@/lib/scope-start";

/**
 * Global scope-väljare för hela appen.
 * - Läsning följer enhetstillhörighet och uttrycklig utökad läsbehörighet.
 * - Redigering följer respektive moduls behörighet, aldrig själva enhetsvalet.
 * - En vald enhet inkluderar alltid alla underliggande enheter i trädet.
 * - "ORG" = hela organisationen.
 */

type ScopeContextValue = {
  scope: ScopeValue;
  setScope: (s: ScopeValue) => void;
  /** Alla enhets-id som ligger inom vald scope (rekursivt neråt). */
  scopedEnhetIds: Set<string>;
  /** Etikett för vald scope, t.ex. "Hela organisationen" eller "Kundservice". */
  scopeLabel: string;
  /** Kan användaren redigera på just denna enhet? */
  canEdit: (enhetId: string | null | undefined) => boolean;
  /** True när scopet ligger helt utanför användarens redigeringsbehörighet. */
  isReadOnly: boolean;
  /** Alla organisationsenheter (för väljaren och andra konsumenter). */
  orgs: Organisationsenhet[];
  loading: boolean;
};

const ScopeContext = createContext<ScopeContextValue | null>(null);

const STORAGE_PREFIX = "rodret.scope";

function storageKey(userId?: string | null) {
  return userId ? `${STORAGE_PREFIX}.${userId}` : STORAGE_PREFIX;
}

function readStored(userId?: string | null): ScopeValue | null {
  try {
    const raw = sessionStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p?.mode === "org") return { mode: "org" };
    if (p?.mode === "enhet" && typeof p.enhetId === "string") return { mode: "enhet", enhetId: p.enhetId };
    return null;
  } catch {
    return null;
  }
}


/** Bygg map: parentId -> childIds för snabb underträd-traversal. */
function buildChildMap(orgs: Organisationsenhet[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const o of orgs) {
    if (o.parent_id) {
      const arr = m.get(o.parent_id) ?? [];
      arr.push(o.id);
      m.set(o.parent_id, arr);
    }
  }
  return m;
}

/** Returnera set med alla ättlings-id (inklusive rooten själv). */
function collectSubtree(rootId: string, childMap: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop();
    if (!id) continue;
    if (out.has(id)) continue;
    out.add(id);
    const kids = childMap.get(id);
    if (kids) stack.push(...kids);
  }
  return out;
}

export function ScopeProvider({ children }: { children: ReactNode }) {
  const perm = usePermissions();
  const { user } = useAuth();
  const loginIdentity = user ? `${user.id}:${user.last_sign_in_at ?? "session"}` : null;
  // Håller koll på vilken (effektiv) användare defaultscopet räknades ut för,
  // så att "Visa som" landar på den personens egen enhet.
  const initializedForUserRef = useRef<string | null>(null);
  const orgsQuery = useQuery({
    queryKey: ["organisationsenhet"],
    queryFn: fetchOrganisationsenheter,
  });
  const allaOrgs = orgsQuery.data ?? [];
  // Medarbetare utan utökad läsbehörighet ser bara sin egen gren.
  const begransad = !perm.loading && !perm.serHelaObo;
  const orgs = useMemo(() => {
    if (!begransad) return allaOrgs;
    const tillatna = allaOrgs.filter((o) => perm.accessibleEnhetIds.has(o.id));
    const ids = new Set(tillatna.map((o) => o.id));
    return tillatna.map((o) => (o.parent_id && !ids.has(o.parent_id) ? { ...o, parent_id: null } : o));
  }, [allaOrgs, begransad, perm.accessibleEnhetIds]);

  const [scope, setScopeState] = useState<ScopeValue>({ mode: "org" });

  /**
   * Vid ny inloggning: börja på den egna verksamheten, oavsett systemroll.
   * - Visa som börjar alltid på personens egen enhet.
   * - Navigering och omladdning inom samma inloggning behåller sparat val.
   * - Chef med behörighet -> sin högsta egna enhet (översta nivån hen äger).
   * - Admin/granskare utan egen enhet -> Hela organisationen.
   */
  useEffect(() => {
    if (perm.loading || orgs.length === 0 || !perm.userId || !loginIdentity) return;
    const initializationKey = `${perm.userId}:${perm.isImpersonating}:${loginIdentity}`;
    if (initializedForUserRef.current === initializationKey) return;
    initializedForUserRef.current = initializationKey;

    // Chefens "hem" = den egna enhet som ligger högst i trädet.
    const hem = perm.hemEnhetId ? orgs.find((o) => o.id === perm.hemEnhetId) : undefined;

    const stored = readStored(perm.userId);
    const giltigt = stored && (
        stored.mode === "org"
          ? perm.serHelaObo
          : orgs.some((o) => o.id === stored.enhetId) &&
            (perm.serHelaObo || perm.accessibleEnhetIds.has(stored.enhetId))
    );
    const loginKey = `${storageKey(perm.userId)}.login`;
    let newLogin = true;
    try {
      newLogin = isNewScopeLogin(loginIdentity, sessionStorage.getItem(loginKey));
    } catch { /* Without browser storage, start safely at home. */ }
    const next = initialScope(hem?.id, giltigt ? stored : null, perm.isImpersonating, newLogin);
    setScopeState(next);
    if (!perm.isImpersonating) {
      try {
        sessionStorage.setItem(loginKey, loginIdentity);
        sessionStorage.setItem(storageKey(perm.userId), JSON.stringify(next));
      } catch { /* Storage is optional; permissions are unchanged. */ }
    }
  }, [
    loginIdentity,
    perm.loading,
    perm.userId,
    perm.isImpersonating,
    perm.isAdmin,
    perm.isGranskare,
    perm.serHelaObo,
    perm.egnaEnhetIds,
    perm.hemEnhetId,
    perm.accessibleEnhetIds,
    orgs,
  ]);

  const setScope = useCallback((s: ScopeValue) => {
    setScopeState(s);
    try {
      if (!perm.isImpersonating) sessionStorage.setItem(storageKey(perm.userId), JSON.stringify(s));
    } catch {
      /* ignorera */
    }
  }, [perm.userId, perm.isImpersonating]);


  const childMap = useMemo(() => buildChildMap(orgs), [orgs]);
  const allIds = useMemo(() => new Set(orgs.map((o) => o.id)), [orgs]);
  const scopeReady = !perm.loading && !orgsQuery.isLoading && !!loginIdentity &&
    initializedForUserRef.current === `${perm.userId}:${perm.isImpersonating}:${loginIdentity}`;

  const scopedEnhetIds = useMemo(() => {
    if (!scopeReady) return new Set<string>();
    if (scope.mode === "org") return allIds;
    return collectSubtree(scope.enhetId, childMap);
  }, [scope, allIds, childMap, scopeReady]);

  const scopeLabel = useMemo(() => {
    if (scope.mode === "org") return "Hela organisationen";
    return orgs.find((o) => o.id === scope.enhetId)?.namn ?? "Enhet";
  }, [scope, orgs]);

  const canEdit = useMemo(() => {
    return (enhetId: string | null | undefined) => {
      if (!enhetId) return false;
      if (perm.isAdmin) return true;
      return perm.kanSkapaMalPaEnhet(enhetId) || perm.kanInternkontroll(enhetId);
    };
  }, [perm]);

  const isReadOnly = useMemo(() => {
    if (perm.isAdmin) return false;
    for (const id of scopedEnhetIds) {
      if (canEdit(id)) return false;
    }
    return true;
  }, [scopedEnhetIds, canEdit, perm.isAdmin]);

  const value = useMemo<ScopeContextValue>(() => ({
    scope,
    setScope,
    scopedEnhetIds,
    scopeLabel,
    canEdit,
    isReadOnly,
    orgs,
    loading: !scopeReady,
  }), [scope, setScope, scopedEnhetIds, scopeLabel, canEdit, isReadOnly, orgs, scopeReady]);

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

export function useScope(): ScopeContextValue {
  const ctx = useContext(ScopeContext);
  if (!ctx) throw new Error("useScope måste användas inom ScopeProvider");
  return ctx;
}
