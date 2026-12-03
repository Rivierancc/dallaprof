import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MenuSettingsMenu } from "@/components/menu-settings-menu";
import { StaffChip } from "@/components/staff-nav";

describe("Comandi nel menu Gestione menu", () => {
  it("raccoglie i comandi sotto l'ingranaggio Impostazioni e permette di usarli", () => {
    const onText = vi.fn();
    const onTranslate = vi.fn();
    const onFocusView = vi.fn();
    const onExit = vi.fn();

    render(
      <MenuSettingsMenu>
        <a href="/cerca-piatti">🔍 Cerca piatti</a>
        <a href="/admin">⚙️ Admin</a>
        <a href="/manuale">📖 Manuale</a>
        <a href="/cucina">🍳 Cucina</a>
        <a href="/">← Totem</a>
        <StaffChip onClick={onText} aria-label="Ingrandisci il testo">🔠 Testo: Normale</StaffChip>
        <StaffChip onClick={onTranslate}>🌍 Traduci menu con IA</StaffChip>
        <StaffChip onClick={onFocusView}>In una pagina a sé</StaffChip>
        <StaffChip onClick={onExit} aria-label="Esci">🚪 Esci</StaffChip>
      </MenuSettingsMenu>,
    );

    expect(screen.queryByRole("link", { name: "🔍 Cerca piatti" })).toBeNull();
    expect(screen.queryByRole("button", { name: "🌍 Traduci menu con IA" })).toBeNull();

    const settings = screen.getByRole("button", { name: "Impostazioni gestione menu" });
    fireEvent.click(settings);

    expect(screen.getByRole("link", { name: "🔍 Cerca piatti" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "⚙️ Admin" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "📖 Manuale" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "🍳 Cucina" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "← Totem" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ingrandisci il testo" }));
    expect(onText).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "🌍 Traduci menu con IA" }));
    expect(onTranslate).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "In una pagina a sé" }));
    expect(onFocusView).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Esci" }));
    expect(onExit).toHaveBeenCalledOnce();

    fireEvent.click(settings);
    expect(screen.queryByRole("link", { name: "🔍 Cerca piatti" })).toBeNull();
  });
});