import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanPrinterIp,
  cleanVenuePrinters,
  printTotemTicket,
  resolvePrinters,
  ticketXml,
  totemTicketXml,
} from "@/lib/epson";
import type { Order } from "@/lib/menu";

const mockGetBanner = vi.fn(async () => ({
  printers: {
    totem: { ip: "192.168.1.8", https: true, auto: true },
    kitchen: { ip: "192.168.1.9", https: true, auto: true },
  },
}));
type SaveBannerCall = { data: { settings: { printers: { totem: { ip: string }; kitchen: { ip: string } } } } };
const mockSaveBanner = vi.fn<(arg: SaveBannerCall) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));

vi.mock("@/lib/menu.functions", () => ({
  getBanner: () => mockGetBanner(),
  saveBanner: (arg: SaveBannerCall) => mockSaveBanner(arg),
}));

const { PrintersPanel } = await import("@/components/printers-panel");

const SAMPLE_ORDER: Order = {
  id: "00000000-0000-0000-0000-000000000042",
  order_number: 7,
  dine_option: "asporto",
  items: [{ id: "1", name: "Classic Burger", price: 9.5, qty: 2, extras: ["Bacon"] }],
  total: 20.5,
  status: "awaiting_payment",
  created_at: "2026-12-02T13:05:00.000Z",
};

describe("due stampanti Epson (Totem e Cucina)", () => {
  it("pulisce gli indirizzi IP rimuovendo protocollo, spazi e barre", () => {
    expect(cleanPrinterIp("  https://192.168.1.8/cgi-bin ")).toBe("192.168.1.8");
    expect(cleanPrinterIp("http://192.168.1.25/")).toBe("192.168.1.25");
  });

  it("mantiene separate Stampante Totem (spenta di default) e Stampante Cucina (accesa di default)", () => {
    const empty = cleanVenuePrinters(undefined);
    expect(empty.totem).toEqual({ ip: "", https: true, auto: false });
    expect(empty.kitchen).toEqual({ ip: "", https: true, auto: true });

    const two = cleanVenuePrinters({
      totem: { ip: "192.168.1.8", https: true, auto: true },
      kitchen: { ip: "192.168.1.9", https: false, auto: true },
    });
    expect(two.totem.ip).toBe("192.168.1.8");
    expect(two.totem.auto).toBe(true);
    expect(two.kitchen.ip).toBe("192.168.1.9");
    expect(two.kitchen.https).toBe(false);
  });

  it("recupera la vecchia stampante cucina salvata sul dispositivo se quella condivisa è vuota", () => {
    const resolved = resolvePrinters({}, { ip: "192.168.1.50", https: true, auto: true });
    expect(resolved.kitchen.ip).toBe("192.168.1.50");
    expect(resolved.totem.ip).toBe("");
  });

  it("formatta il talloncino Totem con numero ordine, pagamento, totale e consegna in cassa", () => {
    const xml = totemTicketXml({
      ...SAMPLE_ORDER,
      payment_method: "cash",
      discount: 1.5,
    });
    expect(xml).toContain("ORDINE TOTEM");
    expect(xml).toContain("07");
    expect(xml).toContain("ASPORTO");
    expect(xml).toContain("PAGAMENTO: CONTANTI");
    expect(xml).toContain("2 x Classic Burger");
    expect(xml).toContain("SCONTO: -EUR 1,50");
    expect(xml).toContain("TOTALE: EUR 20,50");
    expect(xml).toContain("CONSEGNA QUESTO SCONTRINO");
    expect(xml).toContain("ALLA CASSA PER PAGARE");
  });

  it("mantiene la comanda cucina distinta senza totale né avviso cassa", () => {
    const xml = ticketXml(SAMPLE_ORDER);
    expect(xml).toContain("COMANDA CUCINA");
    expect(xml).not.toContain("CONSEGNA QUESTO SCONTRINO");
  });

  it("invia la stampa Totem all'indirizzo della stampante Totem", async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response('<response success="true" />'),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      await printTotemTicket({ ip: "192.168.1.8", https: true, auto: true }, SAMPLE_ORDER);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]?.[0]).toBe("https://192.168.1.8/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000");
      expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain("ORDINE TOTEM");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("permette di configurare e salvare i due indirizzi separati dal pannello Cassa", async () => {
    mockSaveBanner.mockClear();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onMessage = vi.fn();
    render(
      <QueryClientProvider client={qc}>
        <PrintersPanel onMessage={onMessage} />
      </QueryClientProvider>,
    );
    const inputs = await screen.findAllByPlaceholderText("192.168.1.8");
    expect(inputs).toHaveLength(2);
    expect((inputs[0] as HTMLInputElement).value).toBe("192.168.1.8");
    expect((inputs[1] as HTMLInputElement).value).toBe("192.168.1.9");

    fireEvent.change(inputs[0]!, { target: { value: "192.168.1.10" } });
    fireEvent.click(screen.getByRole("button", { name: /Salva stampanti/i }));

    await waitFor(() => expect(mockSaveBanner).toHaveBeenCalledTimes(1));
    const payload = mockSaveBanner.mock.calls[0]?.[0].data.settings.printers;
    expect(payload?.totem.ip).toBe("192.168.1.10");
    expect(payload?.kitchen.ip).toBe("192.168.1.9");
  });
});