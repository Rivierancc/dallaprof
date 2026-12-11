import { createServerFn } from "@tanstack/react-start";
import {
  cleanSumupApiKey,
  validateOwnerPasswordChange,
  validateOwnerPasswordSetup,
  type SumupReader,
  type SumupStatus,
} from "@/lib/sumup";
import type { SumupRow } from "@/lib/sumup.server";
import { cleanPairingCode } from '@/lib/sumup-reader';

function emptyStatus(hasPassword: boolean, unlocked: boolean): SumupStatus {
  return {
    hasPassword,
    unlocked,
  configured: false,
  merchantCode: null,
  merchantName: null,
  currency: null,
  selectedReaderId: null,
  updatedAt: null,
  };
}

function toStatus(row: SumupRow | null, gate: { hasPassword: boolean; unlocked: boolean }): SumupStatus {
  if (gate.hasPassword && !gate.unlocked) return emptyStatus(true, false);
  if (!row || !row.api_key) return emptyStatus(gate.hasPassword, gate.unlocked);
  return {
    hasPassword: gate.hasPassword,
    unlocked: gate.unlocked,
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

export type SumupGateResult =
  | { ok: true; status: SumupStatus }
  | { ok: false; error: string };

export const getSumupStatus = createServerFn({ method: "GET" }).handler(async (): Promise<SumupStatus> => {
  const { requireStaff } = await import("@/lib/staff.server");
  await requireStaff();
  const { readSumupRow, sumupOwnerGate } = await import("@/lib/sumup.server");
  const row = await readSumupRow();
  return toStatus(row, await sumupOwnerGate(row));
});

export const unlockSumupOwner = createServerFn({ method: "POST" })
  .inputValidator((data: { password: string; secure?: boolean; partitioned?: boolean }) => data)
  .handler(async ({ data }): Promise<SumupGateResult> => {
    const { requireManager, verifyHash } = await import("@/lib/staff.server");
    await requireManager();
    const { readSumupRow, sumupOwnerGate, sumupOwnerSessionConfig } = await import("@/lib/sumup.server");
    const row = await readSumupRow();
    if (!row?.owner_password_hash) {
      return { ok: true, status: toStatus(row, await sumupOwnerGate(row)) };
    }
    if (!(await verifyHash(data.password.trim(), row.owner_password_hash))) {
      return { ok: false, error: "Password del titolare non corretta." };
    }
    const { useSession } = await import("@tanstack/react-start/server");
    const session = await useSession<{ unlocked?: boolean; version?: string }>(sumupOwnerSessionConfig(data));
    await session.update({ unlocked: true, version: row.owner_password_version ?? "v1" });
    return { ok: true, status: toStatus(row, { hasPassword: true, unlocked: true }) };
  });

export const lockSumupOwner = createServerFn({ method: "POST" })
  .inputValidator((data: { secure?: boolean; partitioned?: boolean }) => data)
  .handler(async ({ data }): Promise<SumupStatus> => {
    const { requireStaff } = await import("@/lib/staff.server");
    await requireStaff();
    const { readSumupRow, sumupOwnerSessionConfig } = await import("@/lib/sumup.server");
    const { useSession } = await import("@tanstack/react-start/server");
    const session = await useSession(sumupOwnerSessionConfig(data));
    await session.clear();
    const row = await readSumupRow();
    const hasPassword = !!row?.owner_password_hash;
    return toStatus(row, { hasPassword, unlocked: false });
  });

export const setSumupOwnerPassword = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { current?: string; next: string; confirmation: string; secure?: boolean; partitioned?: boolean }) => data,
  )
  .handler(async ({ data }): Promise<SumupGateResult> => {
    const { requireManager, hashPin, verifyHash } = await import("@/lib/staff.server");
    await requireManager();
    const { readSumupRow, SUMUP_SELECT, sumupOwnerSessionConfig } = await import("@/lib/sumup.server");
    const row = await readSumupRow();
    let nextPassword: string;
    try {
      if (row?.owner_password_hash) {
        const parsed = validateOwnerPasswordChange(data.current ?? "", data.next, data.confirmation);
        if (!(await verifyHash(parsed.current, row.owner_password_hash))) {
          return { ok: false, error: "La password attuale del titolare non è corretta." };
        }
        nextPassword = parsed.next;
      } else {
        nextPassword = validateOwnerPasswordSetup(data.next, data.confirmation);
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Password non valida." };
    }
    const { currentVenueId, venueAdmin } = await import("@/lib/venue.server");
    const version = crypto.randomUUID();
    const hash = await hashPin(nextPassword);
    const now = new Date().toISOString();
    const db = await venueAdmin();
    const res = row
      ? await db
          .from("venue_sumup")
          .update({ owner_password_hash: hash, owner_password_version: version, updated_at: now })
          .select(SUMUP_SELECT)
          .single()
      : await db
          .from("venue_sumup")
          .upsert({
            venue_id: await currentVenueId(),
            api_key: "",
            owner_password_hash: hash,
            owner_password_version: version,
            updated_at: now,
          })
          .select(SUMUP_SELECT)
          .single();
    if (res.error) return { ok: false, error: "Impossibile salvare la password del titolare." };
    const { useSession } = await import("@tanstack/react-start/server");
    const session = await useSession<{ unlocked?: boolean; version?: string }>(sumupOwnerSessionConfig(data));
    await session.update({ unlocked: true, version });
    return { ok: true, status: toStatus(res.data as SumupRow, { hasPassword: true, unlocked: true }) };
  });

export const saveSumupKey = createServerFn({ method: "POST" })
  .inputValidator((data: { apiKey: string }) => ({ apiKey: cleanSumupApiKey(data.apiKey) }))
  .handler(async ({ data }): Promise<SumupActionResult> => {
    const { requireSumupOwner, SUMUP_SELECT, verifySumupKey } = await import("@/lib/sumup.server");
    const current = await requireSumupOwner();
    const check = await verifySumupKey(data.apiKey);
    if (!check.ok) return { ok: false, error: check.error };
    const { currentVenueId, venueAdmin } = await import("@/lib/venue.server");
    const db = await venueAdmin();
    const now = new Date().toISOString();
    const fields = {
      api_key: data.apiKey,
      merchant_code: check.merchantCode,
      merchant_name: check.merchantName,
      currency: check.currency,
      updated_at: now,
    };
    const res = current
      ? await db.from("venue_sumup").update(fields).select(SUMUP_SELECT).single()
      : await db
          .from("venue_sumup")
          .upsert({ venue_id: await currentVenueId(), ...fields })
          .select(SUMUP_SELECT)
          .single();
    if (res.error) return { ok: false, error: "Impossibile salvare la chiave SumUp." };
    const saved = res.data as SumupRow;
    return {
      ok: true,
      status: toStatus(saved, { hasPassword: !!saved.owner_password_hash, unlocked: true }),
      readers: check.readers,
    };
  });

export const testSumupConnection = createServerFn({ method: "POST" }).handler(
  async (): Promise<SumupActionResult> => {
    const { requireSumupOwner, SUMUP_SELECT, verifySumupKey } = await import("@/lib/sumup.server");
    const current = await requireSumupOwner();
    if (!current?.api_key) {
      return { ok: false, error: "Nessuna chiave API salvata per questo locale." };
    }
    const check = await verifySumupKey(current.api_key);
    if (!check.ok) return { ok: false, error: check.error };
    const { venueAdmin } = await import("@/lib/venue.server");
    const now = new Date().toISOString();
    const { data: updated } = await (await venueAdmin())
      .from("venue_sumup")
      .update({
        merchant_code: check.merchantCode,
        merchant_name: check.merchantName,
        currency: check.currency,
        updated_at: now,
      })
      .select(SUMUP_SELECT)
      .maybeSingle();
    const next = (updated as SumupRow | null) ?? current;
    return {
      ok: true,
      status: toStatus(next, { hasPassword: !!next.owner_password_hash, unlocked: true }),
      readers: check.readers,
    };
  },
);

export const selectSumupReader = createServerFn({ method: "POST" })
  .inputValidator((data: { readerId: string | null }) => ({
    readerId: data.readerId && data.readerId.trim().length > 0 ? data.readerId.trim().slice(0, 100) : null,
  }))
  .handler(async ({ data }): Promise<SumupStatus> => {
    const { requireSumupOwner, SUMUP_SELECT } = await import("@/lib/sumup.server");
    await requireSumupOwner();
    const { venueAdmin } = await import("@/lib/venue.server");
    const { data: updated, error } = await (await venueAdmin())
      .from("venue_sumup")
      .update({ selected_reader_id: data.readerId, updated_at: new Date().toISOString() })
      .select(SUMUP_SELECT)
      .maybeSingle();
    if (error) throw new Error("Impossibile salvare il lettore POS scelto");
    const next = updated as SumupRow | null;
    return toStatus(next, { hasPassword: !!next?.owner_password_hash, unlocked: true });
  });

export const pairSumupSolo = createServerFn({ method: 'POST' })
  .inputValidator((data: { code: string }) => ({ code: cleanPairingCode(data.code) }))
  .handler(async ({ data }): Promise<SumupActionResult> => {
    const { requireSumupOwner, SUMUP_SELECT } = await import('@/lib/sumup.server');
    const row = await requireSumupOwner();
    if (!row?.api_key || !row.merchant_code) return { ok: false, error: 'Verifica prima il collegamento dell’account SumUp.' };
    const { pairSolo } = await import('@/lib/sumup-reader');
    const paired = await pairSolo(row.api_key, row.merchant_code, data.code);
    if (!paired.ok) return paired;
    const { venueAdmin } = await import('@/lib/venue.server');
    const { data: saved, error } = await (await venueAdmin()).from('venue_sumup')
      .update({ selected_reader_id: paired.value.id, updated_at: new Date().toISOString() })
      .select(SUMUP_SELECT).single();
    if (error) return { ok: false, error: 'Solo abbinato a SumUp, ma non selezionato nel gestionale. Premi Verifica collegamento e selezionalo dall’elenco.' };
    return { ok: true, status: toStatus(saved as SumupRow, { hasPassword: !!row.owner_password_hash, unlocked: true }), readers: [paired.value] };
  });

export const checkSumupSolo = createServerFn({ method: 'POST' }).handler(async () => {
  const { requireSumupOwner } = await import('@/lib/sumup.server');
  const row = await requireSumupOwner();
  if (!row?.api_key || !row.merchant_code || !row.selected_reader_id) return { ok: false as const, error: 'Abbina o seleziona prima un Solo dall’elenco.' };
  const { readSoloStatus } = await import('@/lib/sumup-reader');
  return readSoloStatus(row.api_key, row.merchant_code, row.selected_reader_id);
});

export const disconnectSumup = createServerFn({ method: "POST" }).handler(async (): Promise<SumupStatus> => {
  const { requireSumupOwner, SUMUP_SELECT } = await import("@/lib/sumup.server");
  const current = await requireSumupOwner();
  if (!current) return emptyStatus(false, true);
  const { venueAdmin } = await import("@/lib/venue.server");
  const { data: updated, error } = await (await venueAdmin())
    .from("venue_sumup")
    .update({
      api_key: "",
      merchant_code: null,
      merchant_name: null,
      currency: null,
      selected_reader_id: null,
      updated_at: new Date().toISOString(),
    })
    .select(SUMUP_SELECT)
    .maybeSingle();
  if (error) throw new Error("Impossibile scollegare SumUp");
  const next = (updated as SumupRow | null) ?? current;
  return emptyStatus(!!next.owner_password_hash, true);
});