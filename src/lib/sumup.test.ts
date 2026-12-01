import { describe, expect, it } from "vitest";
import {
  cleanOwnerPassword,
  cleanSumupApiKey,
  parseSumupProfile,
  parseSumupReaders,
  readerStatusLabel,
  validateOwnerPasswordChange,
  validateOwnerPasswordSetup,
} from "@/lib/sumup";

describe("sumup helpers", () => {
  it("pulisce e valida la chiave API", () => {
    expect(cleanSumupApiKey("  sup_sk_example123456  ")).toBe("sup_sk_example123456");
    expect(() => cleanSumupApiKey("")).toThrow();
    expect(() => cleanSumupApiKey("corta")).toThrow();
    expect(() => cleanSumupApiKey("sup_sk_con spazi dentro")).toThrow();
  });

  it("estrae i dati esercente dalla risposta /v0.1/me", () => {
    const profile = parseSumupProfile({
      merchant_profile: {
        merchant_code: "MK10CL2A",
        company_name: "Dalla Prof Srl",
        default_currency: "EUR",
        country: "IT",
      },
    });
    expect(profile).toEqual({
      merchantCode: "MK10CL2A",
      merchantName: "Dalla Prof Srl",
      currency: "EUR",
      country: "IT",
    });
    expect(parseSumupProfile({})).toBeNull();
  });

  it("estrae l'elenco dei lettori POS abbinati", () => {
    const readers = parseSumupReaders({
      items: [
        { id: "rdr_1", name: "POS Totem", status: "paired", device: { model: "solo" } },
        { id: "", name: "Invalido" },
      ],
    });
    expect(readers).toEqual([{ id: "rdr_1", name: "POS Totem", status: "paired", model: "solo" }]);
    expect(readerStatusLabel("paired")).toBe("Abbinato e pronto");
    expect(readerStatusLabel("expired")).toBe("Abbinamento scaduto");
  });

  it("valida la password del titolare per la sezione SumUp", () => {
    expect(cleanOwnerPassword("  segreto99  ")).toBe("segreto99");
    expect(() => cleanOwnerPassword("123")).toThrow();
    expect(validateOwnerPasswordSetup("titolare1", "titolare1")).toBe("titolare1");
    expect(() => validateOwnerPasswordSetup("titolare1", "diversa")).toThrow();
    expect(validateOwnerPasswordChange("vecchia", "nuova99", "nuova99")).toEqual({
      current: "vecchia",
      next: "nuova99",
    });
    expect(() => validateOwnerPasswordChange("", "nuova99", "nuova99")).toThrow();
    expect(() => validateOwnerPasswordChange("stessa1", "stessa1", "stessa1")).toThrow();
  });
});