import { supabase } from "@/integrations/supabase/client";

/**
 * Att göra-punkter på ett verksamhetsmål, valfritt kopplade till en aktivitet.
 * Punkter med utsedd ansvarig dyker automatiskt upp på personens do-board.
 */
export type MalUppgift = {
  id: string;
  mal_id: string;
  aktivitet_id: string | null;
  text: string;
  klar: boolean;
  klar_at: string | null;
  deadline: string | null;
  ansvarig_user_id: string | null;
  sortering: number;
};

const FALT = "id, mal_id, aktivitet_id, text, klar, klar_at, deadline, ansvarig_user_id, sortering";

export async function fetchUppgifterForMal(malId: string): Promise<MalUppgift[]> {
  const { data, error } = await supabase
    .from("mal_uppgift")
    .select(FALT)
    .eq("mal_id", malId)
    .order("klar")
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as MalUppgift[];
}

export async function fetchUppgifterForMalIds(malIds: string[]): Promise<MalUppgift[]> {
  if (malIds.length === 0) return [];
  const { data, error } = await supabase
    .from("mal_uppgift")
    .select(FALT)
    .in("mal_id", malIds)
    .order("klar")
    .order("sortering");
  if (error) throw error;
  return (data ?? []) as MalUppgift[];
}

export async function skapaUppgift(input: {
  mal_id: string;
  aktivitet_id?: string | null;
  text: string;
  deadline?: string | null;
  ansvarig_user_id?: string | null;
  sortering?: number;
  skapad_av?: string | null;
}): Promise<string> {
  const { data, error } = await supabase
    .from("mal_uppgift")
    .insert({
      mal_id: input.mal_id,
      aktivitet_id: input.aktivitet_id ?? null,
      text: input.text,
      deadline: input.deadline ?? null,
      ansvarig_user_id: input.ansvarig_user_id ?? null,
      sortering: input.sortering ?? 0,
      skapad_av: input.skapad_av ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function sattUppgiftKlar(id: string, klar: boolean) {
  const { error } = await supabase
    .from("mal_uppgift")
    .update({ klar, klar_at: klar ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw error;
}

export async function uppdateraUppgift(
  id: string,
  patch: Partial<Pick<MalUppgift, "text" | "deadline" | "ansvarig_user_id">>,
) {
  const { error } = await supabase.from("mal_uppgift").update(patch).eq("id", id);
  if (error) throw error;
}

export async function raderaUppgift(id: string) {
  const { error } = await supabase.from("mal_uppgift").delete().eq("id", id);
  if (error) throw error;
}

/* ── Påminnelser ────────────────────────────────────────────────────────── */

/**
 * Skickar en påminnelse till den som är ansvarig för en punkt eller aktivitet.
 * Notisen syns i klockan och i personens notislista.
 */
export async function skickaPaminnelse(input: {
  mottagareId: string;
  rubrik: string;
  meddelande: string;
  malId?: string | null;
  fransNamn?: string | null;
}) {
  const { error } = await supabase.from("notifikation").insert({
    user_id: input.mottagareId,
    typ: "paminnelse",
    titel: input.rubrik,
    meddelande: input.fransNamn
      ? `${input.meddelande} — påminnelse från ${input.fransNamn}`
      : input.meddelande,
    mal_id: input.malId ?? null,
    last_at: null,
  });
  if (error) throw error;
}
