import { supabase } from "@/integrations/supabase/client";
import { browserSlug, MAIN_VENUE } from "@/lib/venue";

const cache = new Map<string, Promise<string>>();

/** Identificativo del locale aperto nel browser. */
export function browserVenueId(): Promise<string> {
  const slug = browserSlug() ?? MAIN_VENUE;
  let p = cache.get(slug);
  if (!p) {
    p = Promise.resolve(supabase.rpc("public_venue_id", { p_slug: slug })).then(({ data, error }) => {
      if (error) throw new Error("Collegamento al locale temporaneamente non disponibile. Riprova tra poco.");
      if (!data) { cache.delete(slug); throw new Error("Locale non trovato"); }
      return data;
    }).catch((error: unknown) => {
      cache.delete(slug);
      throw error;
    });
    cache.set(slug, p);
  }
  return p;
}
