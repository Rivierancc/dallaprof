/** Campanello nuove comande in Cucina: attivo di default su ogni dispositivo. */
export const KITCHEN_SOUND_KEY = "kitchen-sound";

/**
 * Solo uno spegnimento esplicito salvato sul dispositivo ("off") tiene il
 * campanello spento: nessuna scelta, o una scelta di accensione, lo lascia attivo.
 */
export function kitchenSoundEnabled(stored: string | null | undefined): boolean {
  return stored !== "off";
}

/**
 * Campanello metallico squillante per un fast food rumoroso: tre raffiche da
 * tre colpi acuti alternati (La6/Re7 circa), con code che si sovrappongono.
 * Le frequenze fondamentali stanno nella zona in cui l'orecchio e i piccoli
 * altoparlanti dei tablet sono più sensibili, così si distingue nettamente
 * dal ding-dong grave della Cassa senza diventare un allarme continuo.
 * Ogni colpo: [frequenza fondamentale, inizio in secondi, durata in secondi].
 */
export const KITCHEN_BELL_STRIKES: ReadonlyArray<readonly [number, number, number]> = [
  [1760, 0, 0.34], [2349, 0.17, 0.34], [1760, 0.34, 0.42],
  [2349, 0.82, 0.34], [1760, 0.99, 0.34], [2349, 1.16, 0.42],
  [1760, 1.64, 0.34], [2349, 1.81, 0.34], [2093, 1.98, 0.58],
];

/**
 * Parziali inarmoniche di un campanello metallico: [rapporto, livello].
 * La somma dei livelli resta sotto 1; il guadagno principale e il compressore
 * in Cucina portano poi il segnale vicino al massimo senza clipping.
 */
export const KITCHEN_BELL_PARTIALS: ReadonlyArray<readonly [number, number]> = [
  [1, 0.52], [2.02, 0.24], [2.94, 0.14], [4.2, 0.07],
];

/** Piccola stonatura della fondamentale: crea battimenti e rende il timbro più vivo. */
export const KITCHEN_BELL_DETUNE_RATIO = 1.004;
export const KITCHEN_BELL_DETUNE_LEVEL = 0.18;

/** Guadagno di ogni colpo prima del guadagno principale (prima: 0,9). */
export const KITCHEN_BELL_GAIN = 1;

/** Guadagno principale prima del compressore/limitatore (prima: assente). */
export const KITCHEN_BELL_MASTER_GAIN = 1.65;

/** Compressore usato come limitatore morbido: più volume medio, niente picchi distorti. */
export const KITCHEN_BELL_COMPRESSOR = {
  threshold: -12,
  knee: 6,
  ratio: 16,
  attack: 0.003,
  release: 0.18,
} as const;
