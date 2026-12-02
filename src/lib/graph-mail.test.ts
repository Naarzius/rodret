import { beforeEach, test } from "node:test";
import { strict as assert } from "node:assert";
import { _rensaTokenCache, skickaMejl } from "./graph-mail.server";

beforeEach(() => {
  _rensaTokenCache();
  process.env.MICROSOFT_TENANT_ID = "t";
  process.env.MICROSOFT_CLIENT_ID = "c";
  process.env.MICROSOFT_CLIENT_SECRET = "s";
  process.env.MAIL_SENDER = "person-c63a05ba@example.invalid";
});

function mockFetch() {
  const anrop: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = String(url);
    anrop.push(u);
    if (u.includes("login.microsoftonline.com"))
      return Response.json({ access_token: "x", expires_in: 3600 });
    return new Response(null, { status: 202 });
  }) as unknown as typeof fetch;
  return anrop;
}

test("skickar via /users/{MAIL_SENDER}/sendMail, inte /me", async () => {
  const anrop = mockFetch();
  await skickaMejl({ till: ["person-c63a05ba@example.invalid"], amne: "Hej", html: "<p>Hej</p>" });
  assert.equal(anrop[1], "https://graph.microsoft.com/v1.0/users/person-c63a05ba@example.invalid/sendMail");
});

test("token återanvänds tills den går ut", async () => {
  const anrop = mockFetch();
  await skickaMejl({ till: ["person-c63a05ba@example.invalid"], amne: "1", html: "x" });
  await skickaMejl({ till: ["person-c63a05ba@example.invalid"], amne: "2", html: "x" });
  assert.equal(anrop.filter((u) => u.includes("login.")).length, 1);
});
