import { describe, expect, it, vi } from "vitest";
import {
  CLOUDFLARE_AI_TRANSLATION_MODEL,
  parseTranslations,
  translateWithCloudflareWorkersAi,
  workersAiBindingFromRequest,
} from "./translate-cloudflare.server";

describe("traduzioni Cloudflare Workers AI", () => {
  it("usa il binding AI senza token", async () => {
    const run = vi.fn(async () => ({
      response: '{"EN":"Grilled octopus","FR":"Poulpe grille","DE":123}',
    }));
    const out = await translateWithCloudflareWorkersAi("Polpo alla griglia", ["EN", "FR"], {
      ai: { run },
      env: {},
    });
    expect(out).toEqual({ EN: "Grilled octopus", FR: "Poulpe grille" });
    expect(run).toHaveBeenCalledWith(
      CLOUDFLARE_AI_TRANSLATION_MODEL,
      expect.objectContaining({ temperature: 0.2, max_tokens: 2048 }),
    );
  });

  it("fuori da Cloudflare usa l'API REST solo con account e token impostati", async () => {
    const fetchFn = vi.fn(async () =>
      Response.json({
        success: true,
        result: { choices: [{ message: { content: '{"EN":"Sea bass"}' } }] },
      }),
    );
    const out = await translateWithCloudflareWorkersAi("Branzino", ["EN"], {
      ai: null,
      env: { CLOUDFLARE_ACCOUNT_ID: "account-di-prova", CLOUDFLARE_API_TOKEN: "token-di-prova" },
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(out).toEqual({ EN: "Sea bass" });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(`/accounts/account-di-prova/ai/run/${CLOUDFLARE_AI_TRANSLATION_MODEL}`);
    expect(init.headers).toMatchObject({ Authorization: "Bearer token-di-prova" });
  });

  it("senza binding e senza variabili non chiama nulla e restituisce {}", async () => {
    const fetchFn = vi.fn();
    const out = await translateWithCloudflareWorkersAi("Branzino", ["EN"], {
      ai: null,
      env: {},
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(out).toEqual({});
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("legge il binding dal contesto Nitro e filtra il JSON", () => {
    const ai = { run: vi.fn() };
    expect(workersAiBindingFromRequest({ runtime: { cloudflare: { env: { AI: ai } } } })).toBe(ai);
    expect(workersAiBindingFromRequest({})).toBeNull();
    expect(parseTranslations('```json\n{"EN":" Bass ","FR":""}\n```', ["EN", "FR"])).toEqual({ EN: "Bass" });
    expect(parseTranslations("nessun json", ["EN"])).toEqual({});
  });
});
