import { createFileRoute } from "@tanstack/react-router";
import { MAIN_VENUE, validSlug } from "@/lib/venue";
import { buildPublicMenu, publicMenuEnabled, publicMenuOrigin } from "@/lib/public-menu";
import { cleanTranslations } from "@/lib/customer";
import { SEARCH_ROBOTS_DIRECTIVE } from "@/lib/search-privacy";

// Menu pubblico per il sito del locale (dallaprof.food): sola lettura, solo
// cucina, nessun prezzo, esauriti nascosti. Cambiando un piatto in Gestione
// menu il sito si aggiorna da solo entro la cache di 5 minuti. Totem, Cassa,
// Vetrina e QR menu digitale non sono toccati.
const BUCKET = "menu-photos";
const SIGN_TTL = 60 * 60;

function headers(request: Request, cache: string): Record<string, string> {
  const origin = publicMenuOrigin(request.headers.get("origin"));
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cache,
    "X-Robots-Tag": SEARCH_ROBOTS_DIRECTIVE,
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
    ...(origin
      ? {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Max-Age": "86400",
        }
      : {}),
  };
}

export const Route = createFileRoute("/api/public/menu")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: headers(request, "public, max-age=86400") }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const slug = (url.searchParams.get("v") ?? MAIN_VENUE).toLowerCase();
        if (!validSlug(slug))
          return new Response(JSON.stringify({ error: "Locale non valido" }), {
            status: 400,
            headers: headers(request, "no-store"),
          });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { scoped, venueBySlug } = await import("@/lib/venue.server");
        let venue: { id: string; name: string };
        try {
          venue = await venueBySlug(slug);
        } catch (e) {
          const notFound = e instanceof Error && e.message === "Locale non trovato";
          return new Response(JSON.stringify({ error: notFound ? "Locale non trovato" : "Menu temporaneamente non disponibile" }), {
            status: notFound ? 404 : 503,
            headers: headers(request, "no-store"),
          });
        }
        const db = scoped(supabaseAdmin, venue.id);
        const { data: banner } = await db.from("kiosk_banner").select("settings").maybeSingle();
        if (!publicMenuEnabled(slug, (banner?.settings ?? null) as Record<string, unknown> | null))
          return new Response(JSON.stringify({ error: "Menu non disponibile" }), {
            status: 404,
            headers: headers(request, "no-store"),
          });
        const [c, p] = await Promise.all([
          db
            .from("menu_categories")
            .select("id, slug, name, image_path, position, custom_kind, custom_title, custom_title_en, custom_title_fr, custom_title_es, custom_title_de, custom_title_ar, name_tr")
            .eq("active", true)
            .order("position", { ascending: true }),
          db
            .from("menu_products")
            .select("id, category_id, name, image_path, position, sold_out, cash_only, is_featured, badge_on, badge_text, description, description_en, description_fr, description_es, description_de, description_ar, food_tags")
            .eq("active", true)
            .eq("sold_out", false)
            .order("position", { ascending: true }),
        ]);
        if (c.error || p.error)
          return new Response(JSON.stringify({ error: "Menu temporaneamente non disponibile" }), {
            status: 503,
            headers: headers(request, "no-store"),
          });
        const paths = [...new Set([...(c.data ?? []), ...(p.data ?? [])].map((r) => r.image_path).filter(Boolean))];
        const urls: Record<string, string> = {};
        if (paths.length) {
          const { data } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, SIGN_TTL);
          (data ?? []).forEach((r, i) => {
            const path = paths[i];
            if (path && r.signedUrl) urls[path] = r.signedUrl;
          });
        }
        const menu = buildPublicMenu(
          slug,
          (c.data ?? []).map((r) => ({
            id: r.id,
            slug: r.slug,
            name: r.name,
            image: urls[r.image_path] ?? "",
            position: r.position,
            custom_kind: r.custom_kind,
            custom_title: r.custom_title ?? "",
            custom_title_en: r.custom_title_en ?? "",
            custom_title_fr: r.custom_title_fr ?? "",
            custom_title_es: r.custom_title_es ?? "",
            custom_title_de: r.custom_title_de ?? "",
            custom_title_ar: r.custom_title_ar ?? "",
            name_tr: cleanTranslations(r.name_tr) as Record<string, string>,
          })),
          (p.data ?? []).map((r) => ({
            id: r.id,
            category_id: r.category_id,
            name: r.name,
            image: urls[r.image_path] ?? "",
            position: r.position,
            sold_out: !!r.sold_out,
            cash_only: !!r.cash_only,
            is_featured: !!r.is_featured,
            badge_on: !!r.badge_on,
            badge_text: r.badge_text ?? "",
            description: r.description ?? "",
            description_en: r.description_en ?? "",
            description_fr: r.description_fr ?? "",
            description_es: r.description_es ?? "",
            description_de: r.description_de ?? "",
            description_ar: r.description_ar ?? "",
            food_tags: (Array.isArray(r.food_tags) ? r.food_tags : []).filter((x): x is string => typeof x === "string"),
          })),
        );
        return new Response(JSON.stringify(menu), {
          headers: headers(request, "public, max-age=300, s-maxage=300"),
        });
      },
    },
  },
});
