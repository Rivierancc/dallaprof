import { createServerFn } from "@tanstack/react-start";
import { cleanSumupApiKey, type SumupReader, type SumupStatus } from "@/lib/sumup";

const EMPTY_STATUS: SumupStatus = {
  configured: false,
  merchantCode: null,
  merchantName: null,
  currency: null,
  selectedReaderId: null,
  updatedAt: null,
};

type Row = {
  api_key: string;
  merchant_code: string | null;
  merchant_name: string | null;
  currency: string | null;
  selected_reader_id: string | null;
  updated_at: string;
};

function toStatus(row: Row | null): SumupStatus {
  if (!row || !row.api_key) return EMPTY_STATUS;
  return {
    configured: true,
    merchantCode: row.merchant_code,
    merchantName: row.merchant_name,
    currency: row.currency,
    selectedReaderId: row.selected_reader_id,
    updatedAt: row.updated_at,
  };
}

export type SumupActionResult =
  | { ok: true; status: SumupStatus; readers: SumupReader[] }
  | { ok: false; error: string };

export const getSumupStatus = createServerFn({ method: "GET" }).handler(async (): Promise<SumupStatus> => {
  const { requireStaff } = await import("@/lib/staff.server");
  await requireStaff();
  const { venueAdmin } = await import("@/lib/venue.server");
  const { data, error } = await (await venueAdmin())
    .from("venue_sumup")
    .select("api_key, merchant_code, merchant_name, currency, selected_reader_id, updated_at")
    .maybeSingle();
  if (error) throw new Error("Impossibile leggere lo stato di SumUp");
  return toStatus(data as Row | null);
});

export const saveSumupKey = createServerFn({ method: "POST" })
  .inputValidator((data: { apiKey: string }) => ({ apiKey: cleanSumupApiKey(data.apiKey) }))
  .handler(async ({ data }): Promise<SumupActionResult> => {
    const { requireStaff } = await import("@/lib/staff.server");
    await requireStaff();
    const { verifySumupKey } = await import("@/lib/sumup.server");
    const check = await verifySumupKey(data.apiKey);
    if (!check.ok) return { ok: false, error: check.error };
    const { currentVenueId, venueAdmin } = await import("@/lib/venue.server");
    const db = await venueAdmin();
    const now = new Date().toISOString();
    const { data: saved, error } = await db
      .from("venue_sumup")
      .upsert({
        venue_id: await currentVenueId(),
        api_key: data.apiKey,
        merchant_code: check.merchantCode,
        merchant_name: check.merchantName,
        currency: check.currency,
        updated_at: now,
      })
      .select("api_key, merchant_code, merchant_name, currency, selected_reader_id, updated_at")
      .single();
    if (error) return { ok: false, error: "Impossibile salvare la chiave SumUp." };
    return { ok: true, status: toStatus(saved as Row), readers: check.readers };
  });

export const testSumupConnection = createServerFn({ method: "POST" }).handler(
  async (): Promise<SumupActionResult> => {
    const { requireStaff } = await import("@/lib/staff.server");
    await requireStaff();
    const { venueAdmin } = await import("@/lib/venue.server");
    const db = await venueAdmin();
    const { data: row, error } = await db
      .from("venue_sumup")
      .select("api_key, merchant_code, merchant_name, currency, selected_reader_id, updated_at")
      .maybeSingle();
    if (error) return { ok: false, error: "Impossibile leggere la configurazione SumUp." };
    const current = row as Row | null;
    if (!current?.api_key) {
      return { ok: false, error: "Nessuna chiave API salvata per questo locale." };
    }
    const { verifySumupKey } = await import("@/lib/sumup.server");
    const check = await verifySumupKey(current.api_key);
    if (!check.ok) return { ok: false, error: check.error };
    const now = new Date().toISOString();
    const { data: updated } = await db
      .from("venue_sumup")
      .update({
        merchant_code: check.merchantCode,
        merchant_name: check.merchantName,
        currency: check.currency,
        updated_at: now,
      })
      .select("api_key, merchant_code, merchant_name, currency, selected_reader_id, updated_at")
      .maybeSingle();
    return {
      ok: true,
      status: toStatus((updated as Row | null) ?? current),
      readers: check.readers,
    };
  },
);

export const selectSumupReader = createServerFn({ method: "POST" })
  .inputValidator((data: { readerId: string | null }) => ({
    readerId: data.readerId && data.readerId.trim().length > 0 ? data.readerId.trim().slice(0, 100) : null,
  }))
  .handler(async ({ data }): Promise<SumupStatus> => {
    const { requireStaff } = await import("@/lib/staff.server");
    await requireStaff();
    const { venueAdmin } = await import("@/lib/venue.server");
    const { data: updated, error } = await (await venueAdmin())
      .from("venue_sumup")
      .update({ selected_reader_id: data.readerId, updated_at: new Date().toISOString() })
      .select("api_key, merchant_code, merchant_name, currency, selected_reader_id, updated_at")
      .maybeSingle();
    if (error) throw new Error("Impossibile salvare il lettore POS scelto");
    return toStatus(updated as Row | null);
  });

export const disconnectSumup = createServerFn({ method: "POST" }).handler(async (): Promise<SumupStatus> => {
  const { requireStaff } = await import("@/lib/staff.server");
  await requireStaff();
  const { venueAdmin } = await import("@/lib/venue.server");
  const { error } = await (await venueAdmin()).from("venue_sumup").delete();
  if (error) throw new Error("Impossibile scollegare SumUp");
  return EMPTY_STATUS;
});