/** Livello mostrato = valore salvato + 1: il livello più piccolo è salvato come -1, così le scelte già fatte non cambiano. */
/** Aspetto delle categorie sul totem, salvato insieme alle impostazioni condivise del chiosco. */
export type CategoryLayout = { strips: boolean; sidebar: boolean; sidebarSize: -1 | 0 | 1; size: number; fingerSpeed: number; fingerSize: number }
export const CATEGORY_SIZES = ["Molto piccole", "Piccole", "Medie", "Normali", "Grandi", "Molto grandi"] as const
export const SIDEBAR_SIZES = [
  { step: -1 as const, label: "▫️ Più piccoli" },
  { step: 0 as const, label: "◽ Normali" },
  { step: 1 as const, label: "◻️ Più grandi" },
] as const
/** Classi della colonna laterale per i 3 livelli (-1, 0, +1). */
export const SIDEBAR_STYLE = [
  { aside: "w-24 sm:w-32 md:w-36", btn: "gap-1 p-1.5", img: "h-10 sm:h-14", icon: "h-10 text-2xl sm:h-14 sm:text-3xl", label: "text-sm sm:text-base" },
  { aside: "w-28 sm:w-40 md:w-48", btn: "gap-1.5 p-2", img: "h-14 sm:h-20", icon: "h-14 text-3xl sm:h-20 sm:text-4xl", label: "text-base sm:text-xl" },
  { aside: "w-36 sm:w-48 md:w-56", btn: "gap-2 p-2.5", img: "h-20 sm:h-24", icon: "h-20 text-4xl sm:h-24 sm:text-5xl", label: "text-lg sm:text-2xl" },
] as const
export const FINGER_SPEEDS = [
  { sec: 4, label: "⚡ Veloce (4s)" },
  { sec: 6, label: "🚶 Media (6s)" },
  { sec: 9, label: "🐢 Lenta (9s)" },
  { sec: 12, label: "⏱️ Molto lenta (12s)" },
  { sec: 0, label: "⛔ Spento" },
] as const
/** Misura del dito animato: 1 = come adesso. */
export const FINGER_SIZES = [
  { scale: 1, label: "👈 Normale" },
  { scale: 1.35, label: "👈 Più grande" },
  { scale: 1.75, label: "👈 Grande" },
  { scale: 2.2, label: "👈 Molto grande" },
] as const
export function cleanCategoryLayout(s: Record<string, unknown> | undefined | null): CategoryLayout {
  const size = Number(s?.["catSize"])
  const rawSpeed = s?.["fingerSpeed"]
  const speed = typeof rawSpeed === "number" && Number.isFinite(rawSpeed) && (rawSpeed === 0 || (rawSpeed >= 2 && rawSpeed <= 20)) ? rawSpeed : 6
  const rawSize = s?.["fingerSize"]
  const fsize = typeof rawSize === "number" && Number.isFinite(rawSize) && rawSize >= 0.8 && rawSize <= 3 ? rawSize : 1
  const rawSb = s?.["sidebarSize"]
  const sidebarSize: -1 | 0 | 1 = rawSb === -1 || rawSb === 0 || rawSb === 1 ? rawSb : 0
  return { strips: s?.["catStrips"] !== false, sidebar: s?.["catSidebar"] === true, sidebarSize, size: Number.isInteger(size) && size >= -1 && size <= 4 ? size + 1 : 3, fingerSpeed: speed, fingerSize: fsize }
}

/** Icona automatica quando una categoria non ha ancora una foto (usata nella colonna a sinistra). */
export function categoryIcon(name: string): string {
  const n = name.toLowerCase()
  if (/menu|offerta|combo/.test(n)) return "🍱"
  if (/burger|panin|hamburger|sandwich|toast|hot\s*dog/.test(n)) return "🍔"
  if (/pizz|schiacciat|focacc|pinsa|piadin/.test(n)) return "🍕"
  if (/caff|bar|colazion|cappuccin|tè|caffetter/.test(n)) return "☕"
  if (/bibit|bevand|drink|birr|vin|acqua|aperitiv/.test(n)) return "🥤"
  if (/dolc|dessert|torta|gelat|crepe|waffle|pasticc/.test(n)) return "🍰"
  if (/fritt|patatin|stuzzic|antipast|sfizi/.test(n)) return "🍟"
  if (/insalat|contorn|verdur|poke|bowl/.test(n)) return "🥗"
  if (/past|prim|lasagn|gnocch|risott/.test(n)) return "🍝"
  if (/carn|second|grigl|pollo|bistecc/.test(n)) return "🥩"
  if (/pesc|mare|frutti/.test(n)) return "🐟"
  return "🍽️"
}
/** Altezza riquadro (rem) e grandezza scritta (rem) per ogni livello. */
export const TILE = [
  { h: 7, text: 1.75, cols: 4 },
  { h: 9, text: 2.25, cols: 3 },
  { h: 11, text: 3, cols: 3 },
  { h: 14, text: 3.75, cols: 3 },
  { h: 17, text: 4.5, cols: 2 },
  { h: 21, text: 5.5, cols: 1 },
] as const

/** Aspetto dei piatti dentro ogni categoria: scorrevoli o griglia, e grandezza (0-3). Chiave = id categoria o "__offers". */
export type DishLayout = { scroll: boolean; size: number }
export const DISH_SIZES = ["Mini", "Compatte", "Normali", "Grandi", "Giganti"] as const
export function dishLayoutFor(s: Record<string, unknown> | undefined | null, catId: string): DishLayout {
  const all = s?.["dishLayout"]
  const v = all && typeof all === "object" ? (all as Record<string, unknown>)[catId] : null
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {}
  const size = Number(o["size"])
  return { scroll: o["scroll"] === true, size: Number.isInteger(size) && size >= -1 && size <= 3 ? size + 1 : 2 }
}
/** Larghezza scheda (rem, per lo scorrevole), colonne griglia, altezza foto e testo (rem). */
export const DISH_TILE = [
  { w: 12, cols: 5, img: 6, title: 1.4, price: 1.4, desc: 0.95, lines: 4 },
  { w: 16, cols: 4, img: 8, title: 1.75, price: 1.75, desc: 1.05, lines: 4 },
  { w: 22, cols: 3, img: 11, title: 2.25, price: 2.25, desc: 1.25, lines: 4 },
  { w: 28, cols: 2, img: 16, title: 2.75, price: 2.5, desc: 1.25, lines: 4 },
  { w: 40, cols: 1, img: 24, title: 3.5, price: 3, desc: 1.5, lines: 4 },
] as const

/**
 * Pulsanti unici sul totem: le categorie restano separate in banca dati, ma sul
 * totem più categorie possono aprirsi da un solo pulsante, in sezioni separate
 * e mai mescolate. Salvati nelle impostazioni del locale come elenco di
 * { label, categoryIds } (una categoria in un solo gruppo).
 */
export type TotemCategoryGroup = { label: string; categoryIds: string[] }
export const TOTEM_GROUP_PREFIX = "__totem_group:"
/** Id finto del pulsante di un gruppo: non è una categoria vera e non va mai salvato. */
export const totemGroupId = (index: number) => TOTEM_GROUP_PREFIX + index
function cleanTotemCategoryGroup(raw: unknown): TotemCategoryGroup | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const rawLabel = o["label"]
  const label = typeof rawLabel === "string" ? rawLabel.trim().slice(0, 80) : ""
  const ids = Array.isArray(o["categoryIds"])
    ? [...new Set(o["categoryIds"].filter((id): id is string => typeof id === "string").map((id) => id.trim()).filter(Boolean))].slice(0, 50)
    : []
  return label && ids.length >= 2 ? { label, categoryIds: ids } : null
}
/**
 * Tutti i gruppi salvati, ripuliti: senza etichetta o con meno di 2 categorie
 * spariscono; una categoria può stare in un solo gruppo (vince il primo).
 */
export function cleanTotemCategoryGroups(
  s: Record<string, unknown> | undefined | null,
): TotemCategoryGroup[] {
  const raw = s?.["totemCategoryGroups"]
  if (!Array.isArray(raw)) return []
  const used = new Set<string>()
  const groups: TotemCategoryGroup[] = []
  for (const item of raw.slice(0, 20)) {
    const group = cleanTotemCategoryGroup(item)
    if (!group) continue
    const categoryIds = group.categoryIds.filter((id) => !used.has(id))
    if (categoryIds.length < 2) continue
    categoryIds.forEach((id) => used.add(id))
    groups.push({ label: group.label, categoryIds })
  }
  return groups
}
/** Categorie del gruppo nell'ordine delle categorie (non in quello salvato). */
export function totemGroupCategories<T extends { id: string }>(
  categories: T[],
  group: TotemCategoryGroup | null,
): T[] {
  if (!group) return []
  const wanted = new Set(group.categoryIds)
  return categories.filter((c) => wanted.has(c.id))
}
/**
 * Categorie da mostrare come pulsanti sul totem: quelle raggruppate spariscono e
 * al posto della prima di ciascun gruppo compare un pulsante unico (foto/icona e
 * striscia della prima, etichetta impostata). Gruppi con meno di 2 categorie
 * presenti nel menu non compaiono; gli id inesistenti sono ignorati.
 */
export function totemDisplayCategories<T extends { id: string; name: string }>(
  categories: T[],
  groups: TotemCategoryGroup[],
): T[] {
  const buttons = new Map<string, T>()
  const hidden = new Set<string>()
  const used = new Set<string>()
  groups.forEach((group, index) => {
    const grouped = totemGroupCategories(categories, group).filter((c) => !used.has(c.id))
    if (grouped.length < 2) return
    grouped.forEach((c) => {
      used.add(c.id)
      hidden.add(c.id)
    })
    const first = grouped[0]!
    buttons.set(first.id, { ...first, id: totemGroupId(index), name: group.label, name_tr: null } as T)
  })
  if (!buttons.size) return categories
  return categories.flatMap((c) => (buttons.has(c.id) ? [buttons.get(c.id)!] : hidden.has(c.id) ? [] : [c]))
}
