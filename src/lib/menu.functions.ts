import { customerMenu } from "@/lib/menu-visibility";
import { cleanStockUse, stockMode, stockUseWith, STOCK_QTY_MAX, STOCK_USE_MAX, type StockMode, type StockUse } from "@/lib/stock-use";
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import type { Database } from "@/integrations/supabase/types";
import { cleanNews, NEWS_SOURCES, type NewsSettings } from "@/lib/news";
import { cleanCompanyStyle, type CompanyStyle } from "@/lib/company-style";
import { cleanCombo, cleanComboPrice, cleanGroups, cleanMaxExtras, cleanSuggest, type ChoiceGroup, type Suggest } from "@/lib/options";
import { cleanLanguages, cleanTranslations, type Translations } from "@/lib/customer";
import { cleanKitchenFeatures, type KitchenFeatures } from "@/lib/kitchen";
import { cleanAllergens } from "@/lib/allergens";
import { validStockExpiry } from "@/lib/product-expiry";

const BUCKET = "menu-photos";
const SIGN_TTL = 60 * 60;
const MAX_FILE_CHARS = 6_000_000;

const staffOnly = async () => {
  const { requireStaff } = await import("@/lib/staff.server");
  await requireStaff();
};

const kitchenOnly = async () => {
  const { requireKitchenAccess } = await import("@/lib/staff.server");
  await requireKitchenAccess();
};

const admin = createServerOnlyFn(async () => (await import("@/lib/venue.server")).venueAdmin());

// Server-side venue-scoped reader (direct browser/anon SELECT on menu/banner tables is disabled).
const publishable = admin;

const kioskOrderSessionConfig = createServerOnlyFn(async (flags: { secure?: boolean; partitioned?: boolean } = {}) => {
  const { staffSessionConfig } = await import("@/lib/staff.server");
  const { currentSlug } = await import("@/lib/venue.server");
  return { ...staffSessionConfig(flags), name: `kiosk-order-${currentSlug()}`, maxAge: 60 * 60 * 2 };
});

const sign = async (paths: string[]) => {
  const uniq = [...new Set(paths.filter(Boolean))];
  const map: Record<string, string> = {};
  if (!uniq.length) return map;
  const supabase = await admin();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(uniq, SIGN_TTL);
  if (error) return map;
  (data ?? []).forEach((r, i) => {
    const path = uniq[i];
    if (path && r.signedUrl) map[path] = r.signedUrl;
  });
  return map;
};

export type MenuCategory = {
  id: string;
  slug: string;
  name: string;
  image: string;
  image_path: string;
  position: number;
  custom_kind: CustomKind;
  custom_price: number;
  custom_title: string;
  custom_title_en: string;
  custom_title_fr: string;
  custom_title_es: string;
  custom_title_de: string;
  custom_title_ar: string;
  custom_excluded: string[];
  name_tr: Translations;
  strip: number;
  cash_color: string;
  choice_groups?: ChoiceGroup[];
};

export type CustomKind = "none" | "dolce" | "salato" | "entrambi";
export type MenuIngredient = {
  id: string;
  name: string;
  name_en: string;
  name_fr: string;
  name_es: string;
  name_de: string;
  name_ar: string;
  kind: "dolce" | "salato";
  group: string;
  price: number;
  available: boolean;
  position: number;
  allergens: string[];
  frozen: boolean;
  /** Voce solo di magazzino (bibite, cialde…): mai offerta nei «Crea il tuo». */
  stock_only: boolean;
  stock_mode: StockMode;
  /** Pezzi, oppure grammi quando la voce è contata a peso. */
  stock_qty: number;
  /** Peso in grammi di una confezione; 0 = non impostato. */
  stock_pack_grams: number;
  /** Pezzi o grammi tolti quando la voce è aggiunta come extra o scelta in un «Crea il tuo»; 0 = non scala. */
  stock_extra_qty: number;
  stock_min: number;
  stock_state: "ok" | "low" | "out";
  /** Data di scadenza facoltativa (AAAA-MM-GG); null = non tracciata. Solo personale. */
  expiry_date: string | null;
};

export type MenuProduct = {
  cash_only?: boolean;
  id: string;
  category_id: string;
  name: string;
  price: number;
  image: string;
  image_path: string;
  position: number;
  sold_out: boolean;
  is_featured: boolean;
  badge_on: boolean;
  badge_text: string;
  badge_blink: boolean;
  description: string;
  description_en: string;
  description_fr: string;
  description_es: string;
  description_de: string;
  description_ar: string;
  ingredients: string[];
  extras: MenuExtra[];
  max_extras: number;
  choice_groups: ChoiceGroup[];
  combo_items: string[];
  combo_price: number | null;
  combo_offer: boolean;
  combo_name: string;
  combo_alts: string[];
  combo_groups: ChoiceGroup[];
  combo_extras: { name: string; price: number; to?: "dish" | "side" | "drink" | undefined }[];
  suggest: Suggest;
  recipe_on: boolean;
  recipe: string;
  food_tags: string[];
  cash_color: string;
  /** Solo per il personale: consumo scorte del piatto. */
  stock_use?: StockUse[];
};

export type MenuExtra = { name: string; price: number };

const cleanIngredients = (v: unknown): string[] =>
  (Array.isArray(v) ? v : []).map((x) => String(x ?? "").trim().slice(0, 40)).filter(Boolean).slice(0, 20);
const cleanExtras = (v: unknown): MenuExtra[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => {
      const o = (x ?? {}) as { name?: unknown; price?: unknown };
      const price = Number(String(o.price ?? "").replace(",", "."));
      return { name: String(o.name ?? "").trim().slice(0, 40), price: Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : 0 };
    })
    .filter((x) => x.name)
    .slice(0, 20);

export type MenuData = { categories: MenuCategory[]; products: MenuProduct[]; ingredients: MenuIngredient[]; offersTitle: string; offersTitleTr: Translations };

