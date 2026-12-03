import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KitchenSettingsMenu } from "@/components/kitchen-settings-menu";
import { StaffChip } from "@/components/staff-nav";

describe("Comandi nel menu Cucina", () => {
  it("permette di usare i comandi aprendo l'ingranaggio e di richiuderlo", () => {
    const changeText = vi.fn();
    const exit = vi.fn();
    render(<KitchenSettingsMenu>
      <StaffChip onClick={changeText} aria-label="Ingrandisci il testo">Testo</StaffChip>
      <StaffChip onClick={exit} aria-label="Esci">Esci</StaffChip>
    </KitchenSettingsMenu>);
    expect(screen.queryByRole("button", { name: "Ingrandisci il testo" })).toBeNull();
    const settings = screen.getByRole("button", { name: "Impostazioni cucina" });
    fireEvent.click(settings);
    fireEvent.click(screen.getByRole("button", { name: "Ingrandisci il testo" }));
    expect(changeText).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Esci" }));
    expect(exit).toHaveBeenCalledOnce();
    fireEvent.click(settings);
    expect(screen.queryByRole("button", { name: "Ingrandisci il testo" })).toBeNull();
  });

  it("permette di accendere la miniatura display dall'ingranaggio", () => {
    const toggleDisplay = vi.fn();
    render(<KitchenSettingsMenu>
      <StaffChip onClick={toggleDisplay} aria-pressed={false} aria-label="Accendi miniatura display">📺 Display</StaffChip>
    </KitchenSettingsMenu>);
    fireEvent.click(screen.getByRole("button", { name: "Impostazioni cucina" }));
    const btn = screen.getByRole("button", { name: "Accendi miniatura display" });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(btn);
    expect(toggleDisplay).toHaveBeenCalledOnce();
  });
});