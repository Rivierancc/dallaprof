import { describe, expect, it } from "vitest";
import { legacyTarget } from "./venue";

describe("vecchi indirizzi", () => {
  it("i segnalibri di Cassa Banco aprono la Cassa, anche con la sigla del locale", () => {
    expect(legacyTarget("/cassa-banco")).toBe("/cassa");
    expect(legacyTarget("/cassa-banco/")).toBe("/cassa");
    expect(legacyTarget("/iemme/cassa-banco")).toBe("/cassa");
  });
  it("le pagine attuali non vengono deviate", () => {
    expect(legacyTarget("/cassa")).toBeNull();
    expect(legacyTarget("/iemme/back-office")).toBeNull();
    expect(legacyTarget("/")).toBeNull();
  });
});
