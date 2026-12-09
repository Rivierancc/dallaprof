import { describe, expect, it } from "vitest";
import { printerPageUrl } from "./printer-page";

describe("pagina locale delle stampanti", () => {
  it("apre il registratore fiscale in HTTPS", () => {
    expect(printerPageUrl({ ip: "192.168.1.253", https: true })).toBe("https://192.168.1.253/");
  });
  it("segue IP e protocollo modificati anche per la cucina", () => {
    expect(printerPageUrl({ ip: " 192.168.1.8 ", https: false })).toBe("http://192.168.1.8/");
    expect(printerPageUrl({ ip: "192.168.1.9", https: true })).toBe("https://192.168.1.9/");
  });
  it("non apre indirizzi vuoti, esterni o contenenti comandi", () => {
    for (const ip of ["", "8.8.8.8", "javascript:alert(1)", "192.168.1.256", "192.168.1.8/path", "192.168.1.255"]) {
      expect(printerPageUrl({ ip, https: true })).toBeNull();
    }
  });
});