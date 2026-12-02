import { test } from "node:test";
import { strict as assert } from "node:assert";
import { visaMalverkstadIngang } from "./malverkstad-ingang";

test("Redigerare utan målsredigering kan hitta enhetens befintliga verkstad", () => {
  assert.equal(visaMalverkstadIngang(false, new Set(["enhet-team"])), true);
  assert.equal(visaMalverkstadIngang(false, new Set()), false);
});

test("Chefer och administratörer behåller ingången", () => {
  assert.equal(visaMalverkstadIngang(true, new Set()), true);
});