import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { installeraLoggContext } from "./handelselogg-context";

/**
 * "Visa som" – admin kan se verktyget exakt som en annan användare ser det.
 *
 * Läget är rent visuellt/behörighetsmässigt: alla behörighetsberäkningar
 * (roller, enheter, låsta vyer, scope) görs för den valda användaren.
 * Skrivningar går fortfarande via den inloggade admin-sessionen, så
 * använd läget för felsökning – inte för att arbeta i någon annans namn.
 */

export type ViewAsUser = {
  userId: string;
  namn: string | null;
  epost: string | null;
};

type ImpersonationContextValue = {
  viewAs: ViewAsUser | null;
  isImpersonating: boolean;
  startImpersonation: (user: ViewAsUser) => void;
  stopImpersonation: () => void;
};

const ImpersonationContext = createContext<ImpersonationContextValue>({
  viewAs: null,
  isImpersonating: false,
  startImpersonation: () => {},
  stopImpersonation: () => {},
});

const STORAGE_KEY = "rodret.viewAs";

function readStored(): ViewAsUser | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && typeof p.userId === "string") {
      return { userId: p.userId, namn: p.namn ?? null, epost: p.epost ?? null };
    }
    return null;
  } catch {
    return null;
  }
}

export function ImpersonationProvider({ children }: { children: ReactNode }) {
  const [viewAs, setViewAs] = useState<ViewAsUser | null>(null);

  // sessionStorage läses efter mount (inte under SSR/hydrering).
  useEffect(() => {
    const stored = readStored();
    if (stored) setViewAs(stored);
    return installeraLoggContext(() => readStored()?.userId ?? null);
  }, []);

  const startImpersonation = useCallback((user: ViewAsUser) => {
    setViewAs(user);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } catch {
      /* ignorera */
    }
  }, []);

  const stopImpersonation = useCallback(() => {
    setViewAs(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignorera */
    }
  }, []);

  const value = useMemo<ImpersonationContextValue>(
    () => ({
      viewAs,
      isImpersonating: !!viewAs,
      startImpersonation,
      stopImpersonation,
    }),
    [viewAs, startImpersonation, stopImpersonation],
  );

  return <ImpersonationContext.Provider value={value}>{children}</ImpersonationContext.Provider>;
}

export function useImpersonation(): ImpersonationContextValue {
  return useContext(ImpersonationContext);
}
