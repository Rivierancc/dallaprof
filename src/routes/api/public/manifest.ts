import { createFileRoute } from "@tanstack/react-router";
import { buildWebManifest } from "@/lib/manifest";

// Manifest web dinamico: imposta start_url sulla pagina corrente (es. /cassa-banco,
// /cucina, /<sigla>/cassa-banco) così «Aggiungi alla schermata Home» su Safari iPad
// apre esattamente la schermata scelta anziché riportare sempre al Totem.
export const Route = createFileRoute("/api/public/manifest")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const manifest = buildWebManifest(url.searchParams.get("start"), url.searchParams.get("name"));
        return new Response(JSON.stringify(manifest), {
          headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});