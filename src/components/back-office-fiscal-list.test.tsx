import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { BackOfficeFiscalList } from "./back-office-fiscal-list";
import { DEFAULT_FISCAL_CONFIG, fiscalConfigKey, fiscalZReportXml, type ExtraFiscalPrinter, type FiscalConfig } from "@/lib/epson-fiscal";

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });

function Harness({ initial, verifyStaff }: { initial: FiscalConfig; verifyStaff: () => Promise<void> }) {
  const [primary, setPrimary] = useState<FiscalConfig>(initial);
  const [extras, setExtras] = useState<ExtraFiscalPrinter[]>([]);
  return (
    <BackOfficeFiscalList
      primary={primary}
      extras={extras}
      onPrimaryChange={setPrimary}
      onExtrasChange={setExtras}
      verifyStaff={verifyStaff}
    />
  );
}

describe("Chiusura fiscale giornaliera (Rapporto Z) e modalità prova nel Back Office", () => {
  it("spegne e riaccende il cassetto salvando subito senza contattare Epson né spegnere il fiscale", () => {
    const request = vi.fn(); vi.stubGlobal("fetch", request);
    render(<Harness initial={{ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", auto: true }} verifyStaff={async () => {}} />);
    const toggle = screen.getByRole("switch", { name: "Apertura automatica cassetto" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    const saved = JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}");
    expect(saved.drawerAuto).toBe(false); expect(saved.auto).toBe(true); expect(saved.ip).toBe("192.168.1.253");
    fireEvent.click(toggle);
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}").drawerAuto).toBe(true);
    expect(request).not.toHaveBeenCalled();
  });
  it("chiede conferma prima di inviare il Rapporto Z e trasmette solo dopo conferma", async () => {
    const verifyStaff = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn()
      .mockResolvedValueOnce(new Response('<response success="true"><addInfo><fpStatus>00110</fpStatus></addInfo></response>'))
      .mockResolvedValueOnce(new Response('<response success="true" status="0" />'))
      .mockResolvedValueOnce(new Response('<response success="true"><addInfo><fpStatus>00110</fpStatus></addInfo></response>'))
      .mockResolvedValueOnce(new Response('<response success="true"><addInfo><rtDailyOpen>0</rtDailyOpen><rtFileToSend>0</rtFileToSend><rtFileRejected>0</rtFileRejected></addInfo></response>'));
    vi.stubGlobal("fetch", request);

    render(<Harness initial={{ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", https: false }} verifyStaff={verifyStaff} />);

    fireEvent.click(screen.getByRole("button", { name: "Chiusura fiscale giornaliera (Rapporto Z)" }));
    expect(request).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog", { name: "Conferma chiusura fiscale giornaliera" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Conferma Chiusura Z" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Rapporto Z"));

    expect(verifyStaff).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenNthCalledWith(
      2,
      "http://192.168.1.253/cgi-bin/fpmate.cgi?devid=local_printer&timeout=60000",
      expect.objectContaining({ body: fiscalZReportXml(1) }),
    );
  });

  it("chiede un avviso di conferma prima di passare alla modalità fiscale e torna subito in demo allo spegnimento", () => {
    render(<Harness initial={{ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", https: false, auto: false }} verifyStaff={async () => {}} />);
    const toggle = screen.getByRole("checkbox", { name: /Emetti scontrino fiscale al pagamento/i }) as HTMLInputElement;
    expect(toggle.checked).toBe(false);

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(false);
    expect(screen.getByRole("alertdialog", { name: "Conferma attivazione modalità fiscale" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Resta in Modalità Demo" }));
    expect(toggle.checked).toBe(false);
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}").auto).not.toBe(true);

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "Attiva Modalità Fiscale" }));
    expect(toggle.checked).toBe(true);
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}").auto).toBe(true);

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(false);
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}").auto).toBe(false);
  });
});