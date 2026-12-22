import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  unlock: vi.fn(),
  setRemembered: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ invalidate: mocks.invalidate }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/kitchen.functions", () => ({
  unlockKitchen: mocks.unlock,
  unlockManager: vi.fn(),
  setKitchenDeviceRemembered: mocks.setRemembered,
}));

import { PinPad } from "@/components/pin-pad";
import { KitchenDeviceAccessSettings } from "@/components/kitchen-device-access";

describe("PIN tablet cucina", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.unlock.mockResolvedValue({ ok: true });
  });

  it("mostra la casella ricordo solo quando è la Cucina a chiederla", () => {
    const { rerender } = render(<PinPad title="Cucina" rememberKitchen />);
    expect(screen.getByLabelText(/Non chiedere più il PIN su questo tablet/)).toBeTruthy();

    rerender(<PinPad title="Admin" />);
    expect(screen.queryByLabelText(/Non chiedere più il PIN su questo tablet/)).toBeNull();
  });

  it("invia il ricordo solo se la casella è spuntata prima del PIN corretto", async () => {
    render(<PinPad title="Cucina" rememberKitchen />);
    fireEvent.click(screen.getByLabelText(/Non chiedere più il PIN su questo tablet/));
    for (const key of ["1", "2", "3", "4", "OK"]) {
      fireEvent.click(screen.getByRole("button", { name: key }));
    }
    await waitFor(() => expect(mocks.unlock).toHaveBeenCalled());
    expect(mocks.unlock.mock.calls[0]?.[0].data).toMatchObject({
      pin: "1234",
      rememberKitchen: true,
    });
  });

  it("nelle Impostazioni mostra lo stato e permette di dimenticare il tablet", async () => {
    mocks.setRemembered.mockResolvedValue({
      unlocked: false,
      fullAccess: false,
      deviceRemembered: false,
    });
    render(<KitchenDeviceAccessSettings initialRemembered fullAccess={false} />);
    expect(screen.getByText(/non richiesto \(tablet ricordato\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Richiedi di nuovo il PIN su questo tablet" }));

    await waitFor(() => expect(mocks.setRemembered).toHaveBeenCalled());
    expect(mocks.setRemembered.mock.calls[0]?.[0].data).toMatchObject({ enabled: false });
    expect(await screen.findByText(/Tablet dimenticato/)).toBeTruthy();
    expect(mocks.invalidate).toHaveBeenCalled();
  });

  it("non permette di attivare il ricordo dalla sola sessione cucina", () => {
    render(<KitchenDeviceAccessSettings initialRemembered={false} fullAccess={false} />);
    expect(screen.getByText(/PIN Cucina su questo tablet: richiesto/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Non chiedere più il PIN su questo tablet" })).toBeDisabled();
    expect(screen.getByText(/serve prima il PIN completo/)).toBeTruthy();
  });
});
