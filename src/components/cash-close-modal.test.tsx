import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CashCloseModal } from "./cash-close-modal";
import { DEFAULT_FISCAL_CONFIG } from "@/lib/epson-fiscal";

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
});