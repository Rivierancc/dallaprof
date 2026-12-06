import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { cleanInvoiceMode, type InvoiceMode } from "@/lib/invoices";
import { cleanDemo, cleanMaxTablets, cleanMode, cleanPublicLicense, PLANS } from "@/lib/license";
import { slugFromPath, validSlug } from "@/lib/venue";
import { MASTER_ACCESS_EXPIRED } from "@/lib/master-access";
import { cleanCashMode, type CashMode } from "@/lib/cash-bank";

type Flags = { secure?: boolean; partitioned?: boolean };
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

async function masterConfig(flags: Flags = {}) {
  const { staffSessionConfig } = await import("@/lib/staff.server");
  const c = staffSessionConfig(flags);
  return { ...c, name: "master-gate", maxAge: 60 * 60 * 4 };
}
async function masterHash() {
  const { data } = await (await admin()).from("license").select("master_hash").eq("id", 1).maybeSingle();
  return data?.master_hash ?? null;
}
async function requireMaster() {
  const s = await useSession<{ master?: string }>(await masterConfig());
  const hash = await masterHash();
  if (!hash || s.data.master !== hash.slice(-16)) throw new Error(MASTER_ACCESS_EXPIRED);
}

const venueDb = createServerOnlyFn(async () => (await import("@/lib/venue.server")).venueAdmin());
const venueId = createServerOnlyFn(async () => (await import("@/lib/venue.server")).currentVenueId());

export const getLicenseState = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await admin()).rpc("license_state_v", { v: await venueId() });
  if (error) throw new Error("Licenza non leggibile");
  return cleanPublicLicense(data);
});

export const masterStatus = createServerFn({ method: "GET" }).handler(async () => {
  const hash = await masterHash();
  if (!hash) return { configured: false, unlocked: false };
  try { await requireMaster(); return { configured: true, unlocked: true }; } catch { return { configured: true, unlocked: false }; }
});

export const masterLogin = createServerFn({ method: "POST" })
  .inputValidator((d: { password: string; newPassword?: string } & Flags) => ({
    password: String(d.password ?? "").slice(0, 100), newPassword: d.newPassword ? String(d.newPassword).slice(0, 100) : "",
    secure: !!d.secure, partitioned: !!d.partitioned,
  }))
  .handler(async ({ data }) => {
    const { hashPin } = await import("@/lib/staff.server");
    let hash = await masterHash();
    if (!hash) {
      return { ok: false as const, reason: "Password Master non inizializzata sul server" };
    } else {
      const [salt] = hash.split(":");
      if ((await hashPin(data.password, salt)) !== hash) return { ok: false as const, reason: "Password errata" };
      if (data.newPassword) {
        if (data.newPassword.length < 8) return { ok: false as const, reason: "La nuova password deve avere almeno 8 caratteri" };
        hash = await hashPin(data.newPassword);
        await (await admin()).from("license").update({ master_hash: hash }).eq("id", 1);
      }
    }
    const s = await useSession<{ master?: string }>(await masterConfig(data));
    await s.update({ master: hash.slice(-16) });
    return { ok: true as const, reason: "" };
  });

export const masterLogout = createServerFn({ method: "POST" })
  .inputValidator((d: Flags) => ({ secure: !!d.secure, partitioned: !!d.partitioned }))
  .handler(async ({ data }) => { await (await useSession(await masterConfig(data))).clear(); return { ok: true }; });

const FIELDS = ["business_name", "owner_email", "company_name", "vat", "address", "city", "sdi", "pec", "phone", "notes"] as const;
export type LicenseRow = Record<(typeof FIELDS)[number], string> & { status: string; plan: string; mode: string; cash_mode?: CashMode; invoice_mode?: InvoiceMode; max_tablets: number | null; expires_at: string | null; demo: ReturnType<typeof cleanDemo> };

