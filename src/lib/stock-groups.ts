// Ordine delle categorie nella pagina Scorte: prima la cucina in ordine alfabetico,
// in fondo tutto ciò che si beve (bevande, birre e vini, caffetteria, bubble tea).
const DRINKS = /bevand|bibit|birr|vin[io]|aperitiv|bubble|caff|drink/i;

export const isDrinkGroup = (name: string) => DRINKS.test(name);

export function sortStockGroups(names: string[]): string[] {
  const byName = (a: string, b: string) => a.localeCompare(b, "it", { sensitivity: "base" });
  const unique = [...new Set(names)];
  return [...unique.filter((n) => !isDrinkGroup(n)).sort(byName), ...unique.filter(isDrinkGroup).sort(byName)];
}

/** Categorie lasciate chiuse su questo dispositivo: solo nomi validi, mai dati rotti dalla memoria del browser. */
export function closedStockGroups(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 40).slice(0, 100) : [];
  } catch { return []; }
}
