import { getCookie, useSession } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { kitchenAccessDecision, validStaffVersion, validTrustedCashDevice, validTrustedKitchenDevice } from "@/lib/access";
import { currentSlug } from "@/lib/venue.server";
import { MAIN_VENUE } from "@/lib/venue";

export type GateFlags = { secure?: boolean; partitioned?: boolean };
export type StaffSession = { unlocked?: boolean; cashOnly?: boolean; version?: string };
export type ManagerSession = { unlocked?: boolean; version?: string };

export function staffSessionConfig(flags: GateFlags = {}) {
  const password = process.env["SESSION_SECRET"];
  if (!password) throw new Error("Accesso personale non configurato");
  const partitioned = !!flags.secure && !!flags.partitioned;
  return { password, name: `kitchen-gate-${currentSlug()}`, maxAge: 60 * 60 * 14,
    cookie: { httpOnly: true, secure: !!flags.secure, sameSite: partitioned ? "none" as const : "lax" as const,
      ...(partitioned ? { partitioned: true } : {}), path: "/" } };
}

export function managerSessionConfig(flags: GateFlags = {}) {
  const base = staffSessionConfig(flags);
  return { ...base, name: `manager-gate-${currentSlug()}`, maxAge: 60 * 60 * 4 };
}

export async function staffCredentials() {
  const { venueAdmin } = await import("@/lib/venue.server");
  const { data, error } = await (await venueAdmin())
    .from("staff_credentials")
    .select("pin_hash,version,manager_pin_hash,manager_version")
    .maybeSingle();
  if (error) throw new Error("Impossibile verificare il PIN del personale");
  return data;
}

export async function isMasterUnlocked(): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("license").select("master_hash").eq("id", 1).maybeSingle();
    const hash = data?.master_hash ?? null;
    if (!hash) return false;
    const base = staffSessionConfig();
    const s = await useSession<{ master?: string }>({ ...base, name: "master-gate", maxAge: 60 * 60 * 4 });
    return s.data.master === hash.slice(-16);
  } catch {
    return false;
  }
}

export async function staffStatus() {
  const session = await useSession<StaffSession>(staffSessionConfig());
  if (!session.data.unlocked) {
    if (await isMasterUnlocked()) return { unlocked: true };
    return { unlocked: false };
  }
  const credentials = await staffCredentials();
  return { unlocked: validStaffVersion(session.data, credentials?.version ?? "initial") };
}

export async function requireStaff() {
  if (!(await staffStatus()).unlocked) throw new Error("Inserisci il PIN del personale");
}

export async function managerStatus() {
  if (await isMasterUnlocked()) return { unlocked: true, configured: true };
  const credentials = await staffCredentials();
  const hasManagerPin = Boolean(credentials?.manager_pin_hash);
  if (!hasManagerPin) {
    const staff = await staffStatus();
    return { unlocked: staff.unlocked, configured: false };
  }
  const session = await useSession<ManagerSession>(managerSessionConfig());
  if (!session.data.unlocked) return { unlocked: false, configured: true };
  return {
    unlocked: validStaffVersion(session.data, credentials?.manager_version ?? "initial"),
    configured: true,
  };
}

export async function requireManager() {
  const st = await managerStatus();
  if (!st.unlocked) {
    throw new Error(
      st.configured
        ? "Inserisci il codice Titolare per questa operazione"
        : "Inserisci il PIN del personale per questa operazione",
    );
  }
}

export async function cashAccessStatus() {
  const st = await staffStatus();
  const mgr = await managerStatus();
  return { unlocked: st.unlocked, fullStaff: st.unlocked, manager: mgr.unlocked };
}

export type CashDeviceSession = { trusted?: boolean; version?: string };

/** Ricordo del dispositivo: dura un anno e decade quando cambia il PIN del personale. */
export function cashDeviceSessionConfig(flags: GateFlags = {}) {
  return { ...staffSessionConfig(flags), name: `cash-device-${currentSlug()}`, maxAge: 60 * 60 * 24 * 365 };
}

/** Versione del PIN se questo dispositivo lo ha già inserito, altrimenti null. */
export async function trustedCashDeviceVersion(): Promise<string | null> {
  const config = cashDeviceSessionConfig();
  if (!getCookie(config.name)) return null;
  const session = await useSession<CashDeviceSession>(config);
  if (!session.data.trusted) return null;
  const version = (await staffCredentials())?.version ?? "initial";
  return validTrustedCashDevice(session.data, version) ? version : null;
}

