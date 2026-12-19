import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEmails, sendEmailsBestEffort } from "./email.server";

const mail = {
  to: "franco@example.com",
  subject: "Prova Resend",
  html: "<p>Ciao</p>",
  text: "Ciao",
};

describe("email Resend diretta", () => {
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("chiama api.resend.com con mittente dallaprof.food e chiave da env", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ id: "1" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendEmails([mail])).resolves.toBe(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails/batch");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer test-key",
    );
    const body = JSON.parse(String(init.body)) as Array<Record<string, unknown>>;
    expect(body).toHaveLength(1);
    expect(body[0]?.["from"]).toContain("info@dallaprof.food");
    expect(body[0]?.["to"]).toEqual(["franco@example.com"]);
    expect(body[0]?.["reply_to"]).toBe("info@dallaprof.food");
  });

  it("senza RESEND_API_KEY lancia e non chiama Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendEmails([mail])).rejects.toThrow("RESEND_API_KEY mancante");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lista vuota: nessun invio, nessuna chiamata", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendEmails([])).resolves.toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("best-effort: un rifiuto Resend non lancia (ordini non bloccati)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("unauthorized", { status: 401 })),
    );

    await expect(sendEmailsBestEffort([mail])).resolves.toEqual({
      sent: 0,
      failed: 1,
    });
  });

  it("best-effort: un errore di rete non lancia (ordini non bloccati)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("rete giu");
      }),
    );

    await expect(sendEmailsBestEffort([mail])).resolves.toEqual({
      sent: 0,
      failed: 1,
    });
  });
});
