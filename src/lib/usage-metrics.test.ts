import { describe, expect, it } from "vitest";
import {
  clampDelta,
  formatLastSeen,
  isRecentlyActive,
  surfaceFromPath,
  summarizeUsageRows,
  type UsageHourlyRow,
} from "@/lib/usage-metrics";

describe("usage-metrics", () => {
  it("identifica la postazione dal percorso e ignora superadmin e presentazione", () => {
    expect(surfaceFromPath("/cassa")).toBe("cassa_banco");
    expect(surfaceFromPath("/iemme/cassa")).toBe("cassa_banco");
    expect(surfaceFromPath("/cassa-banco")).toBe("cassa_banco");
    expect(surfaceFromPath("/dallaprof/cassa-banco")).toBe("cassa_banco");
    expect(surfaceFromPath("/iemme/")).toBe("totem");
    expect(surfaceFromPath("/cucina")).toBe("cucina");
    expect(surfaceFromPath("/back-office")).toBe("back_office");
    expect(surfaceFromPath("/superadmin")).toBeNull();
    expect(surfaceFromPath("/presentazione")).toBeNull();
  });

  it("limita i delta numerici a valori interi non negativi entro la soglia", () => {
    expect(clampDelta(-5, 100)).toBe(0);
    expect(clampDelta("abc", 100)).toBe(0);
    expect(clampDelta(12.9, 100)).toBe(12);
    expect(clampDelta(99999, 5000)).toBe(5000);
  });

  it("aggrega tocchi, aperture, chiusure e rapporti Z senza alcun campo economico", () => {
    const now = new Date("2026-12-04T12:15:00.000Z");
    const rows: UsageHourlyRow[] = [
      {
        hour_bucket: "2026-12-04T11:00:00.000Z",
        surface: "cassa_banco",
        touches: 120,
        app_opens: 2,
        app_closes: 1,
        tab_opens: 10,
        tab_closes: 9,
        z_closes: 0,
        last_seen_at: "2026-12-04T11:50:00.000Z",
      },
      {
        hour_bucket: "2026-12-04T12:00:00.000Z",
        surface: "cassa_banco",
        touches: 45,
        app_opens: 1,
        app_closes: 0,
        tab_opens: 4,
        tab_closes: 4,
        z_closes: 1,
        last_seen_at: "2026-12-04T12:10:00.000Z",
      },
      {
        hour_bucket: "2026-12-04T12:00:00.000Z",
        surface: "totem",
        touches: 80,
        app_opens: 3,
        app_closes: 2,
        tab_opens: 0,
        tab_closes: 0,
        z_closes: 0,
        last_seen_at: "2026-12-04T12:05:00.000Z",
      },
    ];

    const summary = summarizeUsageRows(rows, "today", now);
    expect(summary.activeNow).toBe(true);
    expect(summary.lastSeenAt).toBe("2026-12-04T12:10:00.000Z");
    expect(summary.totals).toEqual({
      touches: 245,
      appOpens: 6,
      appCloses: 3,
      tabOpens: 14,
      tabCloses: 13,
      zCloses: 1,
    });
    expect(summary.surfaces).toHaveLength(2);
    expect(summary.surfaces[0]?.surface).toBe("cassa_banco");
    expect(summary.surfaces[0]?.touches).toBe(165);
    expect(summary.surfaces[1]?.surface).toBe("totem");
    expect("revenue" in summary.totals).toBe(false);
    expect("amount" in summary.totals).toBe(false);
  });

  it("segnala stato attivo solo entro 30 minuti dall'ultimo contatto", () => {
    const now = new Date("2026-12-04T12:00:00.000Z");
    expect(isRecentlyActive("2026-12-04T11:45:00.000Z", now)).toBe(true);
    expect(isRecentlyActive("2026-12-04T11:20:00.000Z", now)).toBe(false);
    expect(formatLastSeen("2026-12-04T11:59:00.000Z", now)).toBe("Attivo ora");
    expect(formatLastSeen("2026-12-04T11:45:00.000Z", now)).toBe("15 min fa");
    expect(formatLastSeen(null, now)).toBe("Nessuna attività rilevata");
  });
});