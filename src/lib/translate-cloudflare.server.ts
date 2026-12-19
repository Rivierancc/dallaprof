// Traduzioni con Cloudflare Workers AI.
// Su Cloudflare si usa il binding AI in wrangler.jsonc: nessun token, nessuna carta per la quota gratuita.
// Fuori da Cloudflare (Vercel) serve che Franco imposti in modo nascosto CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.
// Senza binding e senza quelle variabili si restituisce {} e il testo resta in italiano.

export const CLOUDFLARE_AI_TRANSLATION_MODEL = "@cf/google/gemma-4-26b-a4b-it";

export type WorkersAiBinding = {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
};

type TranslateOptions = {
  ai?: WorkersAiBinding | null;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
};

const LANG_NAMES: Record<string, string> = {
  EN: "English",
  FR: "French",
  ES: "Spanish",
  DE: "German",
  AR: "Arabic",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

export function extractWorkersAiText(payload: unknown): string {
  const root = asRecord(payload);
  if (!root) return "";
  if (typeof root.response === "string") return root.response;
  const result = asRecord(root.result);
  if (result) {
    const nested = extractWorkersAiText(result);
    if (nested) return nested;
  }
  const choices = Array.isArray(root.choices) ? root.choices : [];
  const first = asRecord(choices[0]);
  const message = asRecord(first?.message);
  if (typeof message?.content === "string") return message.content;
  if (typeof first?.text === "string") return first.text;
  return "";
}

export function parseTranslations(raw: string, langs: string[]): Record<string, string> {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return {};
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const lang of langs) {
      const value = parsed[lang];
      if (typeof value === "string" && value.trim()) out[lang] = value.trim();
    }
    return out;
  } catch {
    return {};
  }
}

export function workersAiBindingFromRequest(request: unknown): WorkersAiBinding | null {
  const runtime = asRecord(asRecord(request)?.runtime);
  const cloudflare = asRecord(runtime?.cloudflare);
  const env = asRecord(cloudflare?.env);
  const ai = asRecord(env?.AI);
  return ai && typeof ai.run === "function" ? (ai as unknown as WorkersAiBinding) : null;
}

async function bindingFromWorkersRuntime(): Promise<WorkersAiBinding | null> {
  try {
    const specifier = "cloudflare:workers";
    const mod = (await import(/* @vite-ignore */ specifier)) as { env?: { AI?: WorkersAiBinding } };
    return mod.env?.AI ?? null;
  } catch {
    return null;
  }
}

export async function translateWithCloudflareWorkersAi(
  text: string,
  langs: string[],
  options: TranslateOptions = {},
): Promise<Record<string, string>> {
  if (!text.trim() || langs.length === 0) return {};
  const env = options.env ?? process.env;
  const input: Record<string, unknown> = {
    messages: [
      {
        role: "system",
        content: "You translate short Italian restaurant menu descriptions for a self-order kiosk. Keep it natural and appetising, keep dish names, brand names and quantities (e.g. 180g) unchanged. Reply ONLY with a JSON object whose keys are the requested language codes and values the translations, max 300 characters each.",
      },
      {
        role: "user",
        content: `Testo italiano:\n"""${text.slice(0, 400)}"""\nLingue richieste: ${langs.map((lang) => `${lang} (${LANG_NAMES[lang] ?? lang})`).join(", ")}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 2048,
  };
  const ai = options.ai === undefined ? await bindingFromWorkersRuntime() : options.ai;
  if (ai) {
    const payload = await ai.run(CLOUDFLARE_AI_TRANSLATION_MODEL, input);
    return parseTranslations(extractWorkersAiText(payload), langs);
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) return {};
  const fetchFn = options.fetchFn ?? fetch;
  const response = await fetchFn(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CLOUDFLARE_AI_TRANSLATION_MODEL}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) throw new Error(`Traduzione Cloudflare Workers AI non riuscita (${response.status}).`);
  const payload = await response.json().catch(() => null);
  return parseTranslations(extractWorkersAiText(payload), langs);
}
