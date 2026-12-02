import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ middleware: () => ({ handler: (handler: unknown) => handler }) }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./graph-mail.server", () => ({ hamtaGraphToken: async () => "test-only-token" }));

import { granskaEntraOrganisation, type EntraGranskning } from "./entra-organisation.functions";

describe("Entra-granskningen bevarar befintligt arbete och personer", () => {
  afterEach(() => vi.unstubAllGlobals());

  function lasEndast() {
    const from = vi.fn((table: string) => {
      if (table !== "organisationsenhet") throw new Error("Ingen åtkomst till arbetsmaterial eller personer tillåts i granskningen");
      return { select: vi.fn(async (columns: string) => {
        if (columns !== "id, namn") throw new Error("Oväntad läsning");
        return { data: [{ id: "befintlig-enhet", namn: "Teknisk förvaltning" }], error: null };
      }) };
    });
    const rpc = vi.fn(async (name: string) => {
      if (name !== "has_role") throw new Error("Ingen skrivande databasfunktion tillåts");
      return { data: true, error: null };
    });
    const context = { userId: "admin-test", supabase: { from, rpc } };
    const run = granskaEntraOrganisation as unknown as (input: { context: typeof context }) => Promise<EntraGranskning>;
    return { run: () => run({ context }), from, rpc };
  }

  it("använder bara läsning även när Microsoft visar en annan enhet och en befintlig person saknas", async () => {
    const db = lasEndast();
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      expect(init?.method ?? "GET").toBe("GET");
      expect(init?.body).toBeUndefined();
      return new Response(JSON.stringify({ value: [{ id: "ny-person", displayName: "Provperson", mail: "person-c63a05ba@example.invalid", userPrincipalName: "person-c63a05ba@example.invalid", department: "Annan enhet", userType: "Member", accountEnabled: true }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await db.run();
    expect(result.status).toBe("klar");
    expect(result.personer[0]).toMatchObject({ status: "kontrollera", kandidatId: null });
    expect(db.from.mock.calls).toEqual([["organisationsenhet"]]);
    expect(db.rpc.mock.calls).toEqual([["has_role", { _user_id: "admin-test", _role: "admin" }]]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ändrar inte personer, mål eller verkstäder när Microsoft nekar åtkomst", async () => {
    const db = lasEndast();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 403 })));
    const result = await db.run();
    expect(result.status).toBe("nekad");
    expect(result.personer).toEqual([]);
    expect(db.from.mock.calls).toEqual([["organisationsenhet"]]);
    expect(db.rpc.mock.calls).toEqual([["has_role", { _user_id: "admin-test", _role: "admin" }]]);
  });
});