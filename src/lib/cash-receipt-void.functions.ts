import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { cleanCashMode } from '@/lib/cash-bank';
import { cleanVoidRequest, receiptVoidFromRow, resolveReceiptVoidMode, type ReceiptVoid, type VoidRequest } from '@/lib/cash-receipt-void';

const voidAccess = createServerOnlyFn(async () => {
  const { requireManager } = await import('@/lib/staff.server');
  await requireManager();
  const { venueAdmin, currentVenueId } = await import('@/lib/venue.server');
  const db = await venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off') {
    throw new Error('Cassa non abilitata per questo locale.');
  }
  if (data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) {
    throw new Error('Licenza del locale scaduta.');
  }
  const venueId = await currentVenueId();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { venueId, admin: supabaseAdmin, licenseStatus: data.status };
});

export type PrepareReceiptVoidResult = {
  record: ReceiptVoid;
  sendAllowed: boolean;
};

export const prepareReceiptVoid = createServerFn({ method: 'POST' })
  .inputValidator((input: VoidRequest) => cleanVoidRequest(input))
  .handler(async ({ data }): Promise<PrepareReceiptVoidResult> => {
    const { venueId, admin, licenseStatus } = await voidAccess();
    let fiscalStatus: string | null = null;
    if (data.kind === 'payment') {
      const { data: payment } = await admin.from('cash_payments').select('fiscal_status').eq('id', data.id).eq('venue_id', venueId).maybeSingle();
      fiscalStatus = payment?.fiscal_status ?? null;
    }
    const effectiveMode = resolveReceiptVoidMode({ requestedMode: data.mode, licenseStatus, fiscalStatus });
    if (effectiveMode === 'fiscal' && !data.reference) {
      throw new Error('Per la modalità fiscale servono tutti i riferimenti dello scontrino originale.');
    }
    const { data: reserved, error } = await admin.rpc('reserve_cash_receipt_void', {
      v: venueId,
      target_id: data.id,
      target_kind: data.kind,
      void_mode: effectiveMode,
      fiscal_reference: data.reference ?? null,
      void_reason: data.reason,
      refund_verified: data.refundVerified,
      original_verified: data.originalVerified,
    });
    if (error || !reserved || typeof reserved !== 'object') {
      throw new Error(error?.message || 'Impossibile preparare l’annullo dello scontrino.');
    }
    const payload = reserved as { record?: Record<string, unknown>; sendAllowed?: boolean };
    if (!payload.record) throw new Error('Risposta di annullo non valida.');
    let record = receiptVoidFromRow(payload.record);
    const sendAllowed = Boolean(payload.sendAllowed);

    if (record.mode === 'demo' && record.status !== 'confirmed') {
      const { data: confirmed, error: confirmErr } = await admin.rpc('confirm_cash_receipt_void', {
        v: venueId,
        void_id: record.id,
        confirmation_evidence: 'Annullo gestionale registrato (modalità non fiscale)',
      });
      if (confirmErr || !confirmed || typeof confirmed !== 'object') {
        throw new Error(confirmErr?.message || 'Impossibile confermare l’annullo gestionale.');
      }
      record = receiptVoidFromRow(confirmed as Record<string, unknown>);
      return { record, sendAllowed: false };
    }

    return { record, sendAllowed };
  });

export const confirmReceiptVoid = createServerFn({ method: 'POST' })
  .inputValidator((input: { voidId: string; evidence: string }) => {
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input?.voidId ?? '')) {
      throw new Error('Identificativo annullo non valido.');
    }
    const evidence = String(input?.evidence ?? '').trim().slice(0, 240);
    if (evidence.length < 8) throw new Error('Conferma documento di annullo mancante o incompleta.');
    return { voidId: input.voidId, evidence };
  })
  .handler(async ({ data }): Promise<ReceiptVoid> => {
    const { venueId, admin } = await voidAccess();
    const { data: confirmed, error } = await admin.rpc('confirm_cash_receipt_void', {
      v: venueId,
      void_id: data.voidId,
      confirmation_evidence: data.evidence,
    });
    if (error || !confirmed || typeof confirmed !== 'object') {
      throw new Error(error?.message || 'Impossibile confermare l’annullo dello scontrino.');
    }
    return receiptVoidFromRow(confirmed as Record<string, unknown>);
  });

export type DeleteNonFiscalVoidedCashPaymentResult = {
  deleted: true;
  paymentId: string;
  amount: number;
  method: string;
  deletedOrders: number;
};

/**
 * Eliminazione definitiva riservata al Titolare/Back Office. Non cancella
 * direttamente le righe: la RPC service-role rivalida locale, stato fiscale,
 * storno, conto e comande sotto lock e rimuove tutto in una transazione.
 */
export const deleteNonFiscalVoidedCashPayment = createServerFn({ method: 'POST' })
  .inputValidator((input: { paymentId: string }) => {
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input?.paymentId ?? '')) {
      throw new Error('Pagamento non valido.');
    }
    return { paymentId: input.paymentId };
  })
  .handler(async ({ data }): Promise<DeleteNonFiscalVoidedCashPaymentResult> => {
    const { venueId, admin } = await voidAccess();
    const { data: deleted, error } = await admin.rpc('delete_nonfiscal_voided_cash_payment', {
      p_venue_id: venueId,
      p_payment_id: data.paymentId,
    });
    if (error || !deleted || typeof deleted !== 'object') {
      throw new Error(error?.message || 'Eliminazione definitiva non riuscita.');
    }
    const payload = deleted as Record<string, unknown>;
    if (payload['deleted'] !== true || payload['paymentId'] !== data.paymentId) {
      throw new Error('Risposta di eliminazione non valida.');
    }
    return {
      deleted: true,
      paymentId: data.paymentId,
      amount: Number(payload['amount']),
      method: String(payload['method'] ?? ''),
      deletedOrders: Number(payload['deletedOrders'] ?? 0),
    };
  });
