import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticateCronRequest } from "../integrations/supabase/cron-auth";

function request(token?: string) {
  return new Request("https://example.test/api/public/jobs/expiry-alerts", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe("cron-auth", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accetta Bearer CRON_SECRET come nome primario", async () => {
    vi.stubEnv("CRON_SECRET", "segreto-nuovo-di-prova");
    vi.stubEnv("LOVABLE_CRON_SECRET", "segreto-vecchio-di-prova");
    await expect(authenticateCronRequest(request("segreto-nuovo-di-prova"))).resolves.toBeNull();
    const rejected = await authenticateCronRequest(request("segreto-vecchio-di-prova"));
    expect(rejected?.status).toBe(401);
  });

  it("usa LOVABLE_CRON_SECRET solo come fallback", async () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("LOVABLE_CRON_SECRET", "segreto-vecchio-di-prova");
    await expect(authenticateCronRequest(request("segreto-vecchio-di-prova"))).resolves.toBeNull();
  });

  it("mantiene la rotazione con CRON_SECRET_PREVIOUS", async () => {
    vi.stubEnv("CRON_SECRET", "segreto-nuovo-di-prova");
    vi.stubEnv("CRON_SECRET_PREVIOUS", "segreto-precedente-di-prova");
    await expect(authenticateCronRequest(request("segreto-precedente-di-prova"))).resolves.toBeNull();
  });

  it("resta chiuso senza segreto o senza Bearer", async () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("LOVABLE_CRON_SECRET", "");
    expect((await authenticateCronRequest(request("qualsiasi")))?.status).toBe(500);
    vi.stubEnv("CRON_SECRET", "segreto-nuovo-di-prova");
    expect((await authenticateCronRequest(request()))?.status).toBe(401);
    expect((await authenticateCronRequest(request("sbagliato")))?.status).toBe(401);
  });
});
