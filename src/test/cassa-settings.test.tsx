import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CassaSettingsMenu } from "@/components/cassa-settings-menu";

describe("Menu impostazioni in Cassa", () => {
  it("raccoglie tutti i pulsanti di configurazione sotto l'ingranaggio Impostazioni", () => {
    const onCycleTextScale = vi.fn();
    const onTogglePrinters = vi.fn();
    const onOpenFiscal = vi.fn();
    const onToggleSplit = vi.fn();
    const onOpenWorkspace = vi.fn();

    render(
      <CassaSettingsMenu
        textScaleLabel="Normale"
        onCycleTextScale={onCycleTextScale}
        showPrinters={false}
        hasAnyPrinter={true}
        onTogglePrinters={onTogglePrinters}
        fiscalActive={false}
        fiscalConfigured={true}
        onOpenFiscal={onOpenFiscal}
        split={false}
        onToggleSplit={onToggleSplit}
        onOpenWorkspace={onOpenWorkspace}
      />,
    );

    expect(screen.queryByRole("button", { name: "Stampanti Epson" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Impostazioni cassa" }));

    expect(screen.getByRole("button", { name: "Gestione cassa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ingrandisci il testo" })).toHaveTextContent("Normale");
    expect(screen.getByRole("button", { name: "Stampanti Epson" })).toHaveTextContent("✓");
    expect(screen.getByRole("button", { name: "Stampante fiscale" })).toHaveTextContent("Fiscale (spento)");
    expect(screen.getByRole("button", { name: "Mostra la cucina accanto alla cassa" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ingrandisci il testo" }));
    expect(onCycleTextScale).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Mostra la cucina accanto alla cassa" }));
    expect(onToggleSplit).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Stampante fiscale" }));
    expect(onOpenFiscal).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Stampante fiscale" })).toBeNull();
  });
});