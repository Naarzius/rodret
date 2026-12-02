import { describe, expect, it } from "vitest";
import { ENKAT_OMRADEN, lasEnkatUnderlag, nyaEnkatTeman } from "./enkat-regler";

describe("Enkätunderlag för alla enheter", () => {
  it("läser samtliga sex områden för Hela organisationen, även för en intern enhet", async () => {
    const anrop: string[] = [];
    const underlag = await lasEnkatUnderlag("Hela organisationen", async (o) => { anrop.push(o); return { omrade: o }; });
    expect(anrop).toEqual([...ENKAT_OMRADEN]);
    expect(underlag).toEqual({ hela_org_alla_omraden: Object.fromEntries(ENKAT_OMRADEN.map((o) => [o, { omrade: o }])) });
  });
  it("behåller ett enskilt områdes underlag", async () => {
    const anrop: string[] = [];
    expect(await lasEnkatUnderlag("Exempelområde B", async (o) => { anrop.push(o); return { resultat: 42 }; })).toEqual({ resultat: 42 });
    expect(anrop).toEqual(["Exempelområde B"]);
  });
  it("presenterar inte ett ofullständigt underlag som hela Organisationen", async () => {
    await expect(lasEnkatUnderlag("Hela organisationen", async (o) => { if (o === "Exempelområde F") throw new Error("Saknas"); return {}; })).rejects.toThrow("Saknas");
  });
  it("fler alternativ kan överstiga sex och behåller bara nya unika teman", () => {
    const befintliga = ["Trygghet", "Städning", "Service", "Hyra", "Underhåll", "Temperatur"];
    const nya = nyaEnkatTeman([{ titel: " trygghet " }, { titel: "Utemiljö" }, { titel: "utemiljö" }, { titel: "Tillgänglighet" }], befintliga);
    expect(nya).toEqual([{ titel: "Utemiljö" }, { titel: "Tillgänglighet" }]);
    expect([...befintliga, ...nya.map((t) => t.titel)]).toHaveLength(8);
  });
});