import { MAIN_VENUE, slugFromPath, stripSlug } from "./venue";

// Asset palette, shared by PNG generation and route icon selection.
export const SECTION_ICONS = {
  totem: "#38a9e8", cash: "#e4ae32", office: "#167b89",
  kitchen: "#ef665b", display: "#7461c9", sala: "#159b70",
  menu: "#f28a31", admin: "#424b54", invoices: "#64c9ab",
  superadmin: "#16191c", stock: "#a0aa36", search: "#cd548e",
  customers: "#348bd1", manual: "#aa7654", presentation: "#c34b67",
  digital: "#29b8b0", showcase: "#9a63b9", reorder: "#527d9b",
} as const;
export type IconSection = keyof typeof SECTION_ICONS;
const ROUTE_SECTIONS: Record<string, IconSection> = {
  "cassa-banco": "cash", cassa: "cash", "back-office": "office",
  cucina: "kitchen", display: "display", sala: "sala", menu: "menu",
  admin: "admin", fatture: "invoices", superadmin: "superadmin",
  scorte: "stock", "cerca-piatti": "search", clienti: "customers",
  manuale: "manual", presentazione: "presentation", "menu-digitale": "digital",
  vetrina: "showcase", "report-riordino": "reorder",
};
export function sectionForPath(path: string): IconSection {
  const segment = stripSlug(path).path.split("/")[1] ?? "";
  return ROUTE_SECTIONS[segment] ?? "totem";
}
export function safeIconSection(raw: string | null): IconSection {
  return raw && Object.hasOwn(SECTION_ICONS, raw) ? raw as IconSection : "totem";
}
export function iconHrefFor(path: string, size: 64 | 180 | 192 | 512 = 64): string {
  const params = new URLSearchParams({ v: slugFromPath(path) ?? MAIN_VENUE, section: sectionForPath(path), size: String(size) });
  return `/api/public/icon?${params.toString()}`;
}