import { describe, expect, it } from "vitest";
import { formularmeddelande } from "./formularmeddelande";

describe("skiljer kompletteringar från verkliga fel", () => {
  it("saknad titel är en komplettering, inte ett systemfel", () => {
    expect(formularmeddelande("Titel krävs")?.typ).toBe("komplettering");
  });
  it("ogiltigt numeriskt värde 1,0 klassas som inmatning även vid överföring", () => {
    expect(formularmeddelande("Överföringen gick inte igenom", 'invalid input syntax for type numeric: "1,0"')?.typ).toBe("komplettering");
  });
  it("saknad behörighet ger åtkomsthjälp utan att ändra rättigheter", () => {
    expect(formularmeddelande("Du saknar rätt att redigera detta mål.")?.typ).toBe("atkomst");
  });
  it("nätverksfel förblir ett verkligt fel", () => {
    expect(formularmeddelande("Kunde inte spara", "Failed to fetch")).toBeNull();
  });
  it("felaktiga databasfrågor och okända fel får inte döljas som kompletteringar", () => {
    expect(formularmeddelande('invalid input syntax for type uuid: "abc"')).toBeNull();
    expect(formularmeddelande("Oväntat fel: titel krävs i databasen")).toBeNull();
  });
  it("delvis misslyckat sparande förblir ett verkligt fel", () => {
    expect(formularmeddelande("Målet sparades, men ansvariga kunde inte kopplas")).toBeNull();
  });
});