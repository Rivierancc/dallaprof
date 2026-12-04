import { useSession } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { validCashSlideVersion, validStaffVersion } from "@/lib/access";
import { currentSlug } from "@/lib/venue.server";
import { MAIN_VENUE } from "@/lib/venue";

export type GateFlags = { secure?: boolean; partitioned?: boolean };
export type StaffSession = { unlocked?: boolean; cashOnly?: boolean; version?: string };
export function staffSessionConfig(flags: GateFlags = {}) {
  const password = process.env["SESSION_SECRET"];
  if (!password) throw new Error("Accesso personale non configurato");
  const partitioned = !!flags.secure && !!flags.partitioned;
  return { password, name: `kitchen-gate-${currentSlug()}`, maxAge: 60 * 60 * 14,
    cookie: { httpOnly: true, secure: !!flags.secure, sameSite: partitioned ? "none" as const : "lax" as const,
      ...(partitioned ? { partitioned: true } : {}), path: "/" } };
}

export async function staffCredentials() {
  const { venueAdmin } = await import("@/lib/venue.server");
  const { data, error } = await (await venueAdmin()).from("staff_credentials").select("pin_hash,version").maybeSingle();
  if (error) throw new Error("Impossibile verificare il PIN del personale");
  return data;
}

export async function staffStatus() {
  const session = await useSession<StaffSession>(staffSessionConfig());
  if (!session.data.unlocked) return { unlocked: false };
  const credentials = await staffCredentials();
  return { unlocked: validStaffVersion(session.data, credentials?.version ?? "initial") };
}

export async function requireStaff() {
  if (!(await staffStatus()).unlocked) throw new Error("Inserisci il PIN del personale");
}

export async function cashAccessStatus() {
  const session = await useSession<StaffSession>(staffSessionConfig());
  if (!session.data.unlocked && !session.data.cashOnly) return { unlocked: false, fullStaff: false };
  const credentials = await staffCredentials();
  const version = credentials?.version ?? "initial";
  if (validStaffVersion(session.data, version)) return { unlocked: true, fullStaff: true };
  if (!session.data.cashOnly) return { unlocked: false, fullStaff: false };
  const { venueAdmin } = await import("@/lib/venue.server");
  const { data } = await (await venueAdmin()).from("license").select("cash_slide_unlock").single();
  const ok = validCashSlideVersion(session.data, version, Boolean(data?.cash_slide_unlock));
  return { unlocked: ok, fullStaff: false };
}

export async function requireCashAccess() {
  if (!(await cashAccessStatus()).unlocked) throw new Error("Apri la Cassa Banco per continuare");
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