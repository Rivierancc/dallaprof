import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "@/lib/menu";

const state = vi.hoisted(() => ({
  fullscreen: false, enterKiosk: vi.fn(async () => true), exitKiosk: vi.fn(async () => {}), kioskError: "",
  features: { displayTill: true, displayKitchen: true, partial: true },
  orders: [] as Order[],
}));
vi.mock("@/lib/customer-context", () => ({ useCustomer: () => state }));
vi.mock("@/components/kitchen-features", () => ({ useKitchenFeatures: () => state.features }));
vi.mock("@/hooks/use-orders", () => ({ useLiveOrders: () => state.orders }));
vi.mock("@/lib/venue-mode", () => ({ useCustomerDisplayAllowed: () => true, useRestaurantOnly: () => false }));
import { StaffDisplayPreview, StaffFullscreenButton } from "@/components/staff-display";

beforeEach(() => {
  vi.clearAllMocks();
  state.fullscreen = false;
  state.features = { displayTill: true, displayKitchen: true, partial: true };
  state.orders = [];
  localStorage.clear();
});

describe("Schermo intero personale", () => {
  it("entra direttamente senza richiedere un codice", () => {
    render(<StaffFullscreenButton />);
    fireEvent.click(screen.getByRole("button", { name: "Schermo intero" }));
    expect(state.enterKiosk).toHaveBeenCalledOnce();
    expect(state.exitKiosk).not.toHaveBeenCalled();
  });
  it("esce direttamente senza richiedere un codice", () => {
    state.fullscreen = true;
    render(<StaffFullscreenButton />);
    fireEvent.click(screen.getByRole("button", { name: "Esci da schermo intero" }));
    expect(state.exitKiosk).toHaveBeenCalledOnce();
    expect(state.enterKiosk).not.toHaveBeenCalled();
  });
});

describe("Miniatura Display", () => {
  it("salva le regolazioni e le rilegge solo nella pagina corretta", () => {
    localStorage.setItem("staff-display-layout-cassa", JSON.stringify({ floating: true, x: 80, y: 90, width: 500, height: 320, opacity: 45 }));
    const view = render(<StaffDisplayPreview page="cassa" />);
    expect(JSON.parse(localStorage.getItem("staff-display-layout-cassa") || "{}")).toMatchObject({ x: 80, y: 90, width: 500, height: 320, opacity: 45 });
    view.rerender(<StaffDisplayPreview page="cucina" />);
    expect(JSON.parse(localStorage.getItem("staff-display-layout-cucina") || "{}")).toMatchObject({ floating: false, opacity: 100 });
    fireEvent.click(screen.getByRole("button", { name: "Sposta miniatura" }));
    expect(JSON.parse(localStorage.getItem("staff-display-layout-cucina") || "{}")).toMatchObject({ floating: true });
    fireEvent.click(screen.getByRole("button", { name: "Ripristina miniatura" }));
    expect(JSON.parse(localStorage.getItem("staff-display-layout-cucina") || "{}")).toMatchObject({ floating: false, opacity: 100 });
  });
  it("rispetta le impostazioni separate delle due pagine", () => {
    state.features.displayTill = false;
    const view = render(<StaffDisplayPreview page="cassa" />);
    expect(screen.queryByRole("region", { name: "Miniatura Display" })).toBeNull();
    view.rerender(<StaffDisplayPreview page="cucina" />);
    expect(screen.getByRole("region", { name: "Miniatura Display" })).toBeInTheDocument();
    state.features.displayKitchen = false;
    view.rerender(<StaffDisplayPreview page="cucina" />);
    expect(screen.queryByRole("region", { name: "Miniatura Display" })).toBeNull();
  });
  it("permette di accendere o spegnere la miniatura dalla pagina cucina", () => {
    state.features.displayKitchen = false;
    const view = render(<StaffDisplayPreview page="cucina" enabled={true} />);
    expect(screen.getByRole("region", { name: "Miniatura Display" })).toBeInTheDocument();
    view.rerender(<StaffDisplayPreview page="cucina" enabled={false} />);
    expect(screen.queryByRole("region", { name: "Miniatura Display" })).toBeNull();
  });
  it("rilegge il passaggio reale dei dati da preparazione a pronto", () => {
    const order: Order = { id: "order", order_number: 62, dine_option: "qui", items: [], total: 10, status: "preparing", created_at: "2026-11-07T22:00:00Z", partial_notes: ["Bevande pronte"] };
    state.orders = [order];
    const view = render(<StaffDisplayPreview page="cucina" />);
    expect(screen.getByText("062").closest("section")?.querySelector("h2")?.textContent).toBe("In preparazione");
    expect(screen.getByText("✓ Bevande pronte")).toBeInTheDocument();
    state.orders = [{ ...order, status: "ready" }];
    view.rerender(<StaffDisplayPreview page="cucina" />);
    expect(screen.getByText("062").closest("section")?.querySelector("h2")?.textContent).toBe("Pronto ✓");
    expect(screen.queryByText("✓ Bevande pronte")).toBeNull();
  });
});