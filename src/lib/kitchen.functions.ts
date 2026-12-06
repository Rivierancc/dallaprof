import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { validatePinChange } from "@/lib/access";

export const kitchenStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { staffStatus } = await import("@/lib/staff.server");
  return staffStatus();
});

export const managerGateStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { managerStatus } = await import("@/lib/staff.server");
  return managerStatus();
});

export const unlockManager = createServerFn({ method: "POST" })
  .inputValidator((d: { pin: string; secure?: boolean; partitioned?: boolean }) => ({
    pin: String(d.pin).slice(0, 20),
    secure: !!d.secure,
    partitioned: !!d.partitioned,
  }))
  .handler(async ({ data }) => {
    const { staffCredentials, matchesManagerPin, managerSessionConfig, staffSessionConfig } = await import("@/lib/staff.server");
    const credentials = await staffCredentials();
    if (!(await matchesManagerPin(data.pin, credentials))) return { ok: false as const };
    const ms = await useSession<{ unlocked?: boolean; version?: string }>(managerSessionConfig(data));
    await ms.update({ unlocked: true, version: credentials?.manager_version ?? "initial" });
    const ss = await useSession<{ unlocked?: boolean; cashOnly?: boolean; version?: string }>(staffSessionConfig(data));
    await ss.update({ unlocked: true, cashOnly: false, version: credentials?.version ?? "initial" });
    return { ok: true as const };
  });

export const unlockKitchen = createServerFn({ method: "POST" })
  .inputValidator((d: { pin: string; secure?: boolean; partitioned?: boolean; openCash?: boolean }) => ({
    pin: String(d.pin).slice(0, 20),
    secure: !!d.secure,
    partitioned: !!d.partitioned,
    openCash: !!d.openCash,
  }))
  .handler(async ({ data }) => {
    const { staffCredentials, matchesStaffPin, staffSessionConfig } = await import("@/lib/staff.server");
    const credentials = await staffCredentials();
    if (!await matchesStaffPin(data.pin, credentials)) return { ok: false as const };
    const s = await useSession<{ unlocked?: boolean; cashOnly?: boolean; version?: string }>(staffSessionConfig(data));
    await s.update({ unlocked: true, cashOnly: false, version: credentials?.version ?? "initial" });
    if (data.openCash) {
      const db = await (await import("@/lib/venue.server")).venueAdmin();
      await db.from("license").update({ cash_is_open: true });
    }
    return { ok: true as const };
  });

export const lockKitchen = createServerFn({ method: "POST" })
  .inputValidator((d: { secure?: boolean; partitioned?: boolean }) => ({
    secure: !!d.secure,
    partitioned: !!d.partitioned,
  }))
  .handler(async ({ data }) => {
    const { staffSessionConfig, managerSessionConfig } = await import("@/lib/staff.server");
    const s = await useSession(staffSessionConfig(data));
    await s.clear();
    const m = await useSession(managerSessionConfig(data));
    await m.clear();
    return { ok: true as const };
  });

export const setOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; status: string }) => {
    if (!["ready", "done"].includes(d.status)) throw new Error("Stato non valido");
    return { id: String(d.id), status: d.status };
  })
  .handler(async ({ data }) => {
    const { requireStaff } = await import("@/lib/staff.server");
    await requireStaff();
    const supabaseAdmin = await (await import("@/lib/venue.server")).venueAdmin();
    const { error } = await supabaseAdmin.from("orders").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const changeStaffPin = createServerFn({ method: "POST" })
  .inputValidator((data: { current: string; next: string; confirmation: string; secure?: boolean; partitioned?: boolean }) => {
    validatePinChange(data.current, data.next, data.confirmation);
    return { current: data.current, next: data.next, secure: !!data.secure, partitioned: !!data.partitioned };
  })
  .handler(async ({ data }) => {
    const { requireManager, staffCredentials, matchesStaffPin, hashPin, staffSessionConfig } = await import("@/lib/staff.server");
    await requireManager();
    const credentials = await staffCredentials();
    if (!await matchesStaffPin(data.current, credentials)) throw new Error("PIN attuale errato");
    const supabaseAdmin = await (await import("@/lib/venue.server")).venueAdmin();
    const version = crypto.randomUUID();
    const row = { pin_hash: await hashPin(data.next), version, updated_at: new Date().toISOString() };
    // Compare the previous version so simultaneous changes cannot overwrite each other.
    const result = credentials
      ? await supabaseAdmin.from("staff_credentials").update(row).eq("version", credentials.version).select("id")
      : await supabaseAdmin.from("staff_credentials").insert(row).select("id");
    if (result.error || !result.data?.length) throw new Error("PIN non modificato. Riprova con il codice attuale.");
    const session = await useSession<{ unlocked?: boolean; cashOnly?: boolean; version?: string }>(staffSessionConfig(data));
    await session.update({ unlocked: true, cashOnly: false, version });
    return { ok: true };
  });

const PUBLIC_STATUSES = ["preparing", "ready"];
// Orders are not readable from the browser: staff get full rows, the public display only numbers.
export const listLiveOrders = createServerFn({ method: "GET" })
  .inputValidator((d: { statuses: string[] }) => {
    const ok = ["awaiting_payment", "preparing", "ready", "done", "cancelled"];
    const statuses = (Array.isArray(d?.statuses) ? d.statuses : []).filter((s) => ok.includes(s));
    return { statuses };
  })
  .handler(async ({ data }) => {
    const { staffStatus } = await import("@/lib/staff.server");
    const staff = (await staffStatus()).unlocked;
    const statuses = staff ? data.statuses : data.statuses.filter((s) => PUBLIC_STATUSES.includes(s));
    if (!statuses.length) return [];
    const db = await (await import("@/lib/venue.server")).venueAdmin();
    const since = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
    const { data: rows, error } = await db.from("orders")
      .select(staff ? "*" : "id, order_number, status, created_at")
      .in("status", statuses).gte("created_at", since).order("created_at", { ascending: true });
    if (error) throw new Error("Impossibile leggere gli ordini");
    return (rows ?? []) as unknown as import("@/lib/menu").Order[];
  });
