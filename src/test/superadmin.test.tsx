import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return { ...actual, useRouter: () => ({ invalidate: vi.fn() }) };
});
vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return { ...actual, useServerFn: () => vi.fn() };
});
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useQueryClient: () => ({ invalidateQueries: vi.fn(), removeQueries: vi.fn() }),
    useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => ({
      data:
        queryKey[0] === "venues"
          ? [
              {
                id: "venue-1",
                name: "Trattoria con un nome molto lungo",
                slug: "trattoria-lunga",
                status: "active",
                mode: "fast_food",
                plan: "prova",
                expires_at: null,
                active_tablets: 0,
                max_tablets: null,
                cash_mode: "alongside",
                invoice_mode: "off",
              },
            ]
          : {},
      refetch: vi.fn(),
      error: null,
    }),
  };
});

import { Venues } from "@/routes/superadmin";

afterEach(() => cleanup());

describe("Super Admin theme", () => {
  it("renders the light venue tile and keeps the main actions enabled", () => {
    render(<Venues />);

    expect(document.querySelector(".superadmin-page")).toBeInTheDocument();
    expect(
      document.querySelector('.superadmin-venue-card[data-status="active"]'),
    ).toBeInTheDocument();
    expect(screen.getByText("Trattoria con un nome molto lungo")).toBeInTheDocument();

    for (const name of [
      "+ Nuovo locale",
      "🔑 Password e Face ID",
      "📖 Manuale fornitore",
      "Esci",
      "📊 Attività",
      "Licenza e dati",
      "Presentazione",
    ]) {
      expect(screen.getByRole("button", { name })).toBeEnabled();
    }

    fireEvent.click(screen.getByRole("button", { name: "+ Nuovo locale" }));
    expect(screen.getByText("Nome del locale *")).toBeInTheDocument();

    cleanup();
    render(<Venues />);
    fireEvent.click(screen.getByRole("button", { name: "Presentazione" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