/** Ricorda il dispositivo solo dopo un vero accesso con PIN (non con l'accesso Super Admin). */
export async function rememberCashDevice(flags: GateFlags) {
  const staff = await useSession<StaffSession>(staffSessionConfig());
  if (!staff.data.unlocked) return false;
  const version = (await staffCredentials())?.version ?? "initial";
  if (!validStaffVersion(staff.data, version)) return false;
  const device = await useSession<CashDeviceSession>(cashDeviceSessionConfig(flags));
  await device.update({ trusted: true, version });
  return true;
}

export type KitchenDeviceSession = { trusted?: boolean; version?: string };

/**
 * Ricordo opt-in del singolo tablet cucina: dura circa un anno, è separato per
 * locale e decade quando cambia il PIN personale. Autorizza solo la Cucina.
 */
export function kitchenDeviceSessionConfig(flags: GateFlags = {}) {
  return { ...staffSessionConfig(flags), name: `kitchen-device-${currentSlug()}`, maxAge: 60 * 60 * 24 * 365 };
}

export async function trustedKitchenDeviceVersion(): Promise<string | null> {
  const config = kitchenDeviceSessionConfig();
  if (!getCookie(config.name)) return null;
  const session = await useSession<KitchenDeviceSession>(config);
  if (!session.data.trusted) return null;
  const version = (await staffCredentials())?.version ?? "initial";
  return validTrustedKitchenDevice(session.data, version) ? version : null;
}

export async function kitchenAccessStatus() {
  const [staff, rememberedVersion] = await Promise.all([staffStatus(), trustedKitchenDeviceVersion()]);
  return kitchenAccessDecision({ fullAccess: staff.unlocked, deviceRemembered: rememberedVersion !== null });
}

export async function requireKitchenAccess() {
  if (!(await kitchenAccessStatus()).unlocked) throw new Error("Inserisci il PIN del personale per usare la Cucina");
}

/** Da chiamare solo dopo PIN corretto o con una sessione personale completa. */
export async function rememberKitchenDevice(flags: GateFlags, knownVersion?: string) {
  let version = knownVersion;
  if (!version) {
    if (!(await staffStatus()).unlocked) return false;
    version = (await staffCredentials())?.version ?? "initial";
  }
  const device = await useSession<KitchenDeviceSession>(kitchenDeviceSessionConfig(flags));
  await device.update({ trusted: true, version });
  return true;
}

export async function forgetKitchenDevice(flags: GateFlags) {
  const device = await useSession<KitchenDeviceSession>(kitchenDeviceSessionConfig(flags));
  await device.clear();
}

/**
 * Attivare il ricordo richiede accesso completo. Disattivarlo è consentito
 * anche dalla sola sessione cucina, così il tablet può essere dimenticato.
 */
export async function setKitchenDeviceRemembered(enabled: boolean, flags: GateFlags) {
  if (enabled) {
    if (!(await rememberKitchenDevice(flags))) throw new Error("Inserisci il PIN del personale per ricordare questo tablet");
  } else {
    await requireKitchenAccess();
    await forgetKitchenDevice(flags);
  }
  return kitchenAccessStatus();
}

export async function requireCashAccess() {
  if (!(await staffStatus()).unlocked) throw new Error("Inserisci il PIN del personale per usare la Cassa");
}

const equal = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
export async function hashPin(pin: string, salt: string = crypto.randomUUID()) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256);
  return `${salt}:${Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function verifyHash(plain: string, storedHash: string): Promise<boolean> {
  const [salt] = storedHash.split(":");
  return !!salt && equal(await hashPin(plain, salt), storedHash);
}

export async function matchesStaffPin(pin: string, credentials: Awaited<ReturnType<typeof staffCredentials>>) {
  if (credentials) return verifyHash(pin, credentials.pin_hash);
  if (currentSlug() !== MAIN_VENUE) return false;
  const initial = process.env["KITCHEN_PIN"];
  if (!initial) throw new Error("PIN non configurato");
  return equal(pin, initial);
}

export async function matchesManagerPin(pin: string, credentials: Awaited<ReturnType<typeof staffCredentials>>) {
  if (!credentials?.manager_pin_hash) return matchesStaffPin(pin, credentials);
  return verifyHash(pin, credentials.manager_pin_hash);
}