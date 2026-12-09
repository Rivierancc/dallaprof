import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FiscalPrinter } from "./fiscal-printer";
import { fiscalConfigKey, fiscalXml } from "@/lib/epson-fiscal";

// Un locale qualsiasi: Dalla Prof ha un predefinito fiscale proprio, provato in epson-fiscal.test.ts.
beforeEach(() => { window.history.replaceState({}, "", "/iemme/cassa"); });
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); window.history.replaceState({}, "", "/"); });

describe("comandi locali protetti dal controllo del personale", () => {
  it("non contatta il registratore se l’accesso personale è scaduto", async () => {
    const verifyStaff = vi.fn().mockRejectedValue(new Error("Accesso scaduto"));
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    render(<FiscalPrinter verifyStaff={verifyStaff} />);
    fireEvent.click(screen.getByRole("button", { name: "Stampante fiscale" }));
    fireEvent.click(screen.getByRole("button", { name: "Verifica collegamento" }));
    await waitFor(() => expect(verifyStaff).toHaveBeenCalledTimes(1));
    expect(request).not.toHaveBeenCalled();
  });
  it("salva separatamente e invia la prova solo dopo conferma e controllo stato", async () => {
    const verifyStaff = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn()
      .mockResolvedValueOnce(new Response('<response success="true"><addInfo><fpStatus>00110</fpStatus></addInfo></response>'))
      .mockResolvedValueOnce(new Response('<response success="true" status="0" />'));
    vi.stubGlobal("fetch", request);
    render(<FiscalPrinter verifyStaff={verifyStaff} />);
    fireEvent.click(screen.getByRole("button", { name: "Stampante fiscale" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Indirizzo IP fiscale" }), { target: { value: "192.168.1.60" } });
    fireEvent.click(screen.getByRole("button", { name: "Salva impostazioni" }));
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}")).toEqual({ ip: "192.168.1.60", https: true, operator: 1, department: 1, auto: false });
    expect(localStorage.getItem("epson-printer")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Prova non fiscale…" }));
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Conferma prova non fiscale" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(verifyStaff).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenLastCalledWith(expect.stringContaining("192.168.1.60/cgi-bin/fpmate.cgi"), expect.objectContaining({ body: fiscalXml("test", 1) }));
  });
  it("chiude la schermata fiscale con il pulsante visibile in fondo", () => {
    render(<FiscalPrinter verifyStaff={async () => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Stampante fiscale" }));
    fireEvent.click(screen.getByRole("button", { name: "Chiudi e torna alla cassa" }));
    expect(screen.queryByRole("heading", { name: "Epson FP-81II RT" })).toBeNull();
  });
  it("attiva e disattiva l’emissione fiscale per le prove salvando subito", () => {
    const onConfigChange = vi.fn();
    render(<FiscalPrinter verifyStaff={async () => {}} onConfigChange={onConfigChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Stampante fiscale" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Indirizzo IP fiscale" }), { target: { value: "192.168.1.253" } });
    const toggle = screen.getByRole("checkbox", { name: "Emetti scontrino fiscale al pagamento" });
    expect((toggle as HTMLInputElement).checked).toBe(false);
    fireEvent.click(toggle);
    expect((toggle as HTMLInputElement).checked).toBe(true);
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}").auto).toBe(true);
    fireEvent.click(toggle);
    expect((toggle as HTMLInputElement).checked).toBe(false);
    expect(JSON.parse(localStorage.getItem(fiscalConfigKey(window.location.pathname)) ?? "{}").auto).toBe(false);
    expect(onConfigChange).toHaveBeenLastCalledWith(expect.objectContaining({ ip: "192.168.1.253", auto: false }));
  });
});