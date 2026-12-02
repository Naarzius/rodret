import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "x-verkstan-key",
  "Cache-Control": "no-store",
};

export function exportPreflight() {
  return new Response(null, { status: 204, headers });
}

export function exportMethodNotAllowed() {
  return Response.json({ error: "Method not allowed" }, {
    status: 405, headers: { ...headers, Allow: "GET, OPTIONS" },
  });
}

// Fixed-size digests allow constant-time comparison even for unequal input lengths.
export function exportKeyMatches(given: string | null, expected: string | undefined) {
  if (!given || !expected) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

const yearSchema = z.string().regex(/^\d{4}$/).transform(Number).pipe(z.number().int().min(1000).max(9999));

// Pagination avoids silently truncating exports at the Data API row limit.
async function allRows<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query(from, from + pageSize - 1);
    if (error || !data) throw new Error("Export read failed");
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function handleVerkstanExport(
  request: Request,
  key: string | undefined,
  getClient: () => Promise<SupabaseClient<Database>>,
  calendarYear = new Date().getUTCFullYear(),
) {
  if (!exportKeyMatches(request.headers.get("x-verkstan-key"), key)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  const params = new URL(request.url).searchParams;
  const requestedYear = params.get("ar");
  const parsed = requestedYear === null ? null : yearSchema.safeParse(requestedYear);
  if ((parsed && !parsed.success) || params.getAll("ar").length > 1) {
    return Response.json({ error: "Ogiltigt år. Ange fyra siffror." }, { status: 400, headers });
  }
  try {
    // No privileged client is created until the shared credential has been verified.
    const client = await getClient();
    let ar = parsed?.success ? parsed.data : calendarYear;
    if (requestedYear === null) {
      const { data, error } = await client.from("verksamhetsar").select("ar")
        .eq("status", "aktiv").order("ar", { ascending: false }).limit(1);
      if (error) throw new Error("Export year read failed");
      ar = data?.[0]?.ar ?? calendarYear;
    }
    const [enheter, affarsmal, verksamhetsmal] = await Promise.all([
      allRows((from, to) => client.from("organisationsenhet")
        .select("id,namn,niva,parent_id").order("niva").order("sortering").order("id").range(from, to)),
      allRows((from, to) => client.from("affarsplansmal")
        .select("id,titel").eq("ar", ar).order("sortering").order("id").range(from, to)),
      allRows((from, to) => client.from("verksamhetsmal")
        .select("id,enhet_id,affarsmal_id:affarsplansmal_id,titel,beskrivning")
        .eq("ar", ar).not("status", "in", "(avvisad,utkast)").order("id").range(from, to)),
    ]);
    return Response.json({ ar, enheter, affarsmal, verksamhetsmal }, { headers });
  } catch {
    // Never expose database errors, source records or credentials to callers/logs.
    return Response.json({ error: "Exporten kunde inte hämtas." }, { status: 503, headers });
  }
}