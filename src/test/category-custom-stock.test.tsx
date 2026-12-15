import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryCustom, IngredientsPanel } from "@/components/ingredients-panel";
import type { MenuCategory, MenuIngredient } from "@/lib/menu.functions";

vi.mock("@/lib/menu.functions", () => ({}));
vi.mock("@/lib/translate.functions", () => ({}));
vi.mock("@/components/translations-editor", () => ({ TranslationsEditor: () => null }));

const category: MenuCategory = {
  id: "crepe", slug: "crepe", name: "Crepe salate", image: "", image_path: "", position: 0,
  custom_kind: "salato", custom_price: 5, custom_title: "Crea la tua crêpe salata",
  custom_title_en: "", custom_title_fr: "", custom_title_es: "", custom_title_de: "", custom_title_ar: "",
  custom_excluded: [], name_tr: {}, strip: 0, cash_color: "",
};
const food = (name: string, extra: Partial<MenuIngredient> = {}): MenuIngredient => ({
  id: name, name, name_en: "", name_fr: "", name_es: "", name_de: "", name_ar: "",
  kind: "salato", group: "", price: 1, available: true, position: 0, allergens: [], frozen: false,
  stock_only: false, stock_mode: "pezzi", stock_qty: 0, stock_min: 0, stock_state: "ok",
  stock_pack_grams: 0, stock_extra_qty: 0, expiry_date: null, ...extra,
});

describe("elenchi ingredienti separati dal magazzino", () => {
  it.each(["salato", "dolce"] as const)("nasconde gli articoli di magazzino nell'elenco %s senza nascondere ingredienti non disponibili", (kind) => {
    render(<IngredientsPanel only={kind} ingredients={[
      food("Ingrediente disponibile", { kind }),
      food("Ingrediente esaurito", { kind, available: false }),
      food("Acqua minerale", { kind, stock_only: true }),
      food("Cialda caffè", { kind, stock_only: true }),
    ]} refresh={vi.fn()} />);
    expect(screen.getByText("Ingrediente disponibile · € 1,00")).toBeDefined();
    expect(screen.getByText("Ingrediente esaurito · € 1,00")).toBeDefined();
    expect(screen.queryByText(/Acqua minerale/)).toBeNull();
    expect(screen.queryByText(/Cialda caffè/)).toBeNull();
  });
  it("esclude il magazzino anche dalla visualizzazione con entrambi gli elenchi", () => {
    render(<IngredientsPanel ingredients={[
      food("Acqua minerale", { stock_only: true }),
      food("Cialda caffè", { kind: "dolce", stock_only: true }),
    ]} refresh={vi.fn()} />);
    expect(screen.queryByText(/Acqua minerale/)).toBeNull();
    expect(screen.queryByText(/Cialda caffè/)).toBeNull();
  });
});

describe("ingredienti configurabili delle crêpe salate", () => {
  it("nasconde tutti i pani e filtra anche i prezzi per nome o gruppo", () => {
    render(<CategoryCustom c={category} ingredients={[
      food("Pane hamburger", { group: "Pane" }), food("Piadina", { group: "Pane" }),
      food("Brie", { group: "Formaggi" }), food("Prosciutto", { group: "Salumi" }),
    ]} refresh={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "▼ Apri" }));
    expect(screen.queryByLabelText("Prezzo Pane hamburger")).toBeNull();
    expect(screen.queryByLabelText("Prezzo Piadina")).toBeNull();
    fireEvent.change(screen.getByLabelText("Cerca ingrediente o gruppo"), { target: { value: "FORMAGGI" } });
    expect(screen.getByLabelText("Prezzo Brie")).toBeDefined();
    expect(screen.queryByLabelText("Prezzo Prosciutto")).toBeNull();
    fireEvent.change(screen.getByLabelText("Cerca ingrediente o gruppo"), { target: { value: "prosciutto" } });
    expect(screen.getByLabelText("Prezzo Prosciutto")).toBeDefined();
    expect(screen.queryByLabelText("Prezzo Brie")).toBeNull();
  });
  it("esclude le bevande di magazzino senza perdere farciture escluse o non disponibili", () => {
    render(<CategoryCustom c={{ ...category, custom_excluded: ["Brie"] }} ingredients={[
      food("Stracchino"), food("Brie", { available: false }),
      food("Coca cola", { stock_only: true }), food("Acqua minerale", { stock_only: true }),
      food("Birra", { stock_only: true }), food("Nutella", { kind: "dolce" }),
    ]} refresh={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "▼ Apri" }));
    expect(screen.getByRole("button", { name: /✓ Stracchino/, hidden: true })).toBeDefined();
    expect(screen.getByRole("button", { name: /✕ Brie/, hidden: true })).toBeDefined();
    for (const name of ["Coca cola", "Acqua minerale", "Birra", "Nutella"]) {
      expect(screen.queryByRole("button", { name: new RegExp(name), hidden: true })).toBeNull();
      expect(screen.queryByLabelText(`Prezzo ${name}`)).toBeNull();
    }
    expect(screen.getByLabelText("Prezzo Stracchino")).toBeDefined();
  });
});