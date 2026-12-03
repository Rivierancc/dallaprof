// Funzioni cucina attivabili una per una da Admin: avvisi parziali, storico,
// spunta piatti preparati, spunta consegne parziali e suonerie di «pronto»
// e «parzialmente pronto», scelte una per una.
export const READY_SOUNDS = ["campanello", "dingdong", "trillo", "fanfara", "sirena", "fischio", "nessuno"] as const;
export type ReadySound = (typeof READY_SOUNDS)[number];

export type KitchenFeatures = {
  partial: boolean;
  history: boolean;
  checklist: boolean;
  delivery: boolean;
  displayTill: boolean;
  displayKitchen: boolean;
  readySound: ReadySound;
  partialSound: ReadySound;
};

const sound = (v: unknown, fallback: ReadySound): ReadySound =>
  (READY_SOUNDS as readonly string[]).includes(v as string) ? (v as ReadySound) : fallback;

// Le righe già salvate possono non avere le chiavi nuove: le funzioni cucina
// restano accese di default, mentre le miniature Display (Cassa e Cucina) partono spente.
export const cleanKitchenFeatures = (k: Partial<KitchenFeatures> | null | undefined): KitchenFeatures => ({
  partial: k?.partial !== false,
  history: k?.history !== false,
  checklist: k?.checklist !== false,
  delivery: k?.delivery !== false,
  displayTill: k?.displayTill === true,
  displayKitchen: k?.displayKitchen === true,
  readySound: sound(k?.readySound, "campanello"),
  partialSound: sound(k?.partialSound, "fischio"),
});
