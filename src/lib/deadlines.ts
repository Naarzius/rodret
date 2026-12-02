import { supabase } from "@/integrations/supabase/client";

export type DeadlineTyp =
  | "budget"
  | "prognos_t1"
  | "prognos_t2"
  | "prognos_t3"
  | "bokslut"
  | "intern_kontroll"
;

export type PeriodDeadline = {
  id: string;
  typ: DeadlineTyp;
  ar: number;
  deadline: string; // ISO date (YYYY-MM-DD)
  etikett: string | null;
  beskrivning: string | null;
  created_at: string;
  updated_at: string;
  skapad_av: string | null;
};

export const DEADLINE_ORDNING: DeadlineTyp[] = [
  "budget",
  "prognos_t1",
  "prognos_t2",
  "prognos_t3",
  "bokslut",
  "intern_kontroll",
];

export const DEADLINE_ETIKETTER: Record<DeadlineTyp, string> = {
  budget: "Planera verksamheten – mål & budget (sista dag att skicka in)",
  prognos_t1: "Prognos T1",
  prognos_t2: "Prognos T2",
  prognos_t3: "Prognos T3",
  bokslut: "Bokslut",
  intern_kontroll: "Internkontroll",
};

export async function fetchDeadlines(ar?: number): Promise<PeriodDeadline[]> {
  let query = supabase
    .from("period_deadline")
    .select("*")
    .order("deadline", { ascending: true });
  if (ar) query = query.eq("ar", ar);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PeriodDeadline[];
}

export function dagarKvarTill(deadline: string): number {
  const d = new Date(deadline + "T23:59:59");
  const now = new Date();
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function nastaDeadline(list: PeriodDeadline[]): PeriodDeadline | null {
  const now = new Date();
  const framtida = list
    .filter((d) => new Date(d.deadline + "T23:59:59") >= now)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  return framtida[0] ?? null;
}

export function etikettFor(d: PeriodDeadline): string {
  return d.etikett || DEADLINE_ETIKETTER[d.typ];
}
