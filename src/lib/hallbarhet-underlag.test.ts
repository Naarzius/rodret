import { describe, it, expect } from "vitest";
import { underlagsblad } from "../components/hallbarhet/uppfoljning/underlag";
describe("Neutral export", () => { it("ships no organization workbook rows", () => { expect(underlagsblad).toEqual([]); }); });
