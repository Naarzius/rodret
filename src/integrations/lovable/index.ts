import { supabase } from "../supabase/client";
export const lovable = { auth: { signInWithOAuth: async (provider: string, opts?: { redirect_uri?: string; extraParams?: Record<string, string> }) => {
  const result = await supabase.auth.signInWithOAuth({ provider: provider === "microsoft" ? "azure" : "google", options: { redirectTo: opts?.redirect_uri, queryParams: opts?.extraParams } });
  return { error: result.error, redirected: !result.error };
} } };
