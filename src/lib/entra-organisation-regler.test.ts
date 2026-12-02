import { describe, expect, it } from "vitest";
import { granskaEntraPerson, type EntraPerson } from "./entra-organisation-regler";

const person: EntraPerson = { id: "person-1", displayName: "Provperson", mail: "person-c63a05ba@example.invalid", userPrincipalName: "person-c63a05ba@example.invalid", department: "Exempelområde F", userType: "Member", accountEnabled: true };
const enheter = [{ id: "exempelområde f", namn: "Exempelområde F" }];

describe("Entra: säker förhandsgranskning utan tilldelning av åtkomst", () => {
  it("utesluter gästkonton även om de har Organisationen-adress", () => {
    expect(granskaEntraPerson({ ...person, userType: "Guest" }, enheter).status).toBe("utesluten");
  });
  it("utesluter avstängda konton", () => {
    expect(granskaEntraPerson({ ...person, accountEnabled: false }, enheter).status).toBe("utesluten");
  });
  it("kräver kontroll när enhetstillhörigheten saknas", () => {
    expect(granskaEntraPerson({ ...person, department: null }, enheter)).toMatchObject({ status: "kontrollera", kandidatId: null });
  });
  it("väljer inte en enhet när namnet är tvetydigt", () => {
    expect(granskaEntraPerson(person, [...enheter, { id: "annan", namn: "Exempelområde F" }])).toMatchObject({ status: "kontrollera", kandidatId: null });
  });
  it("en namnmatchning är bara en kandidat för kontroll, inte godkänd tillhörighet", () => {
    expect(granskaEntraPerson(person, enheter)).toMatchObject({ status: "kandidat", kandidatId: "exempelområde f" });
  });
  it("utesluter andra domäner än Organisationen", () => {
    expect(granskaEntraPerson({ ...person, mail: "person-de5f162e@example.invalid" }, enheter).status).toBe("utesluten");
  });
});