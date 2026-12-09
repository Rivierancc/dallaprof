import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CashCloseModal } from "./cash-close-modal";
import { DEFAULT_FISCAL_CONFIG } from "@/lib/epson-fiscal";
import { hasVenueTotem, isTotemPausedByCash } from "@/lib/license";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
  useRouter: () => ({ invalidate: vi.fn(), navigate: vi.fn() }),
}));

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return { ...actual, useServerFn: (fn: unknown) => fn };
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Chiusura cassa nel Back Office", () => {
  it("blocca la chiusura e mostra avviso se esistono conti aperti", async () => {
    const runZ = vi.fn();
    const lockSession = vi.fn();
    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({
          cashTabsCount: 2,
          salaTabsCount: 1,
          totalOpen: 3,
          sampleLabels: ["Cliente 01", "Cliente 02", "Tavolo 4"],
        })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", auto: true })}
        runZReport={runZ}
        onLockSession={lockSession}
      />,
    );

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("3 conti aperti"));
    expect(screen.queryByRole("button", { name: /Avvia Chiusura Fiscale/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Chiudi cassa \(Modalità Demo\)/i })).toBeNull();
    expect(runZ).not.toHaveBeenCalled();
    expect(lockSession).not.toHaveBeenCalled();
  });

  it("esegue il Rapporto Z e porta la cassa in stato chiuso quando non ci sono conti aperti in modalità fiscale", async () => {
    const verifyStaff = vi.fn().mockResolvedValue(undefined);
    const runZ = vi.fn().mockResolvedValue(undefined);
    const lockSession = vi.fn().mockResolvedValue(undefined);
    const afterClosed = vi.fn().mockResolvedValue(undefined);

    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [] })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", https: false, auto: true })}
        verifyStaff={verifyStaff}
        runZReport={runZ}
        onLockSession={lockSession}
        onAfterClosed={afterClosed}
      />,
    );

    const btn = await screen.findByRole("button", { name: "Avvia Chiusura Fiscale e Chiudi cassa" });
    fireEvent.click(btn);

    await waitFor(() => expect(afterClosed).toHaveBeenCalledTimes(1));
    expect(verifyStaff).toHaveBeenCalledTimes(1);
    expect(runZ).toHaveBeenCalledWith(expect.objectContaining({ ip: "192.168.1.253", auto: true }), false);
    expect(lockSession).toHaveBeenCalledTimes(1);
  });

  it("non chiude la sessione se il Rapporto Z fallisce sulla stampante fiscale", async () => {
    const lockSession = vi.fn();
    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [] })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", https: false, auto: true })}
        verifyStaff={async () => {}}
        runZReport={async () => { throw new Error("Stampante fiscale non raggiungibile"); }}
        onLockSession={lockSession}
      />,
    );

    const btn = await screen.findByRole("button", { name: "Avvia Chiusura Fiscale e Chiudi cassa" });
    fireEvent.click(btn);

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Stampante fiscale non raggiungibile"));
    expect(lockSession).not.toHaveBeenCalled();
  });

  it("chiude senza Rapporto Z quando la cassa è in modalità demo", async () => {
    const runZ = vi.fn();
    const lockSession = vi.fn().mockResolvedValue(undefined);
    const afterClosed = vi.fn().mockResolvedValue(undefined);

    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [] })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", auto: false })}
        runZReport={runZ}
        onLockSession={lockSession}
        onAfterClosed={afterClosed}
      />,
    );

    const btn = await screen.findByRole("button", { name: "Chiudi cassa (Modalità Demo)" });
    fireEvent.click(btn);

    await waitFor(() => expect(afterClosed).toHaveBeenCalledTimes(1));
    expect(runZ).not.toHaveBeenCalled();
    expect(lockSession).toHaveBeenCalledTimes(1);
  });

  it("chiude la cassa senza Rapporto Z in modalità fiscale quando si sceglie di saltare la chiusura fiscale", async () => {
    const runZ = vi.fn();
    const lockSession = vi.fn().mockResolvedValue(undefined);
    const afterClosed = vi.fn().mockResolvedValue(undefined);

    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [] })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", auto: true })}
        verifyStaff={async () => {}}
        runZReport={runZ}
        onLockSession={lockSession}
        onAfterClosed={afterClosed}
      />,
    );

    const skip = await screen.findByRole("checkbox", { name: /senza chiusura fiscale/i }) as HTMLInputElement;
    expect(skip.checked).toBe(false);
    fireEvent.click(skip);
    expect(screen.queryByRole("button", { name: "Avvia Chiusura Fiscale e Chiudi cassa" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Chiudi cassa senza chiusura fiscale" }));

    await waitFor(() => expect(afterClosed).toHaveBeenCalledTimes(1));
    expect(runZ).not.toHaveBeenCalled();
    expect(lockSession).toHaveBeenCalledTimes(1);
  });

  it("non propone di saltare la chiusura fiscale in modalità demo", async () => {
    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [] })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, auto: false })}
      />,
    );
    await screen.findByRole("button", { name: "Chiudi cassa (Modalità Demo)" });
    expect(screen.queryByRole("checkbox", { name: /senza chiusura fiscale/i })).toBeNull();
  });

  it("mostra la casella di azzeramento numerazione Totem solo nei locali con Totem attivo e rispetta la scelta", async () => {
    const lockSession = vi.fn().mockResolvedValue(undefined);
    const afterClosed = vi.fn().mockResolvedValue(undefined);

    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [], hasTotem: true, totemSyncEnabled: true })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, auto: false })}
        onLockSession={lockSession}
        onAfterClosed={afterClosed}
      />,
    );

    const checkbox = await screen.findByRole("checkbox", { name: /Azzera la numerazione del Totem a 001/i }) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText(/standby a schermo oscurato/i)).toBeTruthy();

    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Chiudi cassa (Modalità Demo)" }));
    await waitFor(() => expect(afterClosed).toHaveBeenCalledTimes(1));
    expect(lockSession).toHaveBeenCalledWith({ resetOrderNumber: false });
  });

  it("nasconde la casella di azzeramento Totem nei locali senza Totem", async () => {
    const lockSession = vi.fn().mockResolvedValue(undefined);
    const afterClosed = vi.fn().mockResolvedValue(undefined);

    render(
      <CashCloseModal
        onClose={vi.fn()}
        fetchOpenAccounts={async () => ({ cashTabsCount: 0, salaTabsCount: 0, totalOpen: 0, sampleLabels: [], hasTotem: false, totemSyncEnabled: false })}
        readFiscal={() => ({ ...DEFAULT_FISCAL_CONFIG, auto: false })}
        onLockSession={lockSession}
        onAfterClosed={afterClosed}
      />,
    );

    const btn = await screen.findByRole("button", { name: "Chiudi cassa (Modalità Demo)" });
    expect(screen.queryByRole("checkbox", { name: /Azzera la numerazione del Totem/i })).toBeNull();
    fireEvent.click(btn);
    await waitFor(() => expect(afterClosed).toHaveBeenCalledTimes(1));
    expect(lockSession).toHaveBeenCalledWith({ resetOrderNumber: false });
  });
});

describe("Collegamento Totem e stato cassa", () => {
  it("riconosce quali locali hanno il Totem attivo", () => {
    expect(hasVenueTotem("fast_food", "alongside")).toBe(true);
    expect(hasVenueTotem("both", "alongside")).toBe(true);
    expect(hasVenueTotem("fast_food", "standalone")).toBe(false);
    expect(hasVenueTotem("restaurant", "alongside")).toBe(false);
  });

  it("oscura il Totem solo quando il collegamento è attivo e la cassa risulta chiusa", () => {
    const base = { state: "active" as const, plan: "annuale", expires_at: null, demo: { max_products: 6, orders: "real" as const, badge: false }, business_name: "Dalla Prof", cash_mode: "alongside" as const };
    expect(isTotemPausedByCash({ ...base, cash_totem_sync: true, cash_is_open: false })).toBe(true);
    expect(isTotemPausedByCash({ ...base, cash_totem_sync: true, cash_is_open: true })).toBe(false);
    expect(isTotemPausedByCash({ ...base, cash_totem_sync: false, cash_is_open: false })).toBe(false);
    expect(isTotemPausedByCash({ ...base, cash_mode: "off", cash_totem_sync: true, cash_is_open: false })).toBe(false);
  });
});