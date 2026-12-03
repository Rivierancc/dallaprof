import { venuePageTitle } from "@/lib/page-title";
import { ThemeGreeting } from "@/components/theme-layer";

import { createFileRoute } from "@tanstack/react-router";
import { useLiveOrders } from "@/hooks/use-orders";
import { NewsTicker } from "@/components/news-ticker";
import { useKitchenFeatures } from "@/components/kitchen-features";
import { Button } from "@/components/ui/button";
import { playSound, unlockAudio } from "@/lib/sounds";
import { useEffect, useRef } from "react";
import { VolumeX } from "lucide-react";
import { useDisplayAudio } from "@/hooks/use-display-audio";
import { DisplayBoard } from "@/components/display-board";

export const Route = createFileRoute("/display")({
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle("Display ordini", matches) },
      { name: "description", content: "Stato degli ordini: in preparazione e pronti." },
      { property: "og:title", content: venuePageTitle("Display ordini", matches) },
      { property: "og:description", content: "Stato degli ordini: in preparazione e pronti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Display,
});

function Display() {
  const orders = useLiveOrders(["preparing", "ready"]);
  const { partial, readySound, partialSound } = useKitchenFeatures();
  const soundOn = useDisplayAudio();
  const prep = orders.filter((o) => o.status === "preparing");
  const ready = orders.filter((o) => o.status === "ready").reverse();
  // Suona solo quando un ordine diventa pronto, non all'apertura della pagina.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ids = new Set(ready.map((o) => o.id));
    const previous = seen.current;
    if (previous && [...ids].some((id) => !previous.has(id))) playSound(readySound);
    seen.current = ids;
  }, [ready, readySound]);
  // Avviso «parzialmente pronto»: suona la suoneria scelta per lui quando arriva
  // una scritta nuova. Togliendo la scritta e rimettendola suona di nuovo.
  const seenNotes = useRef<Set<string> | null>(null);
  useEffect(() => {
    const keys = new Set(prep.flatMap((o) => (o.partial_notes ?? []).map((n) => `${o.id}:${n}`)));
    const previous = seenNotes.current;
    if (partial && previous && [...keys].some((k) => !previous.has(k))) playSound(partialSound);
    seenNotes.current = keys;
  }, [prep, partial, partialSound]);

  return (
    <div className="flex h-screen flex-col">
    <div className="pointer-events-none flex shrink-0 justify-end px-4 [&:has(p)]:py-3">
      <ThemeGreeting className="!mx-0 max-w-full break-words" />
    </div>
    <main className="relative grid min-h-0 flex-1 grid-cols-2 portrait:grid-cols-1 portrait:grid-rows-2">
      {!soundOn && (
        <Button type="button" variant="secondary" size="icon" aria-label="Attiva suoneria" title="Attiva suoneria"
          onClick={() => { void unlockAudio(); }}
          className="tap absolute bottom-4 left-4 z-40">
          <VolumeX aria-hidden />
        </Button>
      )}
      <DisplayBoard orders={orders} partial={partial} />
    </main>
    <NewsTicker />
    </div>
  );
}
