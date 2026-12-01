export type SumupReader = {
  id: string;
  name: string;
  status: string;
  model: string | null;
};

export type SumupStatus = {
  hasPassword: boolean;
  unlocked: boolean;
  configured: boolean;
  merchantCode: string | null;
  merchantName: string | null;
  currency: string | null;
  selectedReaderId: string | null;
  updatedAt: string | null;
};

export type SumupProfile = {
  merchantCode: string;
  merchantName: string;
  currency: string;
  country: string | null;
};

export type SumupCheckResult =
  | ({ ok: true; readers: SumupReader[] } & SumupProfile)
  | { ok: false; error: string };

export function cleanSumupApiKey(raw: string): string {
  const key = raw.trim();
  if (key.length < 12 || key.length > 256 || /\s/.test(key)) {
    throw new Error("Inserisci una chiave API SumUp valida (senza spazi).");
  }
  return key;
}

export function cleanOwnerPassword(raw: string): string {
  const pw = raw.trim();
  if (pw.length < 4 || pw.length > 64) {
    throw new Error("La password del titolare deve avere da 4 a 64 caratteri.");
  }
  return pw;
}

export function validateOwnerPasswordSetup(next: string, confirmation: string): string {
  const clean = cleanOwnerPassword(next);
  if (clean !== confirmation.trim()) {
    throw new Error("Le due password non coincidono.");
  }
  return clean;
}

export function validateOwnerPasswordChange(
  current: string,
  next: string,
  confirmation: string,
): { current: string; next: string } {
  const cur = current.trim();
  if (!cur) throw new Error("Inserisci la password attuale del titolare.");
  const cleanNext = validateOwnerPasswordSetup(next, confirmation);
  if (cur === cleanNext) throw new Error("Scegli una password diversa da quella attuale.");
  return { current: cur, next: cleanNext };
}

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : null;

export function parseSumupProfile(body: unknown): SumupProfile | null {
  if (!body || typeof body !== "object") return null;
  const root = body as Record<string, unknown>;
  const mp =
    root["merchant_profile"] && typeof root["merchant_profile"] === "object"
      ? (root["merchant_profile"] as Record<string, unknown>)
      : root;
  const merchantCode = str(mp["merchant_code"]) ?? str(root["merchant_code"]);
  if (!merchantCode) return null;
  const merchantName =
    str(mp["company_name"]) ??
    str(mp["doing_business_as"]) ??
    str(mp["legal_type"]) ??
    merchantCode;
  const currency = str(mp["default_currency"]) ?? str(root["default_currency"]) ?? "EUR";
  const country = str(mp["country"]) ?? str(root["country"]);
  return { merchantCode, merchantName, currency, country };
}

export function parseSumupReaders(body: unknown): SumupReader[] {
  if (!body || typeof body !== "object") return [];
  const items = (body as Record<string, unknown>)["items"];
  if (!Array.isArray(items)) return [];
  const out: SumupReader[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const id = str(r["id"]);
    if (!id) continue;
    const device =
      r["device"] && typeof r["device"] === "object"
        ? (r["device"] as Record<string, unknown>)
        : null;
    out.push({
      id,
      name: str(r["name"]) ?? "Lettore SumUp",
      status: str(r["status"]) ?? "unknown",
      model: device ? str(device["model"]) : null,
    });
  }
  return out;
}

export function readerStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case "paired":
      return "Abbinato e pronto";
    case "processing":
      return "In abbinamento";
    case "expired":
      return "Abbinamento scaduto";
    default:
      return "Stato sconosciuto";
  }
}