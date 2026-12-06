import { stripSlug } from "./venue";

export const DEVICE_ROLES = {
  cassa: { name: "Cassa", title: "Postazione Cassa", path: "/cassa", device: "il tablet o computer della cassa", section: "cash" },
  sala: { name: "Sala", title: "Tablet Sala / Camerieri", path: "/sala", device: "il tablet o telefono del cameriere", section: "sala" },
  cucina: { name: "Cucina", title: "Monitor Cucina", path: "/cucina", device: "lo schermo della cucina", section: "kitchen" },
  totem: { name: "Totem", title: "Totem Clienti", path: "/", device: "il totem dedicato ai clienti", section: "totem" },
  display: { name: "Display", title: "Tabellone Clienti", path: "/display", device: "lo schermo dei numeri per i clienti", section: "display" },
  admin: { name: "Admin", title: "Impostazioni del locale", path: "/admin", device: "il computer o tablet del responsabile", section: "admin" },
  menu: { name: "Gestione Menu", title: "Gestione Menu", path: "/menu", device: "il computer o tablet di gestione del menu", section: "menu" },
  fatture: { name: "Riviera Fattura", title: "Riviera Fattura", path: "/fatture", device: "il computer o tablet per le fatture", section: "invoices" },
} as const;
export type DeviceRole = keyof typeof DEVICE_ROLES;
export function deviceRole(raw: string): DeviceRole | null {
  return Object.hasOwn(DEVICE_ROLES, raw) ? raw as DeviceRole : null;
}
export function deviceTarget(path: string): string {
  const { slug, path: local } = stripSlug(path);
  const match = /^\/installa\/([^/]+)\/?$/.exec(local);
  const role = match?.[1] ? deviceRole(match[1]) : null;
  if (!role) return path;
  const target = DEVICE_ROLES[role].path;
  return slug ? `/${slug}${target === "/" ? "" : target}` : target;
}
export function installationPath(slug: string, role: DeviceRole): string {
  return `/${slug}/installa/${role}`;
}
export function availableDeviceRoles(v: { mode: string; cash_mode: string; invoice_mode: string }): DeviceRole[] {
  if (v.invoice_mode === "standalone") return ["fatture"];
  const roles: DeviceRole[] = v.cash_mode === "standalone" ? ["admin", "menu"] : ["cucina", "admin", "menu"];
  if (v.cash_mode !== "standalone" && v.mode !== "restaurant") roles.push("totem", "display");
  if (v.cash_mode !== "standalone" && v.mode !== "fast_food") roles.push("sala");
  if (v.cash_mode !== "off") roles.unshift("cassa");
  if (v.invoice_mode !== "off") roles.push("fatture");
  return roles;
}
export function installEnvironment(ua: string, touches = 0): "apple" | "android" | "desktop" | "embedded" {
  if (/FBAN|FBAV|Instagram|\bwv\b/i.test(ua)) return "embedded";
  if (/iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touches > 1)) return "apple";
  return /Android/i.test(ua) ? "android" : "desktop";
}