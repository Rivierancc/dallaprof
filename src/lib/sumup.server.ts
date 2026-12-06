import { useSession } from "@tanstack/react-start/server";
import { validStaffVersion } from "@/lib/access";
import { managerStatus, requireManager, requireStaff, staffSessionConfig, type GateFlags, type StaffSession } from "@/lib/staff.server";
import { parseSumupProfile, parseSumupReaders, type SumupCheckResult, type SumupReader } from "@/lib/sumup";
import { currentSlug, venueAdmin } from "@/lib/venue.server";

const SUMUP_BASE = "https://api.sumup.com";
export const SUMUP_SELECT =
  "api_key, merchant_code, merchant_name, currency, selected_reader_id, updated_at, owner_password_hash, owner_password_version";

export type SumupRow = {
  api_key: string;
  merchant_code: string | null;
  merchant_name: string | null;
  currency: string | null;
  selected_reader_id: string | null;
  updated_at: string;
  owner_password_hash: string | null;
  owner_password_version: string | null;
};

export function sumupOwnerSessionConfig(flags: GateFlags = {}) {
  const base = staffSessionConfig(flags);
  return { ...base, name: `sumup-owner-${currentSlug()}`, maxAge: 60 * 30 };
}

export async function readSumupRow(): Promise<SumupRow | null> {
  const { data, error } = await (await venueAdmin()).from("venue_sumup").select(SUMUP_SELECT).maybeSingle();
  if (error) throw new Error("Impossibile leggere la configurazione SumUp");
  return (data as SumupRow | null) ?? null;
}

export async function sumupOwnerGate(row: SumupRow | null): Promise<{ hasPassword: boolean; unlocked: boolean }> {
  if (!row?.owner_password_hash) {
    const mgr = await managerStatus();
    return { hasPassword: false, unlocked: mgr.unlocked };
  }
  const session = await useSession<StaffSession>(sumupOwnerSessionConfig());
  return {
    hasPassword: true,
    unlocked: validStaffVersion(session.data, row.owner_password_version ?? "v1"),
  };
}

export async function requireSumupOwner(): Promise<SumupRow | null> {
  await requireManager();
  const row = await readSumupRow();
  const gate = await sumupOwnerGate(row);
  if (!gate.unlocked) throw new Error("Inserisci la password del titolare per accedere a SumUp");
  return row;
}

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

export type SumupTxVerifyResult =
  | { ok: true; txCode: string | null; amount: number }
  | { ok: false; error: string };

/** Verifica lato server su API SumUp che una transazione carta risulti effettivamente SUCCESSFUL. */
export async function verifySumupTransaction(
  apiKey: string,
  params: { txCode?: string | undefined; foreignTxId?: string | undefined; expectedAmount?: number | undefined },
): Promise<SumupTxVerifyResult> {
  const txCode = params.txCode?.trim() || "";
  const foreignTxId = params.foreignTxId?.trim() || "";
  if (!txCode && !foreignTxId) {
    return { ok: false, error: "Identificativo transazione SumUp mancante." };
  }
  const query = txCode
    ? `transaction_code=${encodeURIComponent(txCode)}`
    : `foreign_transaction_id=${encodeURIComponent(foreignTxId)}`;
  let res: Response;
  try {
    res = await sumupGet(`/v0.1/me/transactions?${query}`, apiKey);
  } catch {
    return { ok: false, error: "Impossibile verificare il pagamento su SumUp in questo momento." };
  }
  if (res.status < 200 || res.status >= 300) {
    return { ok: false, error: "Pagamento SumUp non verificato dal circuito POS." };
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return { ok: false, error: "Risposta non valida dal server SumUp." };
  }
  const row = (body && typeof body === "object" ? body : null) as Record<string, unknown> | null;
  const status = String(row?.["status"] ?? "").toUpperCase();
  const amount = Number(row?.["amount"] ?? NaN);
  if (status !== "SUCCESSFUL" || !Number.isFinite(amount)) {
    return { ok: false, error: "La transazione SumUp non risulta confermata come pagata." };
  }
  if (params.expectedAmount !== undefined && Math.abs(amount - params.expectedAmount) > 0.01) {
    return { ok: false, error: "L'importo confermato da SumUp non corrisponde al conto." };
  }
  return { ok: true, txCode: typeof row?.["transaction_code"] === "string" ? row["transaction_code"] : (txCode || null), amount };
}