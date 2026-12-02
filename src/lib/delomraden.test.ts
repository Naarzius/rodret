import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { kanRedigeraDelomradesMal, grupperaDelomradesMal } from "./delomrade-regler";
import type { Delomrade } from "./delomraden";

const omraden: Delomrade[] = [
  { id: "underhall", enhet_id: "teknisk", namn: "Underhållsplanering", ansvarig_user_id: "anna" },
  { id: "energi", enhet_id: "teknisk", namn: "Energi", ansvarig_user_id: "bo" },
];
describe("Delområdets delegerade målansvar", () => {
  it("ger ansvarig rätt att skapa och redigera delområdets mål", () => {
    assert.equal(kanRedigeraDelomradesMal(false, "anna", "teknisk", "underhall", omraden), true);
  });
  it("ger inte ansvarig rätt att redigera andra delområden", () => {
    assert.equal(kanRedigeraDelomradesMal(false, "anna", "teknisk", "energi", omraden), false);
  });
  it("ger inte ansvarig rätt att redigera enhetens övriga mål", () => {
    assert.equal(kanRedigeraDelomradesMal(false, "anna", "teknisk", null, omraden), false);
  });
  it("ger inte ansvarig rätt på en annan enhet", () => {
    assert.equal(kanRedigeraDelomradesMal(false, "anna", "ekonomi", "underhall", omraden), false);
  });
  it("behåller chefens rätt till samtliga enhetsmål", () => {
    assert.equal(kanRedigeraDelomradesMal(true, "chef", "teknisk", "energi", omraden), true);
    assert.equal(kanRedigeraDelomradesMal(true, "chef", "teknisk", null, omraden), true);
  });
  it("tar bort delegerad rätt när ansvarig byts", () => {
    assert.equal(kanRedigeraDelomradesMal(false, "anna", "teknisk", "underhall", [{ ...omraden[0], ansvarig_user_id: "bo" }]), false);
  });
  it("räknar alla mål precis en gång i enhetens grupper", () => {
    const mal = [{ id: "1", delomrade_id: "underhall" }, { id: "2", delomrade_id: "energi" }, { id: "3", delomrade_id: null }];
    const alla = grupperaDelomradesMal(mal, omraden).flatMap((g) => g.mal);
    assert.deepEqual(alla.map((m) => m.id).sort(), ["1", "2", "3"]);
    assert.equal(new Set(alla.map((m) => m.id)).size, 3);
  });
});