// Menu pubblico per il sito del locale (dallaprof.food): sola lettura, solo
// cucina, nessun prezzo. La lista bianca è qui: qualunque campo non elencato
// (prezzi, ricette, scorte, extra, combo) non esce mai da questo modulo.

/**
 * Opt-in per locale, spento di default: la porta menu è attiva solo se il
 * locale l'ha accesa in Admin (impostazione `public_menu_site`). Unica
 * eccezione già attivata da Franco il 23/12/2026: Dalla Prof, finché in
 * Admin non viene spenta esplicitamente. Altri locali presenti o futuri
 * (demo inclusa) restano spenti finché non accendono l'interruttore.
 */
export const PUBLIC_MENU_ACTIVATED_SLUGS = ["dallaprof"] as const;

export function publicMenuEnabled(slug: string, settings: Record<string, unknown> | null | undefined): boolean {
  const flag = settings?.["public_menu_site"];
  if (typeof flag === "boolean") return flag;
  return (PUBLIC_MENU_ACTIVATED_SLUGS as readonly string[]).includes(slug);
}

export const PUBLIC_MENU_ORIGINS = ["https://dallaprof.food", "https://www.dallaprof.food"] as const;

/** Origine ammessa per CORS, oppure null: il sito del locale e basta. */
export function publicMenuOrigin(origin: string | null): string | null {
  return origin && (PUBLIC_MENU_ORIGINS as readonly string[]).includes(origin) ? origin : null;
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Categorie non-cucina da non mostrare sul sito: caffetteria, bevande,
// birre/vini/aperitivi e simili. Yogurt, dolci e pancake restano cucina.
const NON_KITCHEN = /caff|bevand|bibit|birr|aperitiv|liquor|alcol|bubble|drink|\bvin[oi]\b|\bacqua\b|\bbar\b/;

export function isKitchenCategory(category: { name: string; slug?: string }): boolean {
  const n = norm(`${category.name} ${category.slug ?? ""}`);
  // «Yogurt soft e crema caffè» è cucina anche se nel nome c'è il caffè.
  if (/yogurt/.test(n)) return true;
  return !NON_KITCHEN.test(n);
}

export type PublicMenuCategoryRow = {
  id: string;
  slug: string;
  name: string;
  image: string;
  position: number;
  custom_kind: string;
  custom_title: string;
  custom_title_en: string;
  custom_title_fr: string;
  custom_title_es: string;
  custom_title_de: string;
  custom_title_ar: string;
  name_tr: Record<string, string>;
};

export type PublicMenuProductRow = {
  id: string;
  category_id: string;
  name: string;
  image: string;
  position: number;
  sold_out: boolean;
  cash_only?: boolean;
  is_featured: boolean;
  badge_on: boolean;
  badge_text: string;
  description: string;
  description_en: string;
  description_fr: string;
  description_es: string;
  description_de: string;
  description_ar: string;
  food_tags: string[];
};

export type PublicMenu = {
  venue: string;
  updated_at: string;
  categories: {
    id: string;
    slug: string;
    name: string;
    name_tr: Record<string, string>;
    image: string;
    position: number;
    custom_title: string;
    custom_title_en: string;
    custom_title_fr: string;
    custom_title_es: string;
    custom_title_de: string;
    custom_title_ar: string;
    products: {
      id: string;
      name: string;
      description: string;
      description_en: string;
      description_fr: string;
      description_es: string;
      description_de: string;
      description_ar: string;
      image: string;
      position: number;
      is_featured: boolean;
      badge: string;
      food_tags: string[];
    }[];
  }[];
};

/**
 * Costruisce il menu del sito: solo categorie di cucina, piatti attivi non
 * solo-cassa e non esauriti (gli esauriti spariscono, senza etichetta).
 * Una categoria di cucina rimasta vuota esce, salvo i «Crea il tuo…».
 */
export function buildPublicMenu(
  venue: string,
  categories: PublicMenuCategoryRow[],
  products: PublicMenuProductRow[],
  now: Date = new Date(),
): PublicMenu {
  const visible = products.filter((p) => !p.sold_out && !p.cash_only);
  const byCategory = new Map<string, PublicMenuProductRow[]>();
  for (const p of visible) {
    const list = byCategory.get(p.category_id) ?? [];
    list.push(p);
    byCategory.set(p.category_id, list);
  }
  return {
    venue,
    updated_at: now.toISOString(),
    categories: categories
      .filter(isKitchenCategory)
      .map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        name_tr: c.name_tr,
        image: c.image,
        position: c.position,
        custom_title: c.custom_kind !== "none" ? c.custom_title : "",
        custom_title_en: c.custom_kind !== "none" ? c.custom_title_en : "",
        custom_title_fr: c.custom_kind !== "none" ? c.custom_title_fr : "",
        custom_title_es: c.custom_kind !== "none" ? c.custom_title_es : "",
        custom_title_de: c.custom_kind !== "none" ? c.custom_title_de : "",
        custom_title_ar: c.custom_kind !== "none" ? c.custom_title_ar : "",
        products: (byCategory.get(c.id) ?? [])
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            description_en: p.description_en,
            description_fr: p.description_fr,
            description_es: p.description_es,
            description_de: p.description_de,
            description_ar: p.description_ar,
            image: p.image,
            position: p.position,
            is_featured: p.is_featured,
            badge: p.badge_on ? p.badge_text : "",
            food_tags: p.food_tags,
          })),
      }))
      .filter((c) => c.products.length > 0 || c.custom_title !== "")
      .sort((a, b) => a.position - b.position),
  };
}
