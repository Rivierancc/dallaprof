import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanPrinterIp,
  cleanVenuePrinters,
  MENU_RULE_XML,
  printTotemTicket,
  resolvePrinters,
  ticketXml,
  totemTicketXml,
} from "@/lib/epson";
import { LOGO_MAX_HEIGHT, LOGO_MAX_WIDTH, rgbaToEposMono, solidRuleRaster } from "@/lib/epson-logo";
import { AFTER_PRINT_DELAY } from "@/lib/customer";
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
  getCompany: () => Promise.resolve({ description: "", logoPath: "", logo: "", style: { logoSize: 2, logoShape: "original", logoZoom: 100, logoX: 0, logoY: 0, textSize: 2, bold: false, italic: false, underline: false, align: "center", color: "foreground" } }),
}));

vi.mock("@/lib/license", async (orig) => {
  const actual = await orig<typeof import("@/lib/license")>();
  return {
    ...actual,
    licenseQueryOptions: { queryKey: ["license"], queryFn: async () => ({ state: "active", plan: "annual", expires_at: null, demo: { on: false, days: 0 }, business_name: "Dalla Prof" }) },
  };
});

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
    }, undefined, {
      title: "Dalla Prof",
      logo: { width: 16, height: 2, base64: "////" },
    });
    expect(xml).toContain('<image width="16" height="2" color="color_1" mode="mono" align="center">////</image>');
    expect(xml).toContain("DALLA PROF");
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

  it("converte un logo RGBA in raster monocromatico Epson trattando la trasparenza come bianco", () => {
    // 8 pixel larghi x 1 alto: primi 4 neri opachi, ultimi 4 trasparenti (quindi bianchi = 0).
    const rgba = new Uint8ClampedArray(8 * 4);
    for (let x = 0; x < 4; x++) {
      rgba[x * 4 + 3] = 255; // nero opaco (0,0,0,255)
    }
    const raster = rgbaToEposMono(rgba, 8, 1);
    expect(raster.width).toBe(8);
    expect(raster.height).toBe(1);
    // 0b11110000 = 0xF0 -> base64 "8A=="
    expect(raster.base64).toBe("8A==");
  });

  it("imposta il ritorno automatico del Totem a 15 secondi dopo la stampa", () => {
    expect(AFTER_PRINT_DELAY).toBe(15_000);
  });

  it("usa dimensioni maggiori per il logo aziendale sullo scontrino", () => {
    expect(LOGO_MAX_WIDTH).toBeGreaterThanOrEqual(360);
    expect(LOGO_MAX_HEIGHT).toBeGreaterThanOrEqual(200);
  });

  it("genera una linea continua spessa non tratteggiata per i menù", () => {
    const rule = solidRuleRaster(512, 6, 2);
    expect(rule.width).toBe(512);
    expect(rule.height).toBe(10);
    expect(rule.base64.length).toBeGreaterThan(0);
  });

  it("racchiude ogni menù tra due linee continue spesse sopra e sotto senza tratteggi interni", () => {
    const orderWithMenu: Order = {
      ...SAMPLE_ORDER,
      items: [
        { id: "1", name: "Patatine", price: 3.5, qty: 1 },
        {
          id: "2",
          name: "Scientifico",
          price: 13,
          qty: 1,
          extras: ["🍱 Patatine", "🍱 Coca Cola"],
          edit: { asMenu: true, dishId: "burger-1", picks: {}, extras: [], removed: [] },
        },
        { id: "3", name: "Acqua", price: 1.5, qty: 1 },
      ],
    };
    const xml = totemTicketXml(orderWithMenu);
    const ruleMatches = xml.split(MENU_RULE_XML).length - 1;
    expect(ruleMatches).toBe(2);
    const betweenRules = xml.split(MENU_RULE_XML)[1] ?? "";
    expect(betweenRules).toContain("MENU");
    expect(betweenRules).toContain("1 x Scientifico");
    expect(betweenRules).not.toContain("------------------------");
    expect(betweenRules).not.toContain("1 x Patatine");
    expect(betweenRules).not.toContain("Acqua");

    // Due menù di fila condividono la linea centrale: 3 linee spesse in totale (sopra, centro, sotto).
    const twoMenus: Order = {
      ...SAMPLE_ORDER,
      items: [
        { id: "m1", name: "Scientifico", price: 13, qty: 1, edit: { asMenu: true, dishId: "b1", picks: {}, extras: [], removed: [] } },
        { id: "m2", name: "Classico", price: 12, qty: 1, edit: { asMenu: true, dishId: "b2", picks: {}, extras: [], removed: [] } },
      ],
    };
    expect(ticketXml(twoMenus).split(MENU_RULE_XML).length - 1).toBe(3);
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