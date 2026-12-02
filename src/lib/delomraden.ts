import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Delomrade = {
  id: string;
  enhet_id: string;
  namn: string;
  ansvarig_user_id: string | null;
};

// Additive application schema is typed locally until managed types regenerate.
const db: SupabaseClient = supabase;
export async function fetchDelomraden(): Promise<Delomrade[]> {
  const { data, error } = await db.from("delomrade").select("id,enhet_id,namn,ansvarig_user_id").order("namn");
  if (error) throw error;
  return data ?? [];
}
export function useDelomraden() {
  return useQuery({ queryKey: ["delomraden"], queryFn: fetchDelomraden });
}
export async function sparaDelomrade(input: Omit<Delomrade, "id"> & { id?: string }) {
  const { id, ...row } = input;
  const result = id
    ? await db.from("delomrade").update(row).eq("id", id).select("id").single()
    : await db.from("delomrade").insert(row).select("id").single();
  if (result.error) throw result.error;
}
export async function taBortDelomrade(id: string) {
  const { error } = await db.from("delomrade").delete().eq("id", id).select("id").single();
  if (error) throw error;
}
export { kanRedigeraDelomradesMal, grupperaDelomradesMal } from "./delomrade-regler";
