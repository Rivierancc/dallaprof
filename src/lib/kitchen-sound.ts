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
 * Doppia suoneria breve e penetrante per un locale rumoroso: due gruppi da tre
 * note acute alternate (Do6/Sol6), timbro triangolare con armonica, gain alto
 * ma con attacco/decadimento morbidi per non risultare fastidiosa.
 * Ogni nota: [frequenza, inizio in secondi, durata in secondi].
 */
export const KITCHEN_BELL_NOTES: ReadonlyArray<readonly [number, number, number]> = [
  [1046, 0, 0.18], [1568, 0.2, 0.18], [1046, 0.4, 0.24],
  [1046, 0.85, 0.18], [1568, 1.05, 0.18], [1318, 1.25, 0.32],
];

/** Volume di picco del campanello (prima era 0.4 con tre note sinusoidali). */
export const KITCHEN_BELL_GAIN = 0.9;
