import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  EMPTY_SELLER,
  invoiceAllowed,
  invoiceXml,
  payloadSchema,
  sellerSchema,
  validateInvoiceParty,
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
    validateInvoiceParty(data, true);
    const { error } = await db.from("license").update({ invoice_profile: data });
    if (error) throw new Error("Dati fiscali non salvati.");
    return { ok: true };
  });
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
