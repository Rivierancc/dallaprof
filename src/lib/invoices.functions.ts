import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  clientTaxKey,
  EMPTY_SELLER,
  invoiceAllowed,
  invoiceXml,
  payloadSchema,
  partySchema,
  sellerSchema,
  validateInvoiceClientDraft,
  validateInvoiceProfile,
  type InvoiceCashOrder,
  type InvoiceDocument,
} from "@/lib/invoices";
export const invoiceStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { venueAdmin } = await import("@/lib/venue.server");
  const { managerStatus } = await import("@/lib/staff.server");
  const { data } = await (
    await venueAdmin()
  )
    .from("license")
    .select("invoice_mode,status,expires_at,business_name,cash_mode")
    .single();
  const enabled = Boolean(
    data &&
    invoiceAllowed(
      data.invoice_mode,
      data.status,
      data.expires_at,
      new Date().toISOString().slice(0, 10),
    ),
  );
  const unlocked = enabled && (await managerStatus()).unlocked;
  return {
    enabled,
    unlocked,
    name: enabled ? (data?.business_name ?? "") : "",
    cashLink: enabled && data?.invoice_mode === "enabled" && data.cash_mode !== "off",
  };
});
export const invoiceData = createServerFn({ method: "GET" }).handler(async () => {
  const { db, license } = await (await import("@/lib/invoices.server")).invoiceDb();
  const [docs, clients] = await Promise.all([
    db
      .from("invoice_documents")
      .select("id,status,revision,number,year,payload,xml,sdi_receipt,created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("invoice_clients")
      .select("id,profile")
      .order("updated_at", { ascending: false })
      .limit(200),
  ]);
  if (docs.error || clients.error) throw new Error("Impossibile leggere le fatture.");
  const seller = sellerSchema.safeParse(license.invoice_profile);
  return {
    documents: (docs.data ?? []) as unknown as InvoiceDocument[],
    clients: (clients.data ?? []).map((c) => ({
      id: c.id,
      profile: payloadSchema.shape.buyer.parse(c.profile),
    })),
    seller: seller.success ? seller.data : EMPTY_SELLER,
  };
});
export const saveInvoiceProfile = createServerFn({ method: "POST" })
  .inputValidator((v: unknown) => sellerSchema.parse(v))
  .handler(async ({ data }) => {
    const { db } = await (await import("@/lib/invoices.server")).invoiceDb();
    validateInvoiceProfile(data);
    const { error } = await db.from("license").update({ invoice_profile: data });
    if (error) throw new Error("Dati fiscali non salvati.");
    return { ok: true };
  });
export const saveInvoiceClient = createServerFn({ method: "POST" })
  .inputValidator((v: unknown) =>
    z.object({ id: z.string().uuid().optional(), profile: partySchema }).parse(v),
  )
  .handler(async ({ data }) => {
    const { db } = await (await import("@/lib/invoices.server")).invoiceDb();
    const { currentVenueId } = await import("@/lib/venue.server");
    const profile = {
      ...data.profile,
      vat: data.profile.vat.trim(),
      taxCode: data.profile.taxCode.trim().toUpperCase(),
      province: data.profile.province.trim().toUpperCase(),
      sdi: data.profile.sdi.trim().toUpperCase(),
      pec: data.profile.pec.trim(),
    };
    validateInvoiceClientDraft(profile);
    const id = data.id ?? crypto.randomUUID();
    const taxKey = clientTaxKey(profile, id);
    const dup = await db
      .from("invoice_clients")
      .select("id")
      .eq("tax_key", taxKey)
      .maybeSingle();
    if (dup.error) throw new Error("Impossibile verificare l’anagrafica.");
    if (dup.data && dup.data.id !== id) {
      throw new Error("Esiste già un cliente in archivio con questa Partita IVA o Codice Fiscale.");
    }
    const now = new Date().toISOString();
    if (data.id) {
      const { data: updated, error } = await db
        .from("invoice_clients")
        .update({ tax_key: taxKey, profile, updated_at: now })
        .eq("id", data.id)
        .select("id,profile")
        .maybeSingle();
      if (error || !updated) throw new Error("Anagrafica cliente non aggiornata.");
      return { id: updated.id, profile: partySchema.parse(updated.profile) };
    }
    const { data: inserted, error } = await db
      .from("invoice_clients")
      .insert({ id, venue_id: await currentVenueId(), tax_key: taxKey, profile, updated_at: now })
      .select("id,profile")
      .single();
    if (error || !inserted) throw new Error("Anagrafica cliente non salvata.");
    return { id: inserted.id, profile: partySchema.parse(inserted.profile) };
  });
export const listInvoiceCashOrders = createServerFn({ method: "GET" }).handler(
  async (): Promise<InvoiceCashOrder[]> => {
    const { db, license } = await (await import("@/lib/invoices.server")).invoiceDb();
    if (license.invoice_mode !== "enabled" || license.cash_mode === "off") return [];
    const { data, error } = await db
      .from("cash_tabs")
      .select("id,label,customer_number,invoice_client_id,closed_at,updated_at,total,items")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Impossibile leggere le commesse della Cassa.");
    return (data ?? [])
      .map((r) => {
        const rawItems: unknown[] = Array.isArray(r.items) ? r.items : [];
        const items = rawItems
          .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === "object" && !Array.isArray(i)))
          .map((i) => ({
            name: String(i["name"] ?? "").trim(),
            qty: Number(i["qty"] ?? 0),
            price: Number(i["price"] ?? 0),
          }))
          .filter((i) => i.name && i.qty > 0 && Number.isFinite(i.price));
        return {
          id: r.id,
          label: String(r.label ?? "").trim(),
          customerNumber: Number(r.customer_number ?? 0),
          invoiceClientId: r.invoice_client_id ?? null,
          closedAt: r.closed_at ?? null,
          updatedAt: r.updated_at,
          total: Number(r.total ?? 0),
          items,
        };
      })
      .filter((o) => o.items.length > 0);
  },
);
export const saveInvoice = createServerFn({ method: "POST" })
  .inputValidator((v: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        revision: z.number().int().min(0),
        payload: payloadSchema,
        prepare: z.boolean(),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const { db } = await (await import("@/lib/invoices.server")).invoiceDb();
    const { currentVenueId } = await import("@/lib/venue.server");
    const xml = data.prepare ? invoiceXml(data.payload) : "";
    const { data: doc, error } = await db.rpc("save_invoice_document", {
      v: await currentVenueId(),
      doc_id: data.id,
      expected_revision: data.revision,
      doc_payload: JSON.parse(JSON.stringify(data.payload)),
      xml_template: xml,
    });
    if (error)
      throw new Error(
        [
          "Documento aggiornato da un’altra postazione: riaprilo",
          "Documento già preparato: non modificabile",
          "Fatturazione non abilitata",
          "Controlla e salva il primo numero della serie RF nei Dati fiscali prima di preparare la fattura",
          "Numerazione annuale esaurita",
        ].includes(error.message)
          ? error.message
          : "Fattura non salvata. Riapri il documento e riprova.",
      );
    return doc as unknown as InvoiceDocument;
  });
export const updateInvoiceDelivery = createServerFn({ method: "POST" })
  .inputValidator((v: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["submitted", "rejected"]),
        receipt: z.string().trim().min(3).max(300),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const { db } = await (await import("@/lib/invoices.server")).invoiceDb();
    const { data: rows, error } = await db
      .from("invoice_documents")
      .update({
        status: data.status,
        sdi_receipt: data.receipt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .neq("status", "draft")
      .select("id");
    if (error || !rows?.length) throw new Error("Esito non salvato.");
    return { ok: true };
  });
export const deleteInvoiceDraft = createServerFn({ method: "POST" })
  .inputValidator((v: unknown) =>
    z.object({ id: z.string().uuid(), revision: z.number().int().min(1) }).parse(v),
  )
  .handler(async ({ data }) => {
    const { db } = await (await import("@/lib/invoices.server")).invoiceDb();
    const { data: rows, error } = await db
      .from("invoice_documents")
      .delete()
      .eq("id", data.id)
      .eq("status", "draft")
      .eq("revision", data.revision)
      .select("id");
    if (error || !rows?.length)
      throw new Error(
        "Bozza non eliminata: potrebbe essere stata aggiornata da un’altra postazione.",
      );
    return { ok: true };
  });
