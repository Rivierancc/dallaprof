import { slugFromPath, stripSlug } from "@/lib/venue";

const SAFE_PATH = /^\/[a-zA-Z0-9/_-]{0,119}$/;

const ROUTE_META: Record<string, { shortName: string; bg: string; theme: string }> = {
  "/fatture": { shortName: "Riviera Fattura", bg: "#eef1f1", theme: "#15735e" },
  "/cassa-banco": { shortName: "Cassa Banco", bg: "#f4f4f5", theme: "#f4f4f5" },
  "/back-office": { shortName: "Back Office", bg: "#f4f4f5", theme: "#f4f4f5" },
  "/report-riordino": { shortName: "Riordino", bg: "#f4f4f5", theme: "#f4f4f5" },
  "/cucina": { shortName: "Cucina", bg: "#2a211a", theme: "#2a211a" },
  "/cassa": { shortName: "Cassa", bg: "#2a211a", theme: "#2a211a" },
  "/sala": { shortName: "Sala", bg: "#2a211a", theme: "#2a211a" },
  "/display": { shortName: "Display", bg: "#2a211a", theme: "#2a211a" },
  "/menu": { shortName: "Gestione Menu", bg: "#2a211a", theme: "#2a211a" },
  "/admin": { shortName: "Admin", bg: "#2a211a", theme: "#2a211a" },
};

/** Restituisce un percorso relativo sicuro per start_url del manifest web. */
export function safeStartPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!SAFE_PATH.test(trimmed) || trimmed.startsWith("//") || trimmed.includes("..")) return "/";
  return trimmed;
}

export function manifestHrefFor(startPath: string, venueName?: string): string {
  const start = safeStartPath(startPath);
  const params = new URLSearchParams({ start });
  const cleanName = venueName?.trim().slice(0, 60);
  if (cleanName) params.set("name", cleanName);
  return `/api/public/manifest?${params.toString()}`;
}

/** Costruisce il Web App Manifest specifico per la pagina e il locale corrente. */
export function buildWebManifest(rawStart: string | null | undefined, rawName?: string | null) {
  const startUrl = safeStartPath(rawStart);
  const slug = slugFromPath(startUrl);
  const routePath = stripSlug(startUrl).path;
  const meta = ROUTE_META[routePath] ?? { shortName: "Riviera Menu", bg: "#2a211a", theme: "#2a211a" };
  const venue = rawName?.replace(/[\r\n<>]/g, "").trim().slice(0, 60) || "";
  const shortName = meta.shortName;
  const name = venue && routePath !== "/" ? `${shortName} · ${venue}` : venue || shortName;
  const iconHref = slug ? `/api/public/icon?v=${encodeURIComponent(slug)}` : "/api/public/icon";

  return {
    id: startUrl,
    name,
    short_name: shortName,
    start_url: startUrl,
    scope: "/",
    display: "standalone" as const,
    background_color: meta.bg,
    theme_color: meta.theme,
    icons: [
      { src: iconHref, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: iconHref, sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}