export const getLicense = createServerFn({ method: "GET" })
  .inputValidator((d: { venueId: string }) => ({ venueId: String(d.venueId) }))
  .handler(async ({ data: q }): Promise<LicenseRow & { deletionProtected: boolean; active_tablets: number }> => {
  await requireMaster();
  const db = await admin();
  const [{ data, error }, { count: activeTablets }] = await Promise.all([
    db.from("license").select("*").eq("venue_id", q.venueId).single(),
    db.from("restaurant_tablets").select("id", { count: "exact", head: true }).eq("venue_id", q.venueId),
  ]);
  if (error) throw new Error(error.message);
  const out = Object.fromEntries(FIELDS.map((f) => [f, String(data[f] ?? "")])) as unknown as LicenseRow;
  return { ...out, status: data.status, plan: data.plan, mode: cleanMode(data.mode), cash_mode: cleanCashMode(data.cash_mode), invoice_mode: cleanInvoiceMode(data.invoice_mode), max_tablets: cleanMaxTablets(data.max_tablets), expires_at: data.expires_at, demo: cleanDemo(data.demo), deletionProtected: data.id === 1 || q.venueId === "00000000-0000-0000-0000-000000000001", active_tablets: activeTablets ?? 0 };
});

export const saveLicense = createServerFn({ method: "POST" })
  .inputValidator((d: LicenseRow & { venueId: string }) => {
    const row = Object.fromEntries(FIELDS.map((f) => [f, String(d[f] ?? "").trim().slice(0, f === "notes" ? 4000 : 200)])) as unknown as LicenseRow;
    if (!row.business_name) throw new Error("Il nome del locale è obbligatorio");
    if (!/^\S+@\S+\.\S+$/.test(row.owner_email)) throw new Error("Email del titolare non valida");
    const status = ["active", "demo", "expired"].includes(d.status) ? d.status : "demo";
    const plan = d.plan in PLANS ? d.plan : "prova";
    const expires_at = d.expires_at && /^\d{4}-\d{2}-\d{2}$/.test(d.expires_at) ? d.expires_at : null;
    return { row: { ...row, status, plan, mode: cleanMode(d.mode), ...(d.cash_mode !== undefined ? { cash_mode: cleanCashMode(d.cash_mode) } : {}), ...(d.invoice_mode !== undefined ? { invoice_mode: cleanInvoiceMode(d.invoice_mode) } : {}), max_tablets: cleanMaxTablets(d.max_tablets), expires_at, demo: cleanDemo(d.demo) }, venueId: String(d.venueId) };
  })
  .handler(async ({ data }) => {
    await requireMaster();
    const { error } = await (await admin()).from("license").update({ ...data.row, updated_at: new Date().toISOString() }).eq("venue_id", data.venueId);
    await (await admin()).from("venues").update({ name: data.row.business_name }).eq("id", data.venueId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Usato da saveProduct: blocca nuovi piatti oltre il limite della demo. */
export async function assertProductAllowed() {
  const db = await venueDb();
  const { data } = await db.rpc("license_state_v", { v: await venueId() });
  const l = cleanPublicLicense(data);
  if (l.state !== "demo") return;
  const { count } = await db.from("menu_products").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= l.demo.max_products) throw new Error("Hai raggiunto il limite della versione demo. Passa alla versione completa per piatti illimitati.");
}

export type VenueListItem = { id: string; slug: string; name: string; status: string; plan: string; mode: string; cash_mode: CashMode; invoice_mode: InvoiceMode; max_tablets: number | null; active_tablets: number; expires_at: string | null; owner_email: string };

export const listVenues = createServerFn({ method: "GET" }).handler(async (): Promise<VenueListItem[]> => {
  await requireMaster();
  const db = await admin();
  const [{ data: venues, error }, { data: lic }, { data: tablets }] = await Promise.all([
    db.from("venues").select("id, slug, name").order("created_at"),
    db.from("license").select("venue_id, status, plan, mode, cash_mode, invoice_mode, max_tablets, expires_at, owner_email"),
    db.from("restaurant_tablets").select("venue_id"),
  ]);
  if (error) throw new Error(error.message);
  const tabletCounts = new Map<string, number>();
  for (const row of tablets ?? []) {
    tabletCounts.set(row.venue_id, (tabletCounts.get(row.venue_id) ?? 0) + 1);
  }
  return (venues ?? []).map((v) => {
    const l = (lic ?? []).find((x) => x.venue_id === v.id);
    const expired = l?.status === "expired" || (!!l?.expires_at && l.expires_at < new Date().toISOString().slice(0, 10));
    return { ...v, status: expired ? "expired" : l?.status ?? "expired", plan: l?.plan ?? "", mode: cleanMode(l?.mode), cash_mode: cleanCashMode(l?.cash_mode), invoice_mode: cleanInvoiceMode(l?.invoice_mode), max_tablets: cleanMaxTablets(l?.max_tablets), active_tablets: tabletCounts.get(v.id) ?? 0, expires_at: l?.expires_at ?? null, owner_email: l?.owner_email ?? "" };
  });
});

export const createVenue = createServerFn({ method: "POST" })
  .inputValidator((d: { slug: string; name: string; email: string; pin: string; status: string; plan: string; expires_at: string | null; starterMenu?: boolean }) => {
    const slug = String(d.slug ?? "").trim().toLowerCase();
    if (!validSlug(slug) || slugFromPath("/" + slug) !== slug) throw new Error("Nome breve non valido: usa solo lettere minuscole, numeri e trattini (almeno 2), e non una parola già usata dall'app");
    const name = String(d.name ?? "").trim().slice(0, 200);
    if (!name) throw new Error("Il nome del locale è obbligatorio");
    const email = String(d.email ?? "").trim().slice(0, 200);
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Email del titolare non valida");
    const pin = String(d.pin ?? "");
    if (!/^\d{4,12}$/.test(pin)) throw new Error("Il PIN del personale deve avere da 4 a 12 cifre");
    const status = ["active", "demo", "expired"].includes(d.status) ? d.status : "demo";
    const plan = d.plan in PLANS ? d.plan : "prova";
    const expires_at = d.expires_at && /^\d{4}-\d{2}-\d{2}$/.test(d.expires_at) ? d.expires_at : null;
    return { slug, name, email, pin, status, plan, expires_at, starterMenu: d.starterMenu !== false };
  })
  .handler(async ({ data }) => {
    await requireMaster();
    const db = await admin();
    const { hashPin } = await import("@/lib/staff.server");
    const { data: id, error } = await db.rpc("create_venue_with_starter_menu", {
      p_slug: data.slug, p_name: data.name, p_email: data.email,
      p_pin_hash: await hashPin(data.pin), p_status: data.status, p_plan: data.plan,
      ...(data.expires_at ? { p_expires_at: data.expires_at } : {}), p_starter_menu: data.starterMenu,
    });
    if (error) throw new Error(error.code === "23505" ? "Questo nome breve è già usato da un altro locale" : error.message);
    if (!id) throw new Error("Creazione del locale non riuscita");
    return { id, slug: data.slug };
  });

export const deleteVenue = createServerFn({ method: "POST" })
  .inputValidator((d: { venueId: string; confirmationName: string; password: string }) => {
    const venueId = String(d.venueId ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(venueId)) throw new Error("Locale non valido");
    const confirmationName = String(d.confirmationName ?? "").trim().slice(0, 200);
    const password = String(d.password ?? "").slice(0, 100);
    if (!confirmationName || !password) throw new Error("Inserisci il nome del locale e la password Master");
    return { venueId, confirmationName, password };
  })
  .handler(async ({ data }) => {
    await requireMaster();
    const hash = await masterHash();
    const { hashPin } = await import("@/lib/staff.server");
    const salt = hash?.split(":")[0];
    if (!hash || !salt || await hashPin(data.password, salt) !== hash) throw new Error("Password Master errata");
    const { data: deleted, error } = await (await admin()).rpc("delete_venue_safely", { p_venue_id: data.venueId, p_confirmation_name: data.confirmationName });
    if (error) {
      const safeMessages = ["Locale non trovato", "Scrivi esattamente il nome del locale per confermare", "Il locale principale custodisce l’accesso Super Admin e non può essere eliminato"];
      throw new Error(safeMessages.includes(error.message) ? error.message : "Eliminazione non riuscita: nessun dato è stato cancellato");
    }
    if (!deleted) throw new Error("Eliminazione non riuscita");
    return { ok: true };
  });

export const resetVenuePin = createServerFn({ method: "POST" })
  .inputValidator((d: { venueId: string; pin: string }) => {
    const pin = String(d.pin ?? "");
    if (!/^[0-9]{4,12}$/.test(pin)) throw new Error("Il PIN deve avere da 4 a 12 cifre");
    return { venueId: String(d.venueId), pin };
  })
  .handler(async ({ data }) => {
    await requireMaster();
    const { hashPin } = await import("@/lib/staff.server");
    const db = await admin();
    const row = { pin_hash: await hashPin(data.pin), version: crypto.randomUUID(), updated_at: new Date().toISOString() };
    const up = await db.from("staff_credentials").update(row).eq("venue_id", data.venueId).select("id");
    if (up.error) throw new Error("PIN non salvato");
    if (!up.data?.length) {
      const ins = await db.from("staff_credentials").insert({ ...row, venue_id: data.venueId });
      if (ins.error) throw new Error("PIN non salvato");
    }
    return { ok: true };
  });

export const resetVenueManagerPin = createServerFn({ method: "POST" })
  .inputValidator((d: { venueId: string; pin: string }) => {
    const pin = String(d.pin ?? "");
    if (!/^[0-9]{4,12}$/.test(pin)) throw new Error("Il codice Titolare deve avere da 4 a 12 cifre");
    return { venueId: String(d.venueId), pin };
  })
  .handler(async ({ data }) => {
    await requireMaster();
    const { hashPin } = await import("@/lib/staff.server");
    const db = await admin();
    const row = { manager_pin_hash: await hashPin(data.pin), manager_version: crypto.randomUUID(), updated_at: new Date().toISOString() };
    const up = await db.from("staff_credentials").update(row).eq("venue_id", data.venueId).select("id");
    if (up.error || !up.data?.length) throw new Error("Codice Titolare non salvato");
    return { ok: true };
  });

export const getSuperManual = createServerFn({ method: "GET" }).handler(async () => {
  await requireMaster();
  return (await import("@/lib/superadmin-manual.server")).superManual();
});

// ---- Accesso con Face ID / impronta (passkey) ----
async function rp() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const req = getRequest();
  const origin = req.headers.get("origin") || new URL(req.url).origin;
  return { origin, rpID: new URL(origin).hostname };
}
async function challengeSession(flags: Flags = {}) {
  const { staffSessionConfig } = await import("@/lib/staff.server");
  return useSession<{ ch?: string }>({ ...staffSessionConfig(flags), name: "master-pk", maxAge: 300 });
}
type PkRow = { id: string; public_key: string; counter: number; transports: string[]; label: string };
async function passkeys(): Promise<PkRow[]> {
  const { data } = await (await admin()).from("master_passkeys").select("*");
  return (data ?? []) as PkRow[];
}

export const passkeyInfo = createServerFn({ method: "GET" }).handler(async () => {
  const list = await passkeys();
  return { count: list.length };
});

export const listPasskeys = createServerFn({ method: "GET" }).handler(async () => {
  await requireMaster();
  const { data } = await (await admin()).from("master_passkeys").select("id,label,created_at").order("created_at");
  return (data ?? []) as { id: string; label: string; created_at: string }[];
});

export const deletePasskey = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data }) => {
    await requireMaster();
    await (await admin()).from("master_passkeys").delete().eq("id", data.id);
    return { ok: true };
  });

export const passkeyRegisterStart = createServerFn({ method: "POST" })
  .inputValidator((d: Flags) => ({ secure: !!d.secure, partitioned: !!d.partitioned }))
  .handler(async ({ data }) => {
    await requireMaster();
    const { generateRegistrationOptions } = (await import("reflect-metadata"), await import("@simplewebauthn/server"));
    const { rpID } = await rp();
    const opts = await generateRegistrationOptions({
      rpName: "Super Admin", rpID, userName: "superadmin", userDisplayName: "Super Admin",
      excludeCredentials: (await passkeys()).map((p) => ({ id: p.id, transports: p.transports as never })),
      authenticatorSelection: { residentKey: "preferred", userVerification: "required", authenticatorAttachment: "platform" },
    });
    await (await challengeSession(data)).update({ ch: opts.challenge });
    return JSON.stringify(opts);
  });

export const passkeyRegisterFinish = createServerFn({ method: "POST" })
  .inputValidator((d: { response: unknown; label: string } & Flags) => ({ response: d.response, label: String(d.label ?? "").slice(0, 60), secure: !!d.secure, partitioned: !!d.partitioned }))
  .handler(async ({ data }) => {
    await requireMaster();
    const { verifyRegistrationResponse } = (await import("reflect-metadata"), await import("@simplewebauthn/server"));
    const { isoBase64URL } = (await import("reflect-metadata"), await import("@simplewebauthn/server/helpers"));
    const s = await challengeSession(data); const ch = s.data.ch; await s.clear();
    if (!ch) return { ok: false as const, reason: "Tempo scaduto, riprova" };
    const { origin, rpID } = await rp();
    try {
      const v = await verifyRegistrationResponse({ response: data.response as never, expectedChallenge: ch, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!v.verified || !v.registrationInfo) return { ok: false as const, reason: "Verifica non riuscita" };
      const c = v.registrationInfo.credential;
      const { error } = await (await admin()).from("master_passkeys").insert({ id: c.id, public_key: isoBase64URL.fromBuffer(c.publicKey), counter: c.counter, transports: c.transports ?? [], label: data.label || "Dispositivo" });
      if (error) return { ok: false as const, reason: "Dispositivo già collegato" };
      return { ok: true as const, reason: "" };
    } catch { return { ok: false as const, reason: "Verifica non riuscita" }; }
  });

export const passkeyLoginStart = createServerFn({ method: "POST" })
  .inputValidator((d: Flags) => ({ secure: !!d.secure, partitioned: !!d.partitioned }))
  .handler(async ({ data }) => {
    const { generateAuthenticationOptions } = (await import("reflect-metadata"), await import("@simplewebauthn/server"));
    const { rpID } = await rp();
    const opts = await generateAuthenticationOptions({ rpID, userVerification: "required", allowCredentials: (await passkeys()).map((p) => ({ id: p.id, transports: p.transports as never })) });
    await (await challengeSession(data)).update({ ch: opts.challenge });
    return JSON.stringify(opts);
  });

export const passkeyLoginFinish = createServerFn({ method: "POST" })
  .inputValidator((d: { response: { id?: string } } & Flags) => ({ response: d.response, secure: !!d.secure, partitioned: !!d.partitioned }))
  .handler(async ({ data }) => {
    const { verifyAuthenticationResponse } = (await import("reflect-metadata"), await import("@simplewebauthn/server"));
    const { isoBase64URL } = (await import("reflect-metadata"), await import("@simplewebauthn/server/helpers"));
    const s = await challengeSession(data); const ch = s.data.ch; await s.clear();
    if (!ch) return { ok: false as const, reason: "Tempo scaduto, riprova" };
    const hash = await masterHash();
    if (!hash) return { ok: false as const, reason: "Imposta prima la password Master" };
    const pk = (await passkeys()).find((p) => p.id === String(data.response?.id ?? ""));
    if (!pk) return { ok: false as const, reason: "Dispositivo non riconosciuto" };
    const { origin, rpID } = await rp();
    try {
      const v = await verifyAuthenticationResponse({ response: data.response as never, expectedChallenge: ch, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: pk.id, publicKey: isoBase64URL.toBuffer(pk.public_key), counter: Number(pk.counter), transports: pk.transports as never } });
      if (!v.verified) return { ok: false as const, reason: "Verifica non riuscita" };
      await (await admin()).from("master_passkeys").update({ counter: v.authenticationInfo.newCounter }).eq("id", pk.id);
    } catch { return { ok: false as const, reason: "Verifica non riuscita" }; }
    const m = await useSession<{ master?: string }>(await masterConfig(data));
    await m.update({ master: hash.slice(-16) });
    return { ok: true as const, reason: "" };
  });