export const getMenu = createServerFn({ method: "GET" }).handler(async (): Promise<MenuData> => {
  const db = await publishable();
  const { staffStatus } = await import("@/lib/staff.server");
  const isStaff = (await staffStatus()).unlocked;
  const [c, p, g, b] = await Promise.all([
    db.from("menu_categories")
      .select("id, slug, name, image_path, position, custom_kind, custom_price, custom_title, custom_title_en, custom_title_fr, custom_title_es, custom_title_de, custom_title_ar, custom_excluded, name_tr, strip, cash_color, choice_groups")
      .eq("active", true)
      .order("position", { ascending: true }),
    db.from("menu_products")
      .select("stock_use, id, category_id, name, price, image_path, position, sold_out, description, description_en, description_fr, description_es, description_de, description_ar, ingredients, extras, is_featured, badge_on, badge_text, badge_blink, max_extras, choice_groups, combo_items, combo_price, combo_offer, combo_name, combo_alts, combo_groups, combo_extras, suggest, recipe_on, recipe, food_tags, cash_color, cash_only")
      .eq("active", true)
      .order("position", { ascending: true }),
    isStaff
      ? db.from("menu_ingredients")
          .select("id, name, name_en, name_fr, name_es, name_de, name_ar, kind, grp, price, available, position, allergens, frozen, stock_only, stock_mode, stock_qty, stock_min, stock_state, stock_pack_grams, stock_extra_qty, expiry_date")
          .order("kind", { ascending: true })
          .order("position", { ascending: true })
          .order("name", { ascending: true })
      : db.from("menu_ingredients")
          .select("id, name, name_en, name_fr, name_es, name_de, name_ar, kind, grp, price, available, position, allergens, frozen, stock_only")
          .order("kind", { ascending: true })
          .order("position", { ascending: true })
          .order("name", { ascending: true }),
    db.from("kiosk_banner").select("offers_title, offers_title_tr").maybeSingle(),
  ]);
  if (g.error) throw new Error(g.error.message);
  if (c.error) throw new Error(c.error.message);
  if (p.error) throw new Error(p.error.message);
  const urls = await sign([...(c.data ?? []), ...(p.data ?? [])].map((r) => r.image_path));
  const out: MenuData = {
    offersTitle: (b.data?.offers_title ?? "").trim() || "Menu in offerta",
    offersTitleTr: cleanTranslations(b.data?.offers_title_tr),
    categories: (c.data ?? []).map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      image_path: r.image_path,
      image: urls[r.image_path] ?? "",
      position: r.position,
      custom_kind: (["dolce", "salato", "entrambi"].includes(r.custom_kind) ? r.custom_kind : "none") as CustomKind,
      custom_price: Number(r.custom_price) || 0,
      custom_title: r.custom_title,
      custom_title_en: r.custom_title_en,
      custom_title_fr: r.custom_title_fr,
      custom_title_es: r.custom_title_es,
      custom_title_de: r.custom_title_de ?? "",
      custom_title_ar: r.custom_title_ar ?? "",
      custom_excluded: Array.isArray(r.custom_excluded) ? (r.custom_excluded as unknown[]).map(String) : [],
      name_tr: cleanTranslations(r.name_tr),
      strip: Number(r.strip) || 0,
      cash_color: r.cash_color ?? "",
      choice_groups: cleanGroups(r.choice_groups),
    })),
    ingredients: (g.data ?? []).map((raw) => {
      const r = raw as unknown as Record<string, unknown>;
      return {
        id: String(r["id"] ?? ""),
        name: String(r["name"] ?? ""),
        name_en: String(r["name_en"] ?? ""),
        name_fr: String(r["name_fr"] ?? ""),
        name_es: String(r["name_es"] ?? ""),
        name_de: String(r["name_de"] ?? ""),
        name_ar: String(r["name_ar"] ?? ""),
        kind: r["kind"] === "dolce" ? "dolce" : "salato",
        group: String(r["grp"] ?? ""),
        price: Number(r["price"]) || 0,
        available: !!r["available"],
        position: Number(r["position"]) || 0,
        allergens: cleanAllergens(r["allergens"]),
        frozen: !!r["frozen"],
        stock_only: !!r["stock_only"],
        stock_mode: isStaff ? stockMode(r["stock_mode"]) : "vista",
        stock_qty: isStaff ? Number(r["stock_qty"]) || 0 : 0,
        stock_pack_grams: isStaff ? Number(r["stock_pack_grams"]) || 0 : 0,
        stock_extra_qty: isStaff ? Number(r["stock_extra_qty"]) || 0 : 0,
        stock_min: isStaff ? Number(r["stock_min"]) || 0 : 0,
        stock_state: isStaff && (r["stock_state"] === "low" || r["stock_state"] === "out") ? r["stock_state"] : "ok",
        expiry_date: isStaff && typeof r["expiry_date"] === "string" && r["expiry_date"] ? r["expiry_date"].slice(0, 10) : null,
      };
    }),
    products: (p.data ?? []).map((r) => ({
      ...(r.cash_only ? { cash_only: true } : {}),
      id: r.id,
      category_id: r.category_id,
      name: r.name,
      price: Number(r.price),
      image_path: r.image_path,
      image: urls[r.image_path] ?? "",
      position: r.position,
      sold_out: !!r.sold_out,
      is_featured: !!r.is_featured,
      badge_on: !!r.badge_on,
      badge_text: r.badge_text ?? "",
      badge_blink: !!r.badge_blink,
      description: r.description ?? "",
      description_en: r.description_en ?? "",
      description_fr: r.description_fr ?? "",
      description_es: r.description_es ?? "",
      description_de: r.description_de ?? "",
      description_ar: r.description_ar ?? "",
      ingredients: cleanIngredients(r.ingredients),
      extras: cleanExtras(r.extras),
      max_extras: cleanMaxExtras(r.max_extras),
      choice_groups: cleanGroups(r.choice_groups),
      combo_items: cleanCombo(r.combo_items),
      combo_price: cleanComboPrice(r.combo_price),
      combo_offer: !!r.combo_offer,
      combo_name: r.combo_name ?? "",
      combo_alts: cleanCombo(r.combo_alts).filter((x) => x !== r.id),
      combo_groups: cleanGroups(r.combo_groups),
      combo_extras: cleanExtras(r.combo_extras),
      suggest: cleanSuggest(r.suggest),
      recipe_on: isStaff ? r.recipe_on !== false : false,
      recipe: isStaff ? (r.recipe ?? "") : "",
      food_tags: (Array.isArray(r.food_tags) ? r.food_tags : []).filter((x): x is string => typeof x === "string"),
      cash_color: r.cash_color ?? "",
      stock_use: isStaff ? cleanStockUse(r.stock_use) : [],
    })),
  };
  return isStaff ? out : customerMenu(out);
});

export const setDescription = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; description: string }) => ({
    id: String(d.id),
    description: String(d.description ?? "").trim().slice(0, 300),
  }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase.from("menu_products").update({ description: data.description }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setProductOptions = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; ingredients: string[]; extras: MenuExtra[] }) => ({
    id: String(d.id),
    ingredients: cleanIngredients(d.ingredients),
    extras: cleanExtras(d.extras),
  }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase
      .from("menu_products")
      .update({ ingredients: data.ingredients, extras: data.extras })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setCategoryChoices = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; groups: ChoiceGroup[] }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d.id)) throw new Error("Categoria non valida.");
    const groups = cleanGroups(d.groups);
    if (groups.some(g => !g.options.length)) throw new Error("Aggiungi le opzioni prima di salvare.");
    if (new Set(groups.map(g => g.name.toLocaleLowerCase('it'))).size !== groups.length) throw new Error("I gruppi devono avere nomi diversi.");
    return { id: d.id, groups };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { data: category, error } = await db.from("menu_categories").update({ choice_groups: data.groups as never }).eq("id", data.id).select("id").maybeSingle();
    if (error || !category) throw new Error("Scelte della categoria non salvate.");
    return { ok: true as const };
  });

export const setProductRules = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; maxExtras?: number; groups?: ChoiceGroup[]; combo?: string[]; comboPrice?: number | null; suggest?: Suggest; comboGroups?: ChoiceGroup[]; comboExtras?: { name: string; price: number }[]; comboAlts?: string[] }) => ({
    id: String(d.id),
    ...(d.comboAlts !== undefined ? { combo_alts: cleanCombo(d.comboAlts).filter(x => x !== String(d.id)) } : {}),
    ...(d.comboGroups !== undefined ? { combo_groups: cleanGroups(d.comboGroups) } : {}),
    ...(d.comboExtras !== undefined ? { combo_extras: cleanExtras(d.comboExtras) } : {}),
    ...(d.comboPrice !== undefined ? { combo_price: cleanComboPrice(d.comboPrice) } : {}),
    ...(d.maxExtras !== undefined ? { max_extras: cleanMaxExtras(d.maxExtras) } : {}),
    ...(d.groups !== undefined ? { choice_groups: cleanGroups(d.groups) } : {}),
    ...(d.combo !== undefined ? { combo_items: cleanCombo(d.combo).filter(x => x !== String(d.id)) } : {}),
    ...(d.suggest !== undefined ? { suggest: cleanSuggest(d.suggest) } : {}),
  }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { id, ...row } = data;
    const { error } = await supabase.from("menu_products").update(row as never).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// Menu in offerta: mostra il piatto come menu nella sezione dedicata del totem, con un nome a scelta.
export const setComboOffer = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; on: boolean; name: string }) => ({ id: String(d.id), on: !!d.on, name: String(d.name ?? "").trim().slice(0, 60) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("menu_products").update({ combo_offer: data.on, combo_name: data.name }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setOffersTitle = createServerFn({ method: "POST" })
  .inputValidator((d: { title: string; tr?: unknown }) => ({ title: String(d.title ?? "").trim().slice(0, 40), tr: cleanTranslations(d.tr) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_banner").update({ offers_title: data.title || "Menu in offerta", offers_title_tr: data.tr as never });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setProductRecipe = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; on: boolean; recipe: string }) => ({ id: String(d.id), on: !!d.on, recipe: String(d.recipe ?? "").slice(0, 1000) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase.from("menu_products").update({ recipe_on: data.on, recipe: data.recipe }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setProductTags = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; tags: string[] }) => ({ id: String(d.id), tags: (Array.isArray(d.tags) ? d.tags : []).map((x) => String(x).slice(0, 30)).slice(0, 20) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("menu_products").update({ food_tags: data.tags }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// Accende/spegne la scheda ingredienti in cucina per TUTTI i piatti di una categoria.
export const setCategoryRecipe = createServerFn({ method: "POST" })
  .inputValidator((d: { categoryId: string; on: boolean }) => ({ categoryId: String(d.categoryId), on: !!d.on }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase.from("menu_products").update({ recipe_on: data.on }).eq("category_id", data.categoryId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setSoldOut = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; soldOut: boolean }) => ({ id: String(d.id), soldOut: !!d.soldOut }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase.from("menu_products").update({ sold_out: data.soldOut }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "categoria";

export const saveCategory = createServerFn({ method: "POST" })
  .inputValidator((d: { id?: string; name: string; imagePath?: string; position?: number; cashColor?: string }) => {
    const name = String(d.name ?? "").trim().slice(0, 40);
    if (!name) throw new Error("Il nome della categoria è obbligatorio");
    const position = Number(d.position ?? 0);
    const rawColor = d.cashColor === undefined ? undefined : String(d.cashColor).trim();
    if (rawColor !== undefined && rawColor !== "" && !/^#[0-9a-f]{6}$/i.test(rawColor)) {
      throw new Error("Colore categoria non valido");
    }
    return {
      id: d.id ? String(d.id) : null,
      name,
      imagePath: String(d.imagePath ?? "").slice(0, 200),
      position: Number.isFinite(position) ? Math.trunc(position) : 0,
      ...(rawColor !== undefined ? { cashColor: rawColor } : {}),
    };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    if (data.id) {
      const { error } = await supabase
        .from("menu_categories")
        .update({
          name: data.name,
          image_path: data.imagePath,
          position: data.position,
          ...(data.cashColor !== undefined ? { cash_color: data.cashColor } : {}),
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const base = slugify(data.name);
    const { data: clash } = await supabase.from("menu_categories").select("slug").eq("slug", base).maybeSingle();
    const slug = clash ? `${base}-${Math.random().toString(36).slice(2, 5)}` : base;
    const { data: row, error } = await supabase
      .from("menu_categories")
      .insert({
        name: data.name,
        slug,
        image_path: data.imagePath,
        position: data.position,
        cash_color: data.cashColor ?? "",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

// Riscrive la posizione di TUTTE le categorie (0..N) nell'ordine ricevuto.
export const reorderCategories = createServerFn({ method: "POST" })
  .inputValidator((d: { ids: string[] }) => {
    if (!Array.isArray(d.ids) || d.ids.length > 500) throw new Error("Elenco non valido");
    return { ids: d.ids.map(String) };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const results = await Promise.all(
      data.ids.map((id, i) => supabase.from("menu_categories").update({ position: i }).eq("id", id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error("reorderCategories", failed.error);
      throw new Error(failed.error.message);
    }
    return { ok: true as const };
  });

export const setCategoryStrip = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; strip: number }) => ({ id: String(d.id), strip: Math.max(0, Math.min(9, Math.trunc(Number(d.strip) || 0))) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { error } = await db.from("menu_categories").update({ strip: data.strip }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase.from("menu_categories").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// Sposta solo la collocazione: prezzi, visibilità, ricetta e scorte restano intatti.
export const moveProductCategory = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; category_id: string }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d.id) || !/^[a-f0-9-]{36}$/i.test(d.category_id)) throw new Error("Articolo o categoria non validi.");
    return { id: d.id, category_id: d.category_id };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const cat = await db.from("menu_categories").select("id").eq("id", data.category_id).maybeSingle();
    if (cat.error || !cat.data) throw new Error("Categoria non trovata.");
    const last = await db.from("menu_products").select("position").eq("category_id", data.category_id).order("position", { ascending: false }).limit(1);
    if (last.error) throw new Error("Categoria non disponibile.");
    const moved = await db.from("menu_products").update({ category_id: data.category_id, position: (last.data?.[0]?.position ?? 0) + 1 }).eq("id", data.id).select("id").maybeSingle();
    if (moved.error || !moved.data) throw new Error("Articolo non spostato.");
    return { id: moved.data.id };
  });

// Duplica un piatto con tutti i dettagli in fondo alla categoria scelta.
export const duplicateProduct = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; category_id: string }) => ({ id: String(d.id), category_id: String(d.category_id) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { data: src } = await supabase.from("menu_products").select("*").eq("id", data.id).maybeSingle();
    if (!src) throw new Error("Piatto non trovato");
    const { data: cat } = await supabase.from("menu_categories").select("id").eq("id", data.category_id).maybeSingle();
    if (!cat) throw new Error("Categoria non trovata");
    await (await import("@/lib/license.functions")).assertProductAllowed();
    const { data: last } = await supabase.from("menu_products").select("position").eq("category_id", data.category_id).order("position", { ascending: false }).limit(1);
    const same = src.category_id === data.category_id;
    const { id: _id, created_at: _c, featured_at: _f, ...rest } = src as Record<string, unknown> & { id: string };
    const row = {
      ...rest,
      category_id: data.category_id,
      name: same ? `${src.name} (copia)`.slice(0, 60) : src.name,
      position: (last?.[0]?.position ?? 0) + 1,
      is_featured: false,
    };
    const { data: ins, error } = await supabase.from("menu_products").insert(row as never).select("id").single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const saveProduct = createServerFn({ method: "POST" })
  .inputValidator((d: { id?: string; category_id: string; name: string; price: number; imagePath?: string; position?: number; cashColor?: string }) => {
    const name = String(d.name ?? "").trim().slice(0, 60);
    const price = Number(String(d.price ?? "").replace(",", "."));
    if (!name) throw new Error("Il nome del piatto è obbligatorio");
    if (!Number.isFinite(price) || price < 0) throw new Error("Prezzo non valido");
    const position = Number(d.position ?? 0);
    const rawColor = d.cashColor === undefined ? undefined : String(d.cashColor).trim();
    if (rawColor !== undefined && rawColor !== "" && !/^#[0-9a-f]{6}$/i.test(rawColor)) {
      throw new Error("Colore piatto non valido");
    }
    return {
      id: d.id ? String(d.id) : null,
      category_id: String(d.category_id),
      name,
      price: Math.round(price * 100) / 100,
      imagePath: String(d.imagePath ?? "").slice(0, 200),
      position: Number.isFinite(position) ? Math.trunc(position) : 0,
      ...(rawColor !== undefined ? { cashColor: rawColor } : {}),
    };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { data: cat } = await supabase.from("menu_categories").select("id").eq("id", data.category_id).maybeSingle();
    if (!cat) throw new Error("Categoria non trovata");
    if (data.id) {
      const { error } = await supabase
        .from("menu_products")
        .update({
          category_id: data.category_id,
          name: data.name,
          price: data.price,
          image_path: data.imagePath,
          position: data.position,
          ...(data.cashColor !== undefined ? { cash_color: data.cashColor } : {}),
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    await (await import("@/lib/license.functions")).assertProductAllowed();
    const { data: row, error } = await supabase
      .from("menu_products")
      .insert({
        category_id: data.category_id,
        name: data.name,
        price: data.price,
        image_path: data.imagePath,
        position: data.position,
        cash_color: data.cashColor ?? "",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase.from("menu_products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

function detectImageType(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return { ext: "png", mime: "image/png" };
  }
  // WebP: RIFF....WEBP
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return { ext: "webp", mime: "image/webp" };
  }
  // GIF: GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
    return { ext: "gif", mime: "image/gif" };
  }
  return null;
}

export const uploadMenuPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: { file: string }) => {
    const file = String(d.file ?? "");
    if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(file) || file.length > MAX_FILE_CHARS) {
      throw new Error("Foto non valida o troppo grande");
    }
    return { file };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const comma = data.file.indexOf(",");
    if (comma < 0) throw new Error("Foto non valida");
    let bin: string;
    try {
      bin = atob(data.file.slice(comma + 1));
    } catch {
      throw new Error("Foto non valida");
    }
    if (!bin.length || bin.length > 4_500_000) throw new Error("Foto non valida o troppo grande");
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const detected = detectImageType(bytes);
    if (!detected) throw new Error("Formato immagine non supportato (usa JPG, PNG o WebP)");
    const path = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.${detected.ext}`;
    const supabase = await admin();
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
      contentType: detected.mime,
      upsert: true,
    });
    if (error) throw new Error(error.message);
    return { path };
  });

// Max 3 piatti in evidenza: attivandone un quarto si toglie il più vecchio.
export const setFeatured = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; featured: boolean }) => ({ id: String(d.id), featured: !!d.featured }))
  .handler(async ({ data }) => {
    await staffOnly();
    const supabase = await admin();
    const { error } = await supabase
      .from("menu_products")
      .update({ is_featured: data.featured, featured_at: data.featured ? new Date().toISOString() : null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.featured) {
      const { data: rows } = await supabase
        .from("menu_products")
        .select("id")
        .eq("is_featured", true)
        .order("featured_at", { ascending: false, nullsFirst: false });
      const extra = (rows ?? []).slice(3).map((r) => r.id);
      if (extra.length) await supabase.from("menu_products").update({ is_featured: false, featured_at: null }).in("id", extra);
    }
    return { ok: true as const };
  });

export const setBadge = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; on: boolean; text: string; blink: boolean }) => ({
    id: String(d.id), on: !!d.on, blink: !!d.blink, text: String(d.text ?? "").trim().slice(0, 24),
  }))
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { error } = await db.from("menu_products").update({ badge_on: data.on && !!data.text, badge_text: data.text, badge_blink: data.blink }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const TR_COLS = { EN: "description_en", FR: "description_fr", ES: "description_es", DE: "description_de", AR: "description_ar" } as const;
export const setTranslation = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; language: keyof typeof TR_COLS; description: string }) => {
    const column = TR_COLS[d.language];
    if (!column) throw new Error("Lingua non valida");
    return { id: String(d.id), column, description: String(d.description ?? "").trim().slice(0, 300) };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { error } = await db.from("menu_products").update({ [data.column]: data.description } as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getLanguages = createServerFn({ method: "GET" }).handler(async () => {
  const { data } = await (await publishable()).from("kiosk_banner").select("languages").maybeSingle();
  return cleanLanguages(data?.languages);
});

export const saveLanguages = createServerFn({ method: "POST" })
  .inputValidator((d: { languages: unknown }) => ({ languages: cleanLanguages(d?.languages) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_banner").update({ languages: data.languages as never });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const createKioskOrder = createServerFn({ method: "POST" })
  .inputValidator((d: { dine_option: string; items: unknown[]; total: number; discount: number; payment_method?: string | null; memberId?: string | null; secure?: boolean; partitioned?: boolean }) => {
    if (!["qui", "asporto"].includes(d?.dine_option)) throw new Error("Modalità di consumo non valida");
    const items = Array.isArray(d?.items) ? d.items.slice(0, 80) : [];
    if (!items.length) throw new Error("Carrello vuoto");
    // Il Totem non sceglie più il metodo: resta vuoto finché la Cassa incassa.
    const payment_method = d?.payment_method === "card" ? "card" : d?.payment_method === "cash" ? "cash" : null;
    // Il cliente che il Totem mostra come riconosciuto in questo momento: senza di lui nessuno sconto.
    const memberId = typeof d?.memberId === "string" && /^[0-9a-f-]{36}$/i.test(d.memberId) ? d.memberId : null;
    return { dine_option: d.dine_option, items, payment_method, memberId, secure: !!d?.secure, partitioned: !!d?.partitioned };
  })
  .handler(async ({ data }) => {
    const db = await admin();
    const { currentVenueId } = await import("@/lib/venue.server");
    const venueId = await currentVenueId();
    const { data: allowed } = await db.rpc("license_allows_orders_v", { v: venueId });
    if (!allowed) throw new Error("Ordini non abilitati per questo locale");

    const [{ data: prods }, { data: cats }, { data: ings }, { data: bannerRow }] = await Promise.all([
      db.from("menu_products").select("id, category_id, name, price, sold_out, extras, choice_groups, combo_items, combo_price, combo_name, combo_alts, combo_groups, combo_extras, suggest").eq("active", true),
      db.from("menu_categories").select("id, name, custom_kind, custom_price, custom_title, custom_excluded, choice_groups").eq("active", true),
      db.from("menu_ingredients").select("id, name, kind, grp, price, available, stock_only"),
      db.from("kiosk_banner").select("loyalty, settings").maybeSingle(),
    ]);

    const { cleanLoyalty, birthdayNear, PAID_STATUSES } = await import("@/lib/loyalty");
    const loyalty = cleanLoyalty(bannerRow?.loyalty);

    const { useSession } = await import("@tanstack/react-start/server");
    const { staffSessionConfig } = await import("@/lib/staff.server");
    const { currentSlug } = await import("@/lib/venue.server");
    const ms = await useSession<{ memberId?: string }>({ ...staffSessionConfig(data), name: `kiosk-member-${currentSlug()}`, maxAge: 60 * 30 });
    // Vale solo se il cliente è riconosciuto adesso sullo schermo: un accesso rimasto in memoria da prima non dà sconti.
    const sessionMemberId = ms.data.memberId && ms.data.memberId === data.memberId ? ms.data.memberId : null;

    let memberPricing: import("@/lib/kiosk-pricing").PricingMember | null = null;
    // Cliente riconosciuto dalla sessione del Totem: l'ordine nasce già collegato a lui, senza una seconda chiamata.
    let linkedMember: { id: string; gift: unknown; canBirthday: boolean; hasGift: boolean } | null = null;
    if (sessionMemberId && loyalty.on) {
      const { data: cust } = await db
        .from("venue_customers")
        .select("id, birth_day, birth_month, birthday_gift, birthday_verified")
        .eq("id", sessionMemberId)
        .maybeSingle();
      if (cust) {
        const [{ data: paidOrders }, { count: anyOrders }] = await Promise.all([
          db.from("orders").select("id").eq("customer_id", cust.id).in("status", PAID_STATUSES).limit(1),
          db.from("orders").select("id", { count: "exact", head: true }).eq("customer_id", cust.id),
        ]);
        const hasPaidHistory = (paidOrders ?? []).length > 0;
        const near = birthdayNear(cust.birth_day, cust.birth_month, loyalty.birthday_days);
        const year = new Date().getFullYear();
        const rawGift = cust.birthday_gift as { year?: unknown; ids?: unknown; used?: unknown; disc_year?: unknown } | null;
        const verified = Boolean(cust.birthday_verified);
        const canBirthday = verified && hasPaidHistory && near && Number(rawGift?.disc_year || 0) !== year;
        const allowedGiftIds = verified && hasPaidHistory && near && rawGift && rawGift.used !== true && Number(rawGift.year) === year && Array.isArray(rawGift.ids)
          ? rawGift.ids.filter((x): x is string => typeof x === "string")
          : [];
        memberPricing = { firstOrder: !anyOrders, birthday: canBirthday, allowedGiftIds };
        // Il compleanno si consuma solo se questo ordine lo usa davvero: lo decide memberBirthdayUse a ordine salvato.
        linkedMember = { id: cust.id, gift: cust.birthday_gift, canBirthday: canBirthday && loyalty.birthday_pct > 0, hasGift: allowedGiftIds.length > 0 };
      }
    }

    const { priceKioskOrder } = await import("@/lib/kiosk-pricing");
    const { suggestionLimit } = await import("./suggestion-limit");
    const priced = priceKioskOrder({
      rawItems: data.items,
      products: (prods ?? []).map((p) => ({ ...p, price: Number(p.price) || 0 })),
      categories: (cats ?? []).map((c) => ({ ...c, custom_price: Number(c.custom_price) || 0 })),
      ingredients: (ings ?? []).filter((g) => !g.stock_only).map((g) => ({ ...g, price: Number(g.price) || 0 })),
      loyalty,
      member: memberPricing,
      suggestionLimit: suggestionLimit(bannerRow?.settings),
    });

    const newId = crypto.randomUUID();
    const { error } = await db.from("orders").insert({
      id: newId,
      dine_option: data.dine_option,
      items: priced.items as never,
      total: priced.total,
      discount: priced.discount,
      payment_method: data.payment_method,
      status: "awaiting_payment",
      paid_at: null,
      customer_id: linkedMember?.id ?? null,
    } as never);
    if (error) throw new Error("Impossibile inviare l'ordine");
    // A ordine inviato il Totem dimentica il cliente: il prossimo ordine riparte anonimo.
    if (ms.data.memberId) await ms.clear();
    if (linkedMember) {
      const { memberBirthdayUse } = await import("@/lib/loyalty");
      const next = memberBirthdayUse(linkedMember.gift, { year: new Date().getFullYear(), usedGift: linkedMember.hasGift && priced.items.some((i) => (i as { gift?: unknown }).gift === true), usedDiscount: linkedMember.canBirthday && priced.discount > 0 });
      if (next) await db.from("venue_customers").update({ birthday_gift: next as never }).eq("id", linkedMember.id);
    }
    const s = await useSession<{ orderId?: string }>(await kioskOrderSessionConfig(data));
    await s.update({ orderId: newId });
    return { id: newId };
  });

export const getCustomerOrder = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.id)) throw new Error("Ordine non valido");
    return { id: d.id };
  })
  .handler(async ({ data }) => {
    const { staffStatus } = await import("@/lib/staff.server");
    const isStaff = (await staffStatus()).unlocked;
    if (!isStaff) {
      const { useSession } = await import("@tanstack/react-start/server");
      const s = await useSession<{ orderId?: string }>(await kioskOrderSessionConfig());
      if (s.data.orderId !== data.id) return null;
    }
    const { data: order, error } = await (await admin())
      .from("orders")
      .select("id, order_number, status, paid_at, total, dine_option, items, created_at, payment_method, discount")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return order;
  });

const txt = (v: unknown, n = 40) => String(v ?? "").trim().slice(0, n);

export const saveIngredient = createServerFn({ method: "POST" })
  .inputValidator((d: { id?: string; name: string; name_en?: string; name_fr?: string; name_es?: string; name_de?: string; name_ar?: string; group?: string; kind: string; price: number | string; available?: boolean }) => {
    const name = txt(d.name);
    if (!name) throw new Error("Il nome dell'ingrediente è obbligatorio");
    const price = Number(String(d.price ?? "0").replace(",", "."));
    if (!Number.isFinite(price) || price < 0) throw new Error("Prezzo non valido");
    return {
      id: d.id ? String(d.id) : null,
      row: {
        name,
        name_en: txt(d.name_en),
        name_fr: txt(d.name_fr),
        name_es: txt(d.name_es),
        name_de: txt(d.name_de),
        name_ar: txt(d.name_ar),
        grp: txt(d.group, 30),
        kind: d.kind === "dolce" ? "dolce" : "salato",
        price: Math.round(price * 100) / 100,
        available: d.available !== false,
      },
    };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const q = data.id
      ? db.from("menu_ingredients").update(data.row).eq("id", data.id)
      : db.from("menu_ingredients").insert(data.row);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// Scorte, allergeni e gelo di un ingrediente (pagina Scorte). Solo personale.
export const saveIngredientInfo = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; allergens?: string[]; frozen?: boolean; stock_mode?: string; stock_qty?: number; stock_min?: number; stock_pack_grams?: number; stock_extra_qty?: number; stock_state?: string; group?: string; expiry_date?: string | null }) => {
    const row: Database["public"]["Tables"]["menu_ingredients"]["Update"] = {};
    if (d.group !== undefined) row.grp = String(d.group).trim().slice(0, 40);
    if (d.allergens !== undefined) row.allergens = cleanAllergens(d.allergens);
    if (d.frozen !== undefined) row.frozen = !!d.frozen;
    if (d.stock_mode !== undefined) row.stock_mode = stockMode(d.stock_mode);
    const int = (v: unknown) => Math.max(0, Math.min(STOCK_QTY_MAX, Math.round(Number(v) || 0)));
    if (d.stock_pack_grams !== undefined) row.stock_pack_grams = int(d.stock_pack_grams);
    if (d.stock_extra_qty !== undefined) row.stock_extra_qty = Math.min(STOCK_USE_MAX, int(d.stock_extra_qty));
    if (d.stock_qty !== undefined) row.stock_qty = int(d.stock_qty);
    if (d.stock_min !== undefined) row.stock_min = int(d.stock_min);
    if (d.stock_state !== undefined) row.stock_state = ["low", "out"].includes(d.stock_state) ? d.stock_state : "ok";
    if (d.expiry_date !== undefined) {
      if (d.expiry_date !== null && !validStockExpiry(String(d.expiry_date))) throw new Error("Data di scadenza non valida");
      row.expiry_date = d.expiry_date;
    }
    return { id: String(d.id), row };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { error } = await db.from("menu_ingredients").update(data.row).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// Quanti pezzi (o grammi, per le voci a peso) di una voce di Scorte toglie ogni vendita del piatto (0 = non scala). Solo personale.
export const setProductStockUse = createServerFn({ method: "POST" })
  .inputValidator((d: { productId: string; ingredientId: string; qty: number }) => {
    const id = /^[a-f0-9-]{36}$/i;
    if (!id.test(String(d?.productId)) || !id.test(String(d?.ingredientId))) throw new Error("Piatto o voce di scorta non validi");
    return { productId: String(d.productId), ingredientId: String(d.ingredientId), qty: Math.max(0, Math.min(STOCK_USE_MAX, Math.round(Number(d.qty) || 0))) };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const [{ data: product }, { data: delivery }, { data: ingredient }] = await Promise.all([
      db.from("menu_products").select("id, stock_use").eq("id", data.productId).maybeSingle(),
      db.from("cash_delivery_products").select("id, stock_use").eq("id", data.productId).maybeSingle(),
      db.from("menu_ingredients").select("id").eq("id", data.ingredientId).maybeSingle(),
    ]);
    // Il piatto può essere del locale oppure di un listino Deliveroo / Just Eat: la regola resta sul suo prodotto.
    const target = product ?? delivery;
    if (!target || !ingredient) throw new Error("Piatto o voce di scorta non trovati");
    const stock_use = stockUseWith(cleanStockUse(target.stock_use), data.ingredientId, data.qty);
    const { error } = await db.from(product ? "menu_products" : "cash_delivery_products").update({ stock_use: stock_use as never }).eq("id", data.productId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export type DeliveryStockDish = { id: string; name: string; platform: "deliveroo" | "justeat"; stock_use: StockUse[] };
// Prodotti attivi dei listini Deliveroo e Just Eat con il loro consumo di scorte (pagina Scorte). Solo personale.
export const deliveryStockDishes = createServerFn({ method: "GET" }).handler(async (): Promise<DeliveryStockDish[]> => {
  await staffOnly();
  const db = await admin();
  const { data, error } = await db.from("cash_delivery_products").select("id, name, platform, stock_use").eq("active", true).order("position").limit(1000);
  if (error) throw new Error("Listini delle consegne non disponibili");
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, platform: r.platform === "justeat" ? "justeat" : "deliveroo", stock_use: cleanStockUse(r.stock_use) }));
});

export const deleteIngredient = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { error } = await db.from("menu_ingredients").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// Elimina un ingrediente dall'archivio; se indicato, lo sostituisce nei piatti (altrimenti i piatti restano invariati).
export const deleteIngredientSafe = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; replaceWith?: string }) => ({ id: String(d.id), replaceWith: String(d.replaceWith ?? "").trim().slice(0, 80) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { data: g, error: e1 } = await db.from("menu_ingredients").select("name").eq("id", data.id).maybeSingle();
    if (e1) throw new Error(e1.message);
    if (!g) return { ok: true as const, changed: 0 };
    let changed = 0;
    if (data.replaceWith) {
      const old = g.name.toLowerCase();
      const sw = (n: string) => (n.toLowerCase() === old ? data.replaceWith : n);
      const { data: prods, error: e2 } = await db.from("menu_products").select("id, ingredients, extras, choice_groups");
      if (e2) throw new Error(e2.message);
      for (const p of prods ?? []) {
        const ing = (p.ingredients as string[]).map(sw).filter((n, i, a) => a.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i);
        const ex = (p.extras as { name: string }[]).map((x) => ({ ...x, name: sw(x.name) }));
        const cg = (p.choice_groups as { options: { name: string }[] }[]).map((c) => ({ ...c, options: c.options.map((o) => ({ ...o, name: sw(o.name) })) }));
        const before = JSON.stringify([p.ingredients, p.extras, p.choice_groups]);
        if (before === JSON.stringify([ing, ex, cg])) continue;
        const { error } = await db.from("menu_products").update({ ingredients: ing, extras: ex, choice_groups: cg } as never).eq("id", p.id);
        if (error) throw new Error(error.message);
        changed++;
      }
    }
    const { error } = await db.from("menu_ingredients").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const, changed };
  });

export const setCategoryCustom = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; kind: string; price: number | string; excluded?: string[] }) => {
    const excluded = Array.isArray(d.excluded) ? d.excluded.map(String).slice(0, 1000) : undefined;
    const price = Number(String(d.price ?? "0").replace(",", "."));
    if (!Number.isFinite(price) || price < 0) throw new Error("Prezzo non valido");
    const kind = ["dolce", "salato", "entrambi"].includes(d.kind) ? d.kind : "none";
    return { id: String(d.id), kind, price: Math.round(price * 100) / 100, excluded };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { error } = await db.from("menu_categories").update({ custom_kind: data.kind, custom_price: data.price, ...(data.excluded ? { custom_excluded: data.excluded } : {}) } as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setCategoryCustomTitles = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; custom_title: string; custom_title_en: string; custom_title_fr: string; custom_title_es: string; custom_title_de?: string; custom_title_ar?: string }) => ({
    id: String(d.id),
    custom_title: txt(d.custom_title, 120),
    custom_title_en: txt(d.custom_title_en, 120),
    custom_title_fr: txt(d.custom_title_fr, 120),
    custom_title_es: txt(d.custom_title_es, 120),
    custom_title_de: txt(d.custom_title_de, 120),
    custom_title_ar: txt(d.custom_title_ar, 120),
  }))
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    const { id, ...titles } = data;
    const { error } = await db.from("menu_categories").update(titles).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setCategoryNameTr = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; tr: unknown }) => ({ id: String(d.id), tr: cleanTranslations(d.tr) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("menu_categories").update({ name_tr: data.tr as never }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// ---- Temi delle ricorrenze (lettura pubblica, scrittura solo personale) ----
import type { KioskTheme } from "@/lib/themes";

const hex = (v: unknown, d: string) => (/^#[0-9a-fA-F]{6}$/.test(String(v ?? "")) ? String(v) : d);
const md = (v: unknown) => (/^\d\d-\d\d$/.test(String(v ?? "")) ? String(v) : "");

export const getThemes = createServerFn({ method: "GET" }).handler(async (): Promise<KioskTheme[]> => {
  const { data, error } = await (await publishable()).from("kiosk_themes").select("*").order("position").order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id, name: r.name,
    mode: (["on", "auto"].includes(r.mode) ? r.mode : "off") as KioskTheme["mode"],
    start_md: r.start_md, end_md: r.end_md, bg: r.bg, primary_color: r.primary_color, accent: r.accent,
    decor: r.decor, anim: (["float", "none"].includes(r.anim) ? r.anim : "fall") as KioskTheme["anim"],
    greeting: r.greeting, greeting_en: r.greeting_en, greeting_fr: r.greeting_fr, greeting_es: r.greeting_es, position: r.position,
  }));
});

export const saveTheme = createServerFn({ method: "POST" })
  .inputValidator((d: Partial<KioskTheme>) => {
    const name = txt(d.name, 40);
    if (!name) throw new Error("Il nome del tema è obbligatorio");
    return {
      id: d.id ? String(d.id) : null,
      row: {
        name,
        mode: ["on", "auto"].includes(String(d.mode)) ? String(d.mode) : "off",
        start_md: md(d.start_md), end_md: md(d.end_md),
        bg: hex(d.bg, "#1a1410"), primary_color: hex(d.primary_color, "#e0432b"), accent: hex(d.accent, "#f5c842"),
        decor: txt(d.decor, 60), anim: ["float", "none"].includes(String(d.anim)) ? String(d.anim) : "fall",
        greeting: txt(d.greeting, 60), greeting_en: txt(d.greeting_en, 60), greeting_fr: txt(d.greeting_fr, 60), greeting_es: txt(d.greeting_es, 60),
        position: Number.isFinite(Number(d.position)) ? Math.round(Number(d.position)) : 0,
      },
    };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const db = await admin();
    // Un solo tema può essere "sempre acceso": accenderne uno spegne gli altri accesi a mano.
    if (data.row.mode === "on") {
      const q = db.from("kiosk_themes").update({ mode: "off" }).eq("mode", "on");
      const { error } = data.id ? await q.neq("id", data.id) : await q;
      if (error) throw new Error(error.message);
    }
    const { error } = data.id
      ? await db.from("kiosk_themes").update(data.row).eq("id", data.id)
      : await db.from("kiosk_themes").insert(data.row);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const deleteTheme = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_themes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const getCompany = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await publishable()).from("kiosk_banner").select("company_description, company_logo_path, company_style").maybeSingle();
  if (error) throw new Error(error.message);
  const path = data?.company_logo_path ?? "";
  const urls = await sign([path]);
  return { description: data?.company_description ?? "", logoPath: path, logo: urls[path] ?? "", style: cleanCompanyStyle(data?.company_style) };
});

export const saveCompany = createServerFn({ method: "POST" })
  .inputValidator((d: { description: string; logoPath: string; style?: CompanyStyle }) => {
    const logoPath = String(d.logoPath ?? "");
    if (logoPath && !/^logo-[a-z0-9-]+\.png$/.test(logoPath)) throw new Error("Logo non valido");
    return { description: String(d.description ?? "").trim().slice(0, 500), logoPath, style: cleanCompanyStyle(d.style) };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_banner").upsert({ company_description: data.description, company_logo_path: data.logoPath, company_style: data.style });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const uploadCompanyLogo = createServerFn({ method: "POST" })
  .inputValidator((d: { file: string }) => {
    const file = String(d.file ?? "");
    if (!file.startsWith("data:image/png;base64,") || file.length > MAX_FILE_CHARS) throw new Error("Logo non valido o troppo grande");
    return { file };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const bin = atob(data.file.slice(data.file.indexOf(",") + 1));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    if (![137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) throw new Error("Logo non valido");
    const path = `logo-${crypto.randomUUID()}.png`;
    const { error } = await (await admin()).storage.from(BUCKET).upload(path, bytes, { contentType: "image/png" });
    if (error) throw new Error(error.message);
    return { path };
  });

export const getBanner = createServerFn({ method: "GET" }).handler(async (): Promise<Record<string, string | number | boolean>> => {
  const { data, error } = await (await publishable()).from("kiosk_banner").select("settings").maybeSingle();
  if (error) throw new Error(error.message);
  const { publicBannerSettings } = await import('./expiry-notifications');
  return publicBannerSettings(data?.settings) as Record<string, string | number | boolean>;
});

export const saveBanner = createServerFn({ method: "POST" })
  .inputValidator((d: { settings: Record<string, unknown> }) => {
    if (!d || typeof d.settings !== "object" || JSON.stringify(d.settings).length > 100000) throw new Error("Dati non validi");
    return d;
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const { writeBannerSettings } = await import('./banner-settings.server');
    await writeBannerSettings(data.settings);
    return { ok: true };
  });

// Linea di separazione tra i piatti in Gestione menu: lettura libera, scrittura solo personale.
export const getDivider = createServerFn({ method: "GET" }).handler(async (): Promise<Record<string, string | boolean>> => {
  const { data, error } = await (await publishable()).from("kiosk_banner").select("divider").maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.divider ?? {}) as Record<string, string | boolean>;
});

export const saveDivider = createServerFn({ method: "POST" })
  .inputValidator((d: { on: boolean; color: string; style: string; width: string }) => {
    const color = String(d.color ?? "");
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("Colore non valido");
    if (!["solid", "dashed", "dotted", "double"].includes(String(d.style))) throw new Error("Stile non valido");
    if (!["s", "m", "l"].includes(String(d.width))) throw new Error("Spessore non valido");
    return { on: !!d.on, color, style: String(d.style), width: String(d.width) };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_banner").update({ divider: data as never });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getNewsSettings = createServerFn({ method: "GET" }).handler(async (): Promise<NewsSettings> => {
  const { data } = await (await publishable()).from("kiosk_banner").select("news").maybeSingle();
  return cleanNews(data?.news);
});

export const saveNewsSettings = createServerFn({ method: "POST" })
  .inputValidator((d: NewsSettings) => cleanNews(d))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_banner").update({ news: data as never });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const decode = (t: string) => t.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, "").trim();
async function feedTitles(url: string): Promise<string[]> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "TotemBurger/1.0" }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const xml = await res.text();
    return [...xml.matchAll(/<item[\s>][\s\S]*?<title>([\s\S]*?)<\/title>/g)].map((m) => decode(m[1] ?? "")).filter(Boolean).slice(0, 10);
  } catch { return []; }
}

/** Titoli delle fonti scelte, alternati tra loro, per la striscia che scorre. */
export const getNews = createServerFn({ method: "GET" }).handler(async (): Promise<{ source: string; title: string }[]> => {
  const { data } = await (await publishable()).from("kiosk_banner").select("news").maybeSingle();
  const settings = cleanNews(data?.news);
  if (!settings.on) return [];
  const lists = await Promise.all(settings.sources.map(async (s) => (await feedTitles(NEWS_SOURCES[s].url)).map((title) => ({ source: NEWS_SOURCES[s].name, title }))));
  const out: { source: string; title: string }[] = [];
  for (let i = 0; i < 10; i++) for (const l of lists) if (l[i]) out.push(l[i]!);
  return out.slice(0, 30);
});

// Funzioni cucina attivabili da Admin: avvisi parziali, storico, spunta piatti, consegne.
export type { KitchenFeatures } from "@/lib/kitchen";

export const getKitchenFeatures = createServerFn({ method: "GET" }).handler(async (): Promise<KitchenFeatures> => {
  const { data, error } = await (await publishable()).from("kiosk_banner").select("kitchen").maybeSingle();
  if (error) throw new Error(error.message);
  return cleanKitchenFeatures(data?.kitchen as Partial<KitchenFeatures> | null);
});

export const saveKitchenFeatures = createServerFn({ method: "POST" })
  .inputValidator((d: KitchenFeatures) => cleanKitchenFeatures({ partial: !!d.partial, history: !!d.history, checklist: !!d.checklist, delivery: !!d.delivery, displayTill: d.displayTill, displayKitchen: d.displayKitchen, readySound: d.readySound, partialSound: d.partialSound }))
  .handler(async ({ data }) => {
    await staffOnly();
    const { error } = await (await admin()).from("kiosk_banner").update({ kitchen: data as never });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setOrderKitchenInfo = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string; partial_notes?: string[]; checked_items?: string[]; delivered_items?: string[] }) => ({
    id: String(d.id),
    partial_notes: d.partial_notes?.map((s) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 10),
    checked_items: d.checked_items?.map(String).slice(0, 100),
    delivered_items: d.delivered_items?.map(String).slice(0, 100),
  }))
  .handler(async ({ data }) => {
    await kitchenOnly();
    const patch: Record<string, unknown> = {};
    if (data.partial_notes) patch["partial_notes"] = data.partial_notes;
    if (data.checked_items) patch["checked_items"] = data.checked_items;
    if (data.delivered_items) patch["delivered_items"] = data.delivered_items;
    const { error } = await (await admin()).from("orders").update(patch as never).eq("id", data.id).in("status", ["preparing", "ready"]);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Salvaschermo del totem: video caricato dal personale nella cartella privata delle foto.
export const uploadSaverVideo = createServerFn({ method: "POST" })
  .inputValidator((d: { file: string }) => {
    const file = String(d.file ?? "");
    const m = /^data:video\/(mp4|webm|quicktime);base64,/.exec(file);
    if (!m || file.length > 28_000_000) throw new Error("Video non valido o troppo grande");
    return { file, ext: (m[1] === "quicktime" ? "mov" : m[1]) as "mp4" | "webm" | "mov" };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const bin = atob(data.file.slice(data.file.indexOf(",") + 1));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const path = `video-${crypto.randomUUID()}.${data.ext}`;
    const { error } = await (await admin()).storage.from(BUCKET).upload(path, bytes, { contentType: data.ext === "mov" ? "video/quicktime" : `video/${data.ext}` });
    if (error) throw new Error(error.message);
    return { path };
  });

export const getSaverVideo = createServerFn({ method: "GET" })
  .inputValidator((d: { path: string }) => {
    const path = String(d.path ?? "");
    if (!/^video-[0-9a-f-]{36}\.(mp4|webm|mov)$/.test(path)) throw new Error("Video non valido");
    return { path };
  })
  .handler(async ({ data }) => (await sign([data.path]))[data.path] ?? "");

export const uploadSaverPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: { file: string }) => {
    const file = String(d.file ?? "");
    const m = /^data:image\/(jpeg|png|webp);base64,/.exec(file);
    if (!m || file.length > 14_000_000) throw new Error("Foto non valida o troppo grande");
    return { file, ext: m[1] === "jpeg" ? "jpg" : m[1] };
  })
  .handler(async ({ data }) => {
    await staffOnly();
    const bin = atob(data.file.slice(data.file.indexOf(",") + 1));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const path = `saver-${crypto.randomUUID()}.${data.ext}`;
    const { error } = await (await admin()).storage.from(BUCKET).upload(path, bytes, { contentType: `image/${data.ext === "jpg" ? "jpeg" : data.ext}` });
    if (error) throw new Error(error.message);
    return { path };
  });

export const getSaverPhotos = createServerFn({ method: "GET" })
  .inputValidator((d: { paths: string[] }) => {
    const paths = (Array.isArray(d.paths) ? d.paths : []).map(String).filter((p) => /^saver-[0-9a-f-]{36}\.(jpg|png|webp)$/.test(p)).slice(0, 100);
    return { paths };
  })
  .handler(async ({ data }) => {
    if (!data.paths.length) return [] as { path: string; url: string }[];
    const m = await sign(data.paths);
    return data.paths.map((p) => ({ path: p, url: m[p] ?? "" })).filter((x) => x.url);
  });

// Copia nell'archivio i prezzi degli extra già usati nei piatti, solo per gli ingredienti ancora a 0 €.
export const fillIngredientPrices = createServerFn({ method: "POST" }).handler(async () => {
  await staffOnly();
  const db = await admin();
  const [{ data: prods, error: e1 }, { data: ings, error: e2 }] = await Promise.all([
    db.from("menu_products").select("extras, combo_extras"),
    db.from("menu_ingredients").select("id, name, price"),
  ]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  const best = new Map<string, number>();
  for (const p of prods ?? []) for (const e of [...cleanExtras(p.extras), ...cleanExtras(p.combo_extras)]) {
    const k = e.name.trim().toLowerCase();
    if (e.price > (best.get(k) ?? 0)) best.set(k, e.price);
  }
  let done = 0;
  for (const g of ings ?? []) {
    const p = best.get(g.name.trim().toLowerCase());
    if (!p || Number(g.price) > 0) continue;
    const { error } = await db.from("menu_ingredients").update({ price: p }).eq("id", g.id);
    if (!error) done++;
  }
  return { done };
});
