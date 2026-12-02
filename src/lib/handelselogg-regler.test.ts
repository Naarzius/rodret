import { test } from "node:test";
import { strict as assert } from "node:assert";
import { andradeLoggFalt, loggDatumGranser, loggVisningsHeaders } from "./handelselogg-regler";

test("Details identify exactly the changed fields", () => {
  assert.deepEqual(andradeLoggFalt({ titel: "Före", status: "utkast" }, { titel: "Efter", status: "utkast" }), ["titel"]);
});
test("Deleted contents remain available as before values", () => {
  assert.deepEqual(andradeLoggFalt({ titel: "Raderat mål", beskrivning: "Innehåll" }, null), ["titel", "beskrivning"]);
});
test("Visa som never sets or replaces the real actor or authorization", () => {
  assert.deepEqual(loggVisningsHeaders("c72d699d-10f1-5aa4-abbc-4b42ad0ecc18"), { "x-rodret-view-as": "c72d699d-10f1-5aa4-abbc-4b42ad0ecc18" });
  assert.deepEqual(loggVisningsHeaders(null), {});
});
test("Date filters include the whole Swedish day in summer and winter", () => {
  assert.deepEqual(loggDatumGranser("2026-10-20", "2026-10-20"), { fran: "2026-10-19T22:00:00.000Z", till: "2026-10-20T22:00:00.000Z" });
  assert.deepEqual(loggDatumGranser("2026-12-01", "2026-12-01"), { fran: "2026-11-30T23:00:00.000Z", till: "2026-12-01T23:00:00.000Z" });
});