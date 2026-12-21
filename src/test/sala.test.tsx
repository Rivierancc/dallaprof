import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  loaderData: {
    on: true,
    me: { label: "Tablet 1", waiter: "Franco" },
    settings: { tables: 2, table_required: true },
    tablets: [],
  },
  tabs: [
    {
      id: "tab-1",
      label: "1",
      opened_at: "2026-12-21T11:00:00.000Z",
      total: 8.5,
      covers: 2,
      orders: [],
    },
    {
      id: "tab-3",
      label: "3",
      opened_at: "2026-12-21T11:05:00.000Z",
      total: 12,
      covers: 2,
      orders: [
        {
          id: "order-ready",
          status: "ready",
          created_at: "2026-12-21T11:05:00.000Z",
          items: [{ qty: 1, name: "Pronto" }],
        },
      ],
    },
    {
      id: "tab-4",
      label: "4",
      opened_at: "2026-12-21T11:06:00.000Z",
      total: 6,
      covers: 1,
      orders: [
        {
          id: "order-preparing",
          status: "preparing",
          created_at: "2026-12-21T11:06:00.000Z",
          items: [{ qty: 1, name: "In corso" }],
        },
      ],
    },
  ],
  menu: {
    categories: [{ id: "cat-1", name: "Primi", name_tr: null }],
    products: [
      {
        id: "product-1",
        name: "Piatto lungo di prova",
        price: 8.5,
        category_id: "cat-1",
        sold_out: false,
      },
    ],
  },
  salaLogin: vi.fn(),
  salaLogout: vi.fn(),
  salaState: vi.fn(),
  salaStatus: vi.fn(),
  openTab: vi.fn(),
  sendComanda: vi.fn(),
  markServed: vi.fn(),
  setCovers: vi.fn(),
  invalidateQueries: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    ...options,
    useLoaderData: () => fixture.loaderData,
  }),
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: string[] }) =>
    options.queryKey[0] === "sala"
      ? { data: fixture.tabs, isPending: false, isError: false }
      : { data: fixture.menu, isPending: false, isError: false },
  useQueryClient: () => ({ invalidateQueries: fixture.invalidateQueries }),
}));
vi.mock("@/lib/sala.functions", () => ({
  salaLogin: fixture.salaLogin,
  salaLogout: fixture.salaLogout,
  salaState: fixture.salaState,
  salaStatus: fixture.salaStatus,
  openTab: fixture.openTab,
  sendComanda: fixture.sendComanda,
  markServed: fixture.markServed,
  setCovers: fixture.setCovers,
}));
vi.mock("@/lib/menu", () => ({
  euro: (amount: number) => `€${amount.toFixed(2)}`,
  menuQueryOptions: { queryKey: ["menu"] },
}));
vi.mock("@/lib/customer", () => ({ translatedFor: (name: string) => name }));
vi.mock("@/lib/gate", () => ({ gateFlags: () => ({}) }));
vi.mock("@/components/text-scale", () => ({ useTextScale: () => ({ index: 0, change: vi.fn() }) }));

import { Sala } from "@/routes/sala";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
  fixture.sendComanda.mockResolvedValue(undefined);
});

describe("Sala chiara", () => {
  it("mostra gli stati dei tavoli e mantiene cliccabili prodotti e invio comanda", async () => {
    render(<Sala />);

    expect(document.querySelector("main.sala-page")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1: OCCUPATO" })).toHaveAttribute(
      "data-state",
      "occupied",
    );
    expect(screen.getByRole("button", { name: "2: LIBERO" })).toHaveAttribute("data-state", "free");
    expect(screen.getByRole("button", { name: "3: PRONTO" })).toHaveAttribute(
      "data-state",
      "ready",
    );
    expect(screen.getByRole("button", { name: "4: IN CORSO" })).toHaveAttribute(
      "data-state",
      "preparing",
    );

    fireEvent.click(screen.getByRole("button", { name: "1: OCCUPATO" }));
    expect(screen.getByRole("button", { name: "Invia in cucina" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Piatto lungo di prova/ }));
    expect(screen.getByRole("button", { name: /Invia in cucina/ })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: /Invia in cucina/ }));
    await waitFor(() =>
      expect(fixture.sendComanda).toHaveBeenCalledWith({
        data: {
          tabId: "tab-1",
          lines: [
            { productId: "product-1", name: "Piatto lungo di prova", price: 8.5, qty: 1, note: "" },
          ],
        },
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Comanda inviata");
  });
});
