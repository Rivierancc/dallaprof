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
 * Ding-dong squillante ripetuto due volte: due coppie discendenti Sol6 → Re6
 * circa, con parziali metalliche inarmoniche e battimenti. Le fondamentali
 * restano sotto quelle del campanello Cucina (1760–2349 Hz, tre raffiche da
 * tre colpi), così i due suoni si distinguono subito anche nel rumore.
 * Ogni colpo: [frequenza fondamentale, inizio in secondi, durata in secondi].
 */
export const CASH_TOTEM_BELL_NOTES: ReadonlyArray<readonly [number, number, number]> = [
  [1568, 0, 0.38], [1175, 0.34, 0.5],
  [1568, 0.95, 0.38], [1175, 1.29, 0.62],
];

/**
 * Parziali inarmoniche di un campanello metallico: [rapporto, livello].
 * La somma dei livelli resta sotto 1; il guadagno principale e il compressore
 * in Cassa portano poi il segnale vicino al massimo senza clipping.
 */
export const CASH_TOTEM_BELL_PARTIALS: ReadonlyArray<readonly [number, number]> = [
  [1, 0.5], [2.01, 0.24], [2.96, 0.13], [4.16, 0.06],
];

/** Piccola stonatura della fondamentale: crea battimenti e rende il timbro più vivo. */
export const CASH_TOTEM_BELL_DETUNE_RATIO = 1.003;
export const CASH_TOTEM_BELL_DETUNE_LEVEL = 0.16;

/** Guadagno di ogni colpo prima del guadagno principale (prima: 0,8). */
export const CASH_TOTEM_BELL_GAIN = 1;

/** Guadagno principale prima del compressore/limitatore (prima: assente). */
export const CASH_TOTEM_BELL_MASTER_GAIN = 1.55;

/** Compressore usato come limitatore morbido: più volume medio, niente picchi distorti. */
export const CASH_TOTEM_BELL_COMPRESSOR = {
  threshold: -12,
  knee: 6,
  ratio: 16,
  attack: 0.003,
  release: 0.18,
} as const;

/** Pausa tra una suoneria e la successiva se arrivano più ordini insieme. */
export const CASH_TOTEM_BELL_REPEAT_SECONDS = 2.15;
