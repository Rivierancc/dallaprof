import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/totem-pranks", () => ({
  PranksSettings: () => <div>Impostazioni scherzetti</div>,
}));

const { AdminTabs } = await import("@/routes/admin.index");

describe("Navigazione delle tessere Admin", () => {
  it("mantiene cliccabili categorie, cartelle e sottocategorie", () => {
    render(<AdminTabs ro={false} menu={{ categories: [] }} refresh={async () => undefined} />);

    for (const label of [
      "Totem e schermo",
      "Menu e catalogo",
      "Locale e cucina",
      "Clienti e sconti",
    ]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(label) }));
      expect(screen.getByRole("navigation", { name: `Sottocategorie ${label}` })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "← Categorie Admin" }));
    }

    fireEvent.click(screen.getByRole("button", { name: /Totem e schermo/ }));
    fireEvent.click(screen.getByRole("button", { name: /Comunicazioni ai clienti/ }));
    fireEvent.click(screen.getByRole("button", { name: /Scherzetti sul totem/ }));
    expect(screen.getByText("Impostazioni scherzetti")).toBeTruthy();
  });
});