/* ---- Recupero password Master via email ---- */
const validMail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const getRecoveryEmail = createServerFn({ method: "GET" }).handler(async () => {
  await requireMaster();
  const { data } = await (await admin()).from("license").select("recovery_email").eq("id", 1).maybeSingle();
  return { email: data?.recovery_email ?? "" };
});
export const saveRecoveryEmail = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string }) => ({ email: String(d.email ?? "").trim().toLowerCase().slice(0, 200) }))
  .handler(async ({ data }) => {
    await requireMaster();
    if (!validMail(data.email)) throw new Error("Email non valida");
    await (await admin()).from("license").update({ recovery_email: data.email }).eq("id", 1);
    return { ok: true };
  });
const MAX_RESET_ATTEMPTS = 5;
const normalizeResetCode = (raw: string) => String(raw ?? "").toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 32);
const formatResetCode = (hex: string) => hex.match(/.{1,4}/g)?.join("-") ?? hex;

export const requestMasterReset = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string }) => ({ email: String(d?.email ?? "").trim().toLowerCase().slice(0, 200) }))
  .handler(async ({ data: input }) => {
    if (!validMail(input.email)) return { ok: false as const, reason: "Inserisci un indirizzo email valido" };
    const db = await admin();
    const { hashPin } = await import("@/lib/staff.server");
    const rawBytes = crypto.getRandomValues(new Uint8Array(16));
    const codeHex = Array.from(rawBytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const displayCode = formatResetCode(codeHex);
    const nextExpires = new Date(Date.now() + 15 * 60_000).toISOString();
    // Al massimo un codice ogni 2 minuti, senza leggere mai recovery_email lato server.
    const cooldownCutoff = new Date(Date.now() + 13 * 60_000).toISOString();
    const resetHash = `0:${await hashPin(codeHex)}`;
    const { data: updated } = await db
      .from("license")
      .update({ reset_hash: resetHash, reset_expires: nextExpires })
      .eq("id", 1)
      .ilike("recovery_email", input.email)
      .or(`reset_expires.is.null,reset_expires.lt.${cooldownCutoff}`)
      .select("id")
      .maybeSingle();
    if (!updated) {
      return { ok: true as const, reason: "" };
    }
    const { sendEmails } = await import("@/lib/email.server");
    await sendEmails([{
      to: input.email,
      subject: "Codice di sblocco Super Admin",
      text: `Il tuo codice di sblocco è ${displayCode}. Vale 15 minuti.`,
      html: `<p>Il tuo codice per reimpostare la password Super Admin è:</p><p style="font-size:22px;font-weight:bold;letter-spacing:2px;font-family:monospace">${displayCode}</p><p>Copia e incolla il codice. Vale 15 minuti (massimo ${MAX_RESET_ATTEMPTS} tentativi). Se non l'hai chiesto tu, ignora questa email.</p>`,
    }]);
    return { ok: true as const, reason: "" };
  });
export const resetMasterWithCode = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; newPassword: string } & Flags) => ({
    code: normalizeResetCode(d.code),
    newPassword: String(d.newPassword ?? "").slice(0, 100),
    secure: !!d.secure,
    partitioned: !!d.partitioned,
  }))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: row } = await db.from("license").select("reset_hash, reset_expires").eq("id", 1).maybeSingle();
    if (!row?.reset_hash || !row.reset_expires || new Date(row.reset_expires).getTime() < Date.now()) {
      return { ok: false as const, reason: "Codice scaduto: richiedine uno nuovo" };
    }
    const parts = row.reset_hash.split(":");
    if (parts.length !== 3) {
      await db.from("license").update({ reset_hash: null, reset_expires: null }).eq("id", 1);
      return { ok: false as const, reason: "Codice non più valido: richiedine uno nuovo" };
    }
    const attempts = Math.max(0, Number(parts[0]) || 0);
    const storedHash = `${parts[1]}:${parts[2]}`;
    if (attempts >= MAX_RESET_ATTEMPTS) {
      await db.from("license").update({ reset_hash: null, reset_expires: null }).eq("id", 1);
      return { ok: false as const, reason: "Troppi tentativi errati: richiedi un nuovo codice" };
    }
    const { hashPin, verifyHash } = await import("@/lib/staff.server");
    if (data.code.length !== 32 || !(await verifyHash(data.code, storedHash))) {
      const nextAttempts = attempts + 1;
      if (nextAttempts >= MAX_RESET_ATTEMPTS) {
        await db.from("license").update({ reset_hash: null, reset_expires: null }).eq("id", 1);
        return { ok: false as const, reason: "Troppi tentativi errati: richiedi un nuovo codice" };
      }
      await db.from("license").update({ reset_hash: `${nextAttempts}:${storedHash}` }).eq("id", 1);
      return { ok: false as const, reason: "Codice errato" };
    }
    if (data.newPassword.length < 8) return { ok: false as const, reason: "La password deve avere almeno 8 caratteri" };
    const hash = await hashPin(data.newPassword);
    await db.from("license").update({ master_hash: hash, reset_hash: null, reset_expires: null }).eq("id", 1);
    const s = await useSession<{ master?: string }>(await masterConfig(data));
    await s.update({ master: hash.slice(-16) });
    return { ok: true as const, reason: "" };
  });
