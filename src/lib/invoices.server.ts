import { invoiceAllowed } from "@/lib/invoices";
export async function invoiceDb() {
  const { requireManager } = await import("@/lib/staff.server");
  await requireManager();
  const { venueAdmin } = await import("@/lib/venue.server");
  const db = await venueAdmin();
  const { data, error } = await db
    .from("license")
    .select("invoice_mode,cash_mode,status,expires_at,invoice_profile")
    .single();
  if (
    error ||
    !data ||
    !invoiceAllowed(
      data.invoice_mode,
      data.status,
      data.expires_at,
      new Date().toISOString().slice(0, 10),
    )
  )
    throw new Error("Fatturazione non abilitata per questo locale.");
  return { db, license: data };
}
