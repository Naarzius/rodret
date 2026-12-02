import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { graphOrganisationFel, granskaEntraPerson, type EntraPerson } from "./entra-organisation-regler";

export type EntraGranskning = {
  status: "klar" | "nekad" | "fel";
  meddelande: string;
  kontrollerad: string;
  httpStatus: number | null;
  personer: (EntraPerson & ReturnType<typeof granskaEntraPerson>)[];
};

/** Read-only preparation. No account creation, grants or organisation writes. */
export const granskaEntraOrganisation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EntraGranskning> => {
    const { data: admin, error: adminError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (adminError || !admin) throw new Error("Endast administratörer får läsa organisationsuppgifterna från Microsoft.");
    const kontrollerad = new Date().toISOString();
    const fel = (meddelande: string, httpStatus: number | null = null): EntraGranskning => ({ status: httpStatus === 403 ? "nekad" : "fel", meddelande, kontrollerad, httpStatus, personer: [] });
    try {
      const { hamtaGraphToken } = await import("./graph-mail.server");
      const token = await hamtaGraphToken();
      const { data: enheter, error } = await context.supabase.from("organisationsenhet").select("id, namn");
      if (error) return fel("Rodrets enheter kunde inte läsas. Ingen tillhörighet har ändrats.");
      let next: string | null = "https://graph.microsoft.com/v1.0/users?$select=id,displayName,mail,userPrincipalName,department,userType,accountEnabled&$top=999";
      const personer: EntraPerson[] = [];
      let pages = 0;
      while (next) {
        if (++pages > 20) return fel("Organisationen är större än den första granskningen kan hantera. Ingen tillhörighet har ändrats.");
        const url: URL = new URL(next);
        if (url.origin !== "https://graph.microsoft.com" || url.pathname !== "/v1.0/users") return fel("Microsoft returnerade en oväntad fortsättningsadress. Hämtningen avbröts.");
        const response: Response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
        if (!response.ok) return fel(graphOrganisationFel(response.status), response.status);
        const body = await response.json() as { value?: EntraPerson[]; "@odata.nextLink"?: string };
        if (!Array.isArray(body.value)) return fel("Microsoft returnerade ofullständiga uppgifter. Hämtningen avbröts.");
        personer.push(...body.value);
        next = body["@odata.nextLink"] ?? null;
      }
      return {
        status: "klar", kontrollerad, httpStatus: 200,
        meddelande: "Personlistan är hämtad för granskning. Organisationskälla och stabila enhets-ID:n behöver fortfarande bekräftas av IT. Inga konton, enheter eller rättigheter har ändrats.",
        personer: personer.map((person) => ({
          id: person.id, displayName: person.displayName, mail: person.mail,
          userPrincipalName: person.userPrincipalName, department: person.department,
          userType: person.userType, accountEnabled: person.accountEnabled,
          ...granskaEntraPerson(person, enheter ?? []),
        })),
      };
    } catch {
      // Do not expose token responses, tenant IDs or credential details.
      return fel("Microsoft-kopplingen kunde inte kontrolleras. Organisationen:s IT behöver kontrollera anslutningen; ingen tillhörighet har ändrats.");
    }
  });