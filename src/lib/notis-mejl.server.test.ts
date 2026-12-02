import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { levereraNotisMejl } from "./notis-mejl.server";

function database(epost: string | null, digest = false) {
  const rpc = vi.fn(async (name: string) => ({ error: null, data: name === "notis_mejl_claim" ? [{ id: "queue-1", user_id: "user-1", titel: "Ny aktivitet", meddelande: "Din uppgift", typ: digest ? "daglig_sammanfattning" : "aktivitet_tilldelad", mal_id: "mal-1", innehall: digest ? [{ titel: "Mål A", meddelande: "Exempelområde F", typ: "mal_inskickad", mal_id: "mal-a" }, { titel: "Risk B", meddelande: "Teknisk förvaltning", typ: "risk_att_granska", lank: "/intern-kontroll/beredning" }] : null }] : null }));
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { epost }, error: null }) }) }) }));
  return { rpc, client: { rpc, from } as unknown as SupabaseClient<Database> };
}
describe("personlig mejlleverans", () => {
  it("skickar två granskningsärenden i ett mejl till en mottagare", async () => {
    const send = vi.fn(async () => {});
    const db = database("person-c63a05ba@example.invalid", true);
    expect(await levereraNotisMejl(db.client, send)).toEqual({ behandlade: 1, skickade: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ till: ["person-c63a05ba@example.invalid"], html: expect.stringContaining("/mal/mal-a") }));
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ html: expect.stringContaining("/intern-kontroll/beredning") }));
  });
  it("skickar endast till notisens mottagare och sparar leveransen", async () => {
    const send = vi.fn(async () => {});
    const db = database("person-c63a05ba@example.invalid");
    expect(await levereraNotisMejl(db.client, send)).toEqual({ behandlade: 1, skickade: 1 });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ till: ["person-c63a05ba@example.invalid"], html: expect.stringContaining("https://example.invalid/mal/mal-1") }));
    expect(db.rpc).toHaveBeenCalledWith("notis_mejl_klar", { _id: "queue-1", _ok: true, _fel: undefined });
  });
  it("behåller misslyckade utskick för återförsök utan att spara Microsofts feltext", async () => {
    const send = async () => { throw new Error("provider unavailable"); };
    const db = database("person-c63a05ba@example.invalid");
    expect(await levereraNotisMejl(db.client, send)).toEqual({ behandlade: 1, skickade: 0 });
    expect(db.rpc).toHaveBeenCalledWith("notis_mejl_klar", { _id: "queue-1", _ok: false, _fel: "microsoft_otillgangligt" });
  });
  it("skickar inget mejl om personen saknar e-post", async () => {
    const db = database(null);
    const send = vi.fn(async () => {});
    await levereraNotisMejl(db.client, send);
    expect(send).not.toHaveBeenCalled();
    expect(db.rpc).toHaveBeenCalledWith("notis_mejl_klar", { _id: "queue-1", _ok: false, _fel: "mottagare_saknar_epost" });
  });
});