import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { MAIN_VENUE, slugFromPath, validSlug } from "@/lib/venue";
import { safeIconSection } from "@/lib/section-icons";

// Icona dell'app (preferiti del browser, schermata Home): serve sempre il logo
// aziendale corrente, così cambiandolo da Admin l'icona si aggiorna da sola.
// Dato pubblico per scelta: lo stesso logo è già visibile nella pagina iniziale.
export const Route = createFileRoute("/api/public/icon")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
        const db = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
          auth: { persistSession: false },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });
        const url = new URL(request.url);
        const section = safeIconSection(url.searchParams.get("section"));
        const rawSize = Number(url.searchParams.get("size"));
        const size = [64, 180, 192, 512].includes(rawSize) ? rawSize : 64;
        let seg = url.searchParams.get("v") ?? "";
        if (!url.searchParams.has("v")) {
          try { seg = new URL(request.headers.get("referer") ?? "").pathname.split("/")[1] ?? ""; } catch { seg = ""; }
        }
        if (url.searchParams.has("v") && !validSlug(seg)) return new Response("Locale non valido", { status: 400 });
        const slug = slugFromPath("/" + seg) ?? MAIN_VENUE;
        const { data: venueId } = await db.rpc("public_venue_id", { p_slug: slug });
        if (!venueId) return new Response("Locale non trovato", { status: 404 });
        const { data } = await db.from("kiosk_banner").select("company_logo_path").eq("venue_id", venueId).maybeSingle();
        const path = data?.company_logo_path ?? "";
        const { renderSectionIcon } = await import("@/lib/section-icon-image");
        const headers = { "Content-Type": "image/png", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" };
        if (!/^logo-[a-z0-9-]+\.png$/.test(path)) {
          return Response.redirect(new URL(`/icons/${section}-${size}.png`, request.url).toString(), 302);
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: file, error } = await supabaseAdmin.storage.from("menu-photos").download(path);
        if (error || !file) return new Response("Icona non trovata", { status: 404 });
        try {
          return new Response(new Uint8Array(renderSectionIcon(section, size, new Uint8Array(await file.arrayBuffer()))).buffer, { headers });
        } catch {
          return new Response("Logo non valido", { status: 422 });
        }
      },
    },
  },
});
