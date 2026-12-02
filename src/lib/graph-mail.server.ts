import { z } from "zod";

// E-post via Microsoft Graph med egna Azure-nycklar. Endast server.
// Token, secret och headers får aldrig loggas eller returneras.

type Cache = { token: string; utgar: number } | null;
let cache: Cache = null;

export function _rensaTokenCache() {
  cache = null;
}

function env(namn: string): string {
  const v = process.env[namn];
  if (!v) throw new Error(`Saknar inställning ${namn}`);
  return v;
}

export async function hamtaGraphToken(tvinga = false): Promise<string> {
  const nu = Date.now();
  if (!tvinga && cache && cache.utgar - 60_000 > nu) return cache.token;
  const tenant = env("MICROSOFT_TENANT_ID");
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: env("MICROSOFT_CLIENT_ID"),
    client_secret: env("MICROSOFT_CLIENT_SECRET"),
    scope: "https://graph.microsoft.com/.default",
  });
  const res = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
    { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body },
  );
  if (!res.ok) {
    let kod = "";
    try {
      const j = (await res.json()) as { error?: string; error_description?: string };
      kod = [j.error, j.error_description?.split("\n")[0]].filter(Boolean).join(": ");
    } catch {
      /* ignorera */
    }
    throw new Error(`Kunde inte hämta Microsoft-token [${res.status}] ${kod}`);
  }
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cache = { token: j.access_token, utgar: nu + j.expires_in * 1000 };
  return j.access_token;
}

const epost = z.string().trim().email();
const MejlSchema = z.object({
  till: z.array(epost).min(1),
  kopia: z.array(epost).optional(),
  amne: z.string().trim().min(1),
  html: z.string().trim().min(1),
});
export type Mejl = z.infer<typeof MejlSchema>;

export async function skickaMejl(indata: Mejl): Promise<void> {
  const m = MejlSchema.parse(indata);
  const avsandare = env("MAIL_SENDER");
  const payload = JSON.stringify({
    message: {
      subject: m.amne,
      body: { contentType: "HTML", content: m.html },
      toRecipients: m.till.map((address) => ({ emailAddress: { address } })),
      ccRecipients: (m.kopia ?? []).map((address) => ({ emailAddress: { address } })),
    },
    saveToSentItems: true,
  });
  const url = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(avsandare)}/sendMail`;
  const skicka = async (token: string) =>
    fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: payload,
    });
  let res = await skicka(await hamtaGraphToken());
  if (res.status === 401) res = await skicka(await hamtaGraphToken(true));
  if (!res.ok) {
    let kod = "";
    try {
      const j = (await res.json()) as { error?: { code?: string; message?: string } };
      kod = [j.error?.code, j.error?.message].filter(Boolean).join(": ");
    } catch {
      /* ignorera */
    }
    throw new Error(`Mejlet kunde inte skickas [${res.status}] ${kod}`);
  }
}
