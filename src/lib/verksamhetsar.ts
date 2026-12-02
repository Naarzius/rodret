import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ArStatus = "planering" | "aktiv" | "stangt";

export type Verksamhetsar = {
  ar: number;
  status: ArStatus;
  stangd_at: string | null;
  stangd_av: string | null;
  oppnad_at: string | null;
  oppnad_av: string | null;
  anteckning: string | null;
  created_at: string;
  updated_at: string;
};

export const AR_STATUS_LABEL: Record<ArStatus, string> = {
  planering: "Planering",
  aktiv: "Aktivt",
  stangt: "Stängt",
};

export const AR_STATUS_BESKRIVNING: Record<ArStatus, string> = {
  planering: "Året är öppnat för att registrera mål — ingen uppföljning sker ännu.",
  aktiv: "Normalt läge. Uppföljning, klarmarkering och inlämning pågår.",
  stangt: "Skrivskyddat. Endast administratörer kan rätta i efterhand.",
};

export const AR_STATUS_STIL: Record<ArStatus, string> = {
  planering: "border-brand-teal/40 bg-brand-teal/10 text-brand-teal",
  aktiv: "border-brand-green/40 bg-brand-green/10 text-brand-green",
  stangt: "border-border bg-muted text-muted-foreground",
};

/** Reservlista om registret ännu är tomt. */
const FALLBACK_AR = [2025, 2026, 2027];

export async function fetchVerksamhetsar(): Promise<Verksamhetsar[]> {
  const { data, error } = await supabase
    .from("verksamhetsar")
    .select("*")
    .order("ar", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Verksamhetsar[];
}

/** Alla registrerade år med status. */
export function useVerksamhetsar() {
  return useQuery({
    queryKey: ["verksamhetsar"],
    queryFn: fetchVerksamhetsar,
    staleTime: 5 * 60_000,
  });
}

/**
 * Datadriven ersättare för den gamla hårdkodade årslistan.
 * Returnerar åren i registret, eller reservlistan innan registret fyllts.
 */
export function useArAlternativ(): number[] {
  const q = useVerksamhetsar();
  const ar = (q.data ?? []).map((v) => v.ar);
  return ar.length > 0 ? ar : FALLBACK_AR;
}

/** Slår upp status per år. */
export function useArStatusMap(): Record<number, ArStatus> {
  const q = useVerksamhetsar();
  const map: Record<number, ArStatus> = {};
  for (const v of q.data ?? []) map[v.ar] = v.status;
  return map;
}

/** Sant när året är stängt (och därmed skrivskyddat för icke-admin). */
export function useArStangt(ar: number): boolean {
  return useArStatusMap()[ar] === "stangt";
}

export function arEtikett(ar: number, status?: ArStatus): string {
  if (status === "stangt") return `${ar} (stängt)`;
  if (status === "planering") return `${ar} (planering)`;
  return String(ar);
}

/** Det aktiva verksamhetsåret (senaste med status "aktiv"), annars innevarande år. */
export function useAktivtAr(): number {
  const q = useVerksamhetsar();
  const aktiva = (q.data ?? []).filter((v) => v.status === "aktiv").map((v) => v.ar);
  return aktiva.length > 0 ? Math.max(...aktiva) : new Date().getFullYear();
}

/** Valt år på en sida – börjar på det aktiva verksamhetsåret tills användaren väljer annat. */
export function useValtAr(): [number, (ar: number) => void] {
  const aktivt = useAktivtAr();
  const [val, setVal] = useState<number | null>(null);
  return [val ?? aktivt, setVal];
}
