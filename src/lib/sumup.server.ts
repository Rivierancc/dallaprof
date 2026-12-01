import { parseSumupProfile, parseSumupReaders, type SumupCheckResult, type SumupReader } from "@/lib/sumup";

const SUMUP_BASE = "https://api.sumup.com";

async function sumupGet(path: string, apiKey: string): Promise<Response> {
  return fetch(`${SUMUP_BASE}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    redirect: "manual",
  });
}

/** Verifica live della chiave API SumUp e lettura opzionale dei lettori POS abbinati. */
export async function verifySumupKey(apiKey: string): Promise<SumupCheckResult> {
  let res: Response;
  try {
    res = await sumupGet("/v0.1/me", apiKey);
  } catch {
    return { ok: false, error: "Impossibile raggiungere SumUp in questo momento. Riprova tra qualche secondo." };
  }
  if (res.status === 401 || res.status === 403) {
    return { ok: false, error: "Chiave API SumUp non valida o revocata. Controlla di averla copiata intera dal portale SumUp." };
  }
  if (res.status < 200 || res.status >= 300) {
    return { ok: false, error: `SumUp ha risposto con codice ${res.status}. Verifica la chiave API e riprova.` };
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return { ok: false, error: "Risposta inattesa da SumUp. Riprova tra qualche secondo." };
  }
  const profile = parseSumupProfile(body);
  if (!profile) {
    return { ok: false, error: "SumUp non ha restituito i dati dell'esercente per questa chiave." };
  }
  let readers: SumupReader[] = [];
  try {
    const rRes = await sumupGet(`/v0.1/merchants/${encodeURIComponent(profile.merchantCode)}/readers`, apiKey);
    if (rRes.status >= 200 && rRes.status < 300) {
      readers = parseSumupReaders(await rRes.json());
    }
  } catch {
    readers = [];
  }
  return { ok: true, ...profile, readers };
}