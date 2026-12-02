import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Meny = { infalld: boolean; setInfalld: (v: boolean) => void };
const Ctx = createContext<Meny>({ infalld: false, setInfalld: () => {} });
const KEY = "rodret-meny-infalld";

export function MenyProvider({ children }: { children: ReactNode }) {
  const [infalld, setState] = useState(false);
  useEffect(() => { setState(localStorage.getItem(KEY) === "1"); }, []);
  const setInfalld = (v: boolean) => {
    setState(v);
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ }
  };
  return <Ctx.Provider value={{ infalld, setInfalld }}>{children}</Ctx.Provider>;
}

export const useMeny = () => useContext(Ctx);
