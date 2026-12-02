import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";

export type ChefSvar = {
  id: string;
  titel: string;
  meddelande: string | null;
  mal_id: string | null;
  created_at: string;
  last_at: string | null;
};

/** Olästa svar från chefer – riktade till strateggruppen. */
export function useChefSvar() {
  const { userId, isGranskare } = usePermissions();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["chef-svar", userId],
    enabled: !!userId && isGranskare,
    refetchInterval: 60_000,
    queryFn: async (): Promise<ChefSvar[]> => {
      const { data, error } = await supabase
        .from("notifikation")
        .select("id, titel, meddelande, mal_id, created_at, last_at")
        .eq("user_id", userId!)
        .eq("typ", "chef_svar")
        .is("last_at", null)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as ChefSvar[];
    },
  });

  const markeraLast = useMutation({
    mutationFn: async (id: string) => {
      await supabase
        .from("notifikation")
        .update({ last_at: new Date().toISOString() })
        .eq("id", id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chef-svar"] });
      qc.invalidateQueries({ queryKey: ["notiser"] });
    },
  });

  const markeraAllaLasta = useMutation({
    mutationFn: async () => {
      if (!userId) return;
      await supabase
        .from("notifikation")
        .update({ last_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("typ", "chef_svar")
        .is("last_at", null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chef-svar"] });
      qc.invalidateQueries({ queryKey: ["notiser"] });
    },
  });

  return {
    svar: query.data ?? [],
    antal: (query.data ?? []).length,
    laddar: query.isLoading,
    markeraLast,
    markeraAllaLasta,
  };
}
