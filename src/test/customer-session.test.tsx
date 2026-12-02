import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerProvider } from "@/components/customer-session";
import { useCustomer } from "@/lib/customer-context";
import { StaffFullscreenButton } from "@/components/staff-display";

vi.mock("@tanstack/react-router", () => ({ useRouterState: () => "/cassa" }));
vi.mock("@/lib/menu.functions", () => ({ getLanguages: async () => ["IT", "EN"] }));

function SessionProbe() {
  const { language, orderType, setLanguage, setOrderType } = useCustomer();
  return <button onClick={() => { setLanguage("EN"); setOrderType("qui"); }}>
    {language}:{orderType ?? "none"}
  </button>;
}

beforeEach(() => { localStorage.clear(); });

describe("Shared customer session and staff fullscreen", () => {
  it("keeps preferences in the real provider when its children update", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = (key: string) => <QueryClientProvider client={client}>
      <CustomerProvider><SessionProbe key={key} /></CustomerProvider>
    </QueryClientProvider>;
    const view = render(tree("first"));
    fireEvent.click(screen.getByRole("button", { name: "IT:none" }));
    view.rerender(tree("updated"));
    expect(screen.getByRole("button", { name: "EN:qui" })).toBeInTheDocument();
  });

  it("connects the staff fullscreen control to the real root session", async () => {
    const requestFullscreen = vi.fn(async () => {});
    Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
    Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: requestFullscreen });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><CustomerProvider>
      <StaffFullscreenButton />
    </CustomerProvider></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Schermo intero" }));
    await waitFor(() => expect(requestFullscreen).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});