import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { exportKeyMatches, exportMethodNotAllowed, exportPreflight, handleVerkstanExport } from "./verkstan-export.server";

const fixtureKey = "test-only-export-credential";
function request(query = "", key: string | null = fixtureKey) {
  return new Request(`https://example.test/api/public/verkstan-export${query}`, {
    headers: key === null ? {} : { "x-verkstan-key": key },
  });
}

function setup(activeYear: number | null = 2027, unitCount = 1, fail = false) {
  const queries: URL[] = [];
  const client = createClient<Database>("https://database.example.test", "test-only-client-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input, init) => {
      const url = new URL(String(input));
      queries.push(url);
      expect(init?.method ?? "GET").toBe("GET");
      if (fail) return Response.json({ message: "Private operational detail" }, { status: 500 });
      const table = url.pathname.split("/").at(-1);
      let data: unknown[] = [];
      if (table === "verksamhetsar") data = activeYear === null ? [] : [{ ar: activeYear }];
      if (table === "organisationsenhet") data = Array.from({ length: unitCount }, (_, i) => ({ id: `unit-${i}`, namn: `Enhet ${i}`, niva: 1, parent_id: null }));
      if (table === "affarsplansmal") data = [{ id: "business-1", titel: "Affärsmål" }];
      if (table === "verksamhetsmal") data = [{ id: "goal-1", enhet_id: "unit-0", affarsmal_id: "business-1", titel: "Mål", beskrivning: "Beskrivning" }];
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? data.length);
      return Response.json(data.slice(offset, offset + limit));
    } },
  });
  return { queries, getClient: async () => client };
}

describe("Verksamhetsverkstans skrivskyddade export", () => {
  it("avvisar skrivmetoder med 405 och CORS", () => {
    const response = exportMethodNotAllowed();
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, OPTIONS");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
  it("kräver rätt nyckel och öppnar aldrig datakällan vid saknad/felaktig nyckel", async () => {
    let opened = false;
    const source = setup();
    for (const key of [null, "wrong", "test-only-export-credential-extra"]) {
      const response = await handleVerkstanExport(request("", key), fixtureKey, async () => {
        opened = true;
        return source.getClient();
      });
      expect(response.status).toBe(401);
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    }
    expect(opened).toBe(false);
    expect(exportKeyMatches(fixtureKey, undefined)).toBe(false);
    expect(exportKeyMatches(fixtureKey, fixtureKey)).toBe(true);
  });

  it("väljer aktivt år 2027, sorterar och läser endast exakt tillåtna fält och statusar", async () => {
    const source = setup();
    const response = await handleVerkstanExport(request(), fixtureKey, source.getClient, 2026);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ar: 2027,
      enheter: [{ id: "unit-0", namn: "Enhet 0", niva: 1, parent_id: null }],
      affarsmal: [{ id: "business-1", titel: "Affärsmål" }],
      verksamhetsmal: [{ id: "goal-1", enhet_id: "unit-0", affarsmal_id: "business-1", titel: "Mål", beskrivning: "Beskrivning" }],
    });
    const units = source.queries.find(u => u.pathname.endsWith("/organisationsenhet"));
    expect(units?.searchParams.get("select")).toBe("id,namn,niva,parent_id");
    expect(units?.searchParams.get("order")).toBe("niva.asc,sortering.asc,id.asc");
    const business = source.queries.find(u => u.pathname.endsWith("/affarsplansmal"));
    expect(business?.searchParams.get("select")).toBe("id,titel");
    expect(business?.searchParams.get("ar")).toBe("eq.2027");
    expect(business?.searchParams.get("order")).toBe("sortering.asc,id.asc");
    const goals = source.queries.find(u => u.pathname.endsWith("/verksamhetsmal"));
    expect(goals?.searchParams.get("select")).toBe("id,enhet_id,affarsmal_id:affarsplansmal_id,titel,beskrivning");
    expect(goals?.searchParams.get("status")).toBe("not.in.(avvisad,utkast)");
    expect(goals?.searchParams.get("ar")).toBe("eq.2027");
  });

  it("använder kalenderår 2026 när inget år är aktivt", async () => {
    const source = setup(null);
    const response = await handleVerkstanExport(request(), fixtureKey, source.getClient, 2026);
    expect((await response.json()).ar).toBe(2026);
  });

  it("respekterar uttryckligt ar=2028 utan att läsa aktivt år", async () => {
    const source = setup();
    const response = await handleVerkstanExport(request("?ar=2028"), fixtureKey, source.getClient, 2026);
    expect((await response.json()).ar).toBe(2028);
    expect(source.queries.some(u => u.pathname.endsWith("/verksamhetsar"))).toBe(false);
    expect(source.queries.find(u => u.pathname.endsWith("/verksamhetsmal"))?.searchParams.get("ar")).toBe("eq.2028");
  });

  it("avvisar ogiltiga och dubbla årsparametrar utan läsning", async () => {
    const source = setup();
    for (const query of ["?ar=", "?ar=abc", "?ar=2027.5", "?ar=2027&ar=2028"]) {
      expect((await handleVerkstanExport(request(query), fixtureKey, source.getClient)).status).toBe(400);
    }
    expect(source.queries).toHaveLength(0);
  });

  it("returnerar även rader efter första sidan", async () => {
    const source = setup(2027, 501);
    const response = await handleVerkstanExport(request(), fixtureKey, source.getClient);
    expect((await response.json()).enheter).toHaveLength(501);
    expect(source.queries.filter(u => u.pathname.endsWith("/organisationsenhet"))).toHaveLength(2);
  });

  it("stöder CORS preflight utan nyckel och tillåter bara GET och OPTIONS", () => {
    const response = exportPreflight();
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Methods")).toBe("GET, OPTIONS");
    expect(response.headers.get("Access-Control-Allow-Headers")).toBe("x-verkstan-key");
  });

  it("döljer interna fel och lämnar ingen delvis export", async () => {
    const source = setup(2027, 1, true);
    const response = await handleVerkstanExport(request(), fixtureKey, source.getClient);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Exporten kunde inte hämtas." });
  });
});