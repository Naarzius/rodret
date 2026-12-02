import { describe, expect, it } from "vitest";
import { notisUrl, notisMejl } from "./notis-regler";

describe("personliga notiser", () => {
  it("länkar till rätt mål på Rodrets riktiga adress", () => {
    expect(notisUrl({ typ: "aktivitet_tilldelad", mal_id: "mal-123" })).toBe("https://example.invalid/mal/mal-123");
  });
  it("länkar direkt till kontrollmomentet", () => {
    expect(notisUrl({ typ: "kontroll_tilldelad", lank: "/intern-kontroll/kontroll/km-123" })).toBe("https://example.invalid/intern-kontroll/kontroll/km-123");
  });
  it("tillåter inte externa länkar från notisdata", () => {
    expect(notisUrl({ typ: "test", lank: "//evil.example" })).toBe("https://example.invalid/hem");
  });
  it("behandlar användartext som text och inte mejlkod", () => {
    const mejl = notisMejl({ titel: "<script>", meddelande: '<a href="https://evil.example">', typ: "test" });
    expect(mejl.html).not.toContain("<script>");
    expect(mejl.html).toContain("&lt;script&gt;");
    expect(mejl.html).toContain('href="https://example.invalid/hem"');
  });
});