import { describe, expect, it } from "vitest";
import { medverkandeIds } from "./aktivitetsmedverkan";

describe("aktivt valda medverkande", () => {
  it("lägger inte till någon när inga personer valts", () => {
    expect(medverkandeIds()).toEqual([]);
  });
  it("behåller Exempelperson C och Exempelperson D med Exempelperson A som huvudansvarig", () => {
    expect(medverkandeIds(["person-c", "person-d"], "person-a")).toEqual(["person-c", "person-d"]);
  });
  it("räknar inte huvudansvarig även som medverkande", () => {
    expect(medverkandeIds(["person-a", "person-c", "person-c", ""], "person-a")).toEqual(["person-c"]);
  });
  it("behåller övriga personer när en medverkande tas bort", () => {
    expect(medverkandeIds(["person-d"], "person-a")).toEqual(["person-d"]);
  });
});