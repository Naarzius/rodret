import { describe, expect, it } from "vitest";
import { aktivitetsansvar, aktivitetsforslagUtanAnsvar } from "./aktivitetsansvar";

describe("aktivitetens personkoppling", () => {
  it("behåller valt konto tillsammans med namnet så mottagaren kan få notiser", () => {
    expect(aktivitetsansvar({ ansvarig: "Exempelperson A", ansvarig_user_id: "person-1" })).toEqual({ ansvarig: "Exempelperson A", ansvarig_user_id: "person-1" });
  });
  it("en text utan vald person blir aldrig ansvarig", () => {
    expect(aktivitetsansvar({ ansvarig: "Exempelperson A" })).toEqual({ ansvarig: null, ansvarig_user_id: null });
  });
  it("rensar både namn och konto när ansvarig tas bort", () => {
    expect(aktivitetsansvar({ ansvarig: "", ansvarig_user_id: null })).toEqual({ ansvarig: null, ansvarig_user_id: null });
  });
  it("lämnar AI-förslag utan ansvarig även om AI föreslår en namngiven person", () => {
    expect(aktivitetsforslagUtanAnsvar({ titel: "Följ upp ärenden", beskrivning: "Gå igenom inkomna ärenden", forslag_ansvarig: "Exempelperson A", ansvarig_user_id: "person-1" })).toEqual({
      titel: "Följ upp ärenden", beskrivning: "Gå igenom inkomna ärenden", ansvarig: "", ansvarig_user_id: null, deadline: "",
    });
  });
  it("sparar ett AI-förslag med tomt namn och tom personkoppling", () => {
    const forslag = aktivitetsforslagUtanAnsvar({ titel: "Planera arbetet", beskrivning: "Samla gruppen", forslag_ansvarig: "Enhetschef" });
    expect(aktivitetsansvar(forslag)).toEqual({ ansvarig: null, ansvarig_user_id: null });
  });
  it("tillåter ett aktivt personval efter att förslaget har lagts till", () => {
    const forslag = aktivitetsforslagUtanAnsvar({ titel: "Planera arbetet", beskrivning: "Samla gruppen" });
    expect(aktivitetsansvar({ ...forslag, ansvarig: "Exempelperson A", ansvarig_user_id: "person-1" })).toEqual({ ansvarig: "Exempelperson A", ansvarig_user_id: "person-1" });
  });
});