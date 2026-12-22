import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  kitchenStatus: vi.fn(),
  requireKitchen: vi.fn(),
  requireStaff: vi.fn(),
  remember: vi.fn(),
  forget: vi.fn(),
  setRemembered: vi.fn(),
  matchesPin: vi.fn(),
  sessionUpdate: vi.fn(),
  sessionClear: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerOnlyFn: (fn: unknown) => fn,
  createServerFn: () => {
    let validate = (data: unknown): unknown => data;
    const builder = {
      inputValidator: (fn: (data: unknown) => unknown) => {
        validate = fn;
        return builder;
      },
      handler: (fn: (args: { data: unknown }) => unknown) =>
        (args: { data?: unknown } = {}) => fn({ data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({
  useSession: async () => ({ data: {}, update: mocks.sessionUpdate, clear: mocks.sessionClear }),
}));
vi.mock("@/lib/staff.server", () => ({
  kitchenAccessStatus: mocks.kitchenStatus,
  requireKitchenAccess: mocks.requireKitchen,
  requireStaff: mocks.requireStaff,
  rememberKitchenDevice: mocks.remember,
  forgetKitchenDevice: mocks.forget,
  setKitchenDeviceRemembered: mocks.setRemembered,
  staffCredentials: async () => ({ version: "v2" }),
  matchesStaffPin: mocks.matchesPin,
  matchesManagerPin: vi.fn(),
  staffSessionConfig: () => ({ password: "x", name: "staff" }),
  managerSessionConfig: () => ({ password: "x", name: "manager" }),
}));
vi.mock("@/lib/venue.server", () => ({
  venueAdmin: async () => ({ from: mocks.from }),
}));

import {
  kitchenStatus,
  listLiveOrders,
  lockKitchen,
  setOrderStatus,
  unlockKitchen,
} from "@/lib/kitchen.functions";
import { setOrderKitchenInfo } from "@/lib/menu.functions";

describe("Sessione limitata alla Cucina", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.kitchenStatus.mockResolvedValue({ unlocked: true, fullAccess: false, deviceRemembered: true });
    mocks.requireKitchen.mockResolvedValue(undefined);
    mocks.requireStaff.mockRejectedValue(new Error("Inserisci il PIN del personale"));
    mocks.matchesPin.mockResolvedValue(true);
    mocks.from.mockImplementation(() => ({
      select: mocks.select,
      update: mocks.update,
    }));
    mocks.update.mockReturnValue({
      eq: () => ({ in: async () => ({ error: null }) }),
    });
  });

  it("non presenta il tablet ricordato come accesso completo alle altre pagine", async () => {
    await expect(kitchenStatus()).resolves.toEqual({
      unlocked: false,
      kitchenUnlocked: true,
      fullAccess: false,
      deviceRemembered: true,
    });
  });

  it("ricorda il tablet solo dopo PIN corretto e con scelta esplicita", async () => {
    await unlockKitchen({ data: { pin: "1234", rememberKitchen: true, secure: true } });
    expect(mocks.remember).toHaveBeenCalledWith(
      expect.objectContaining({ rememberKitchen: true, secure: true }),
      "v2",
    );

    vi.clearAllMocks();
    mocks.matchesPin.mockResolvedValue(false);
    await expect(unlockKitchen({ data: { pin: "9999", rememberKitchen: true } })).resolves.toEqual({ ok: false });
    expect(mocks.remember).not.toHaveBeenCalled();
  });

  it("Esci dalla Cucina dimentica anche il tablet", async () => {
    await lockKitchen({ data: { secure: true, forgetKitchenDevice: true } });
    expect(mocks.sessionClear).toHaveBeenCalledTimes(2);
    expect(mocks.forget).toHaveBeenCalledWith(expect.objectContaining({ forgetKitchenDevice: true }));
  });

  it("consente Pronto/Consegnato e note/spunte con la sola sessione cucina", async () => {
    // setOrderStatus usa update().eq() senza .in(); setOrderKitchenInfo usa anche .in().
    mocks.update.mockImplementation(() => ({
      eq: () => {
        const result = { error: null, in: async () => ({ error: null }) };
        return Object.assign(Promise.resolve(result), result);
      },
    }));

    await setOrderStatus({ data: { id: "order-1", status: "ready" } });
    await setOrderKitchenInfo({
      data: { id: "order-1", partial_notes: ["Bevande pronte"], checked_items: ["a"], delivered_items: ["b"] },
    });

    expect(mocks.requireKitchen).toHaveBeenCalledTimes(2);
    expect(mocks.requireStaff).not.toHaveBeenCalled();
  });

  it("legge comande complete e storico con la sola sessione cucina", async () => {
    const chain = {
      in: vi.fn(() => chain),
      gte: vi.fn(() => chain),
      order: vi.fn(async () => ({ data: [{ id: "order-1", total: 7 }], error: null })),
    };
    mocks.select.mockReturnValue(chain);

    await expect(listLiveOrders({ data: { statuses: ["preparing", "done"] } })).resolves.toEqual([
      { id: "order-1", total: 7 },
    ]);
    expect(mocks.select).toHaveBeenCalledWith("*");
    expect(chain.in).toHaveBeenCalledWith("status", ["preparing", "done"]);
  });

  it("senza accesso cucina il pubblico resta limitato a numeri e stati pubblici", async () => {
    mocks.kitchenStatus.mockResolvedValue({ unlocked: false, fullAccess: false, deviceRemembered: false });
    const chain = {
      in: vi.fn(() => chain),
      gte: vi.fn(() => chain),
      order: vi.fn(async () => ({ data: [], error: null })),
    };
    mocks.select.mockReturnValue(chain);

    await listLiveOrders({ data: { statuses: ["preparing", "done"] } });
    expect(mocks.select).toHaveBeenCalledWith("id, order_number, status, created_at");
    expect(chain.in).toHaveBeenCalledWith("status", ["preparing"]);
  });
});
