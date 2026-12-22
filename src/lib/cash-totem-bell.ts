/** Campanello Cassa per i nuovi ordini dal Totem in attesa di pagamento/conferma. */
export const CASH_TOTEM_BELL_KEY = "cash-totem-bell";

/** Attivo di default: solo lo spegnimento esplicito salvato sul dispositivo lo silenzia. */
export function cashTotemBellEnabled(stored: string | null | undefined): boolean {
  return stored !== "off";
}

export type TotemAwaitingTab = { id: string; source?: string; kitchen_sent_at?: string | null };

/** Ordine dal Totem comparso in Cassa e non ancora mandato in cucina né incassato. */
export const isTotemAwaitingTab = (tab: TotemAwaitingTab) =>
  tab.source === "totem" && !tab.kitchen_sent_at;

/**
 * Id degli ordini Totem in attesa mai visti prima in questa apertura della Cassa.
 * Alla prima lettura (initialized=false) non suona nulla: gli ordini già presenti
 * all'apertura vengono solo registrati come visti. L'insieme `seen` non si svuota
 * mai durante l'apertura, così ricaricamenti interni, riconnessioni o comparse
 * ripetute dello stesso ordine non fanno risuonare il campanello.
 */
export function freshTotemOrderIds(
  seen: ReadonlySet<string>,
  tabs: readonly TotemAwaitingTab[],
  initialized: boolean,
): string[] {
  if (!initialized) return [];
  return tabs.filter((t) => isTotemAwaitingTab(t) && !seen.has(t.id)).map((t) => t.id);
}

/**
 * Ding-dong discendente e più grave del campanello Cucina (che è acuto e doppio):
 * due note lunghe Sol5 → Re5, timbro morbido, ben udibile senza essere fastidioso.
 * Ogni nota: [frequenza, inizio in secondi, durata in secondi].
 */
export const CASH_TOTEM_BELL_NOTES: ReadonlyArray<readonly [number, number, number]> = [
  [784, 0, 0.45], [587, 0.42, 0.7],
];

export const CASH_TOTEM_BELL_GAIN = 0.8;
/** Pausa tra una suoneria e la successiva se arrivano più ordini insieme. */
export const CASH_TOTEM_BELL_REPEAT_SECONDS = 1.35;
