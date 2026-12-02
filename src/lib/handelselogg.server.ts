import { getRequest } from "@tanstack/react-start/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Retain display context on the verified user's REST client, never a service client. */
export function medLoggContext(client: SupabaseClient): SupabaseClient<Database> {
  const request = getRequest();
  const viewId = request?.headers.get("x-rodret-view-as");
  if (!viewId || !/^[0-9a-f-]{36}$/i.test(viewId)) return client;
  const authorization = request?.headers.get("authorization");
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!authorization || !url || !key) throw new Error("Användaren kunde inte verifieras.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization, "x-rodret-view-as": viewId },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}