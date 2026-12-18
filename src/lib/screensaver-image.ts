export type SaverImageFit = "cover" | "contain";

/**
 * Sceglie come mostrare una foto nel salvaschermo/vetrina.
 * Cover (tutto schermo, con ritaglio) solo per foto orizzontali con
 * rapporto vicino a quello dello schermo e risoluzione sufficiente:
 * quadrate, verticali o piccole vengono mostrate intere (contain)
 * su sfondo sfocato, senza ingrandirle oltre la dimensione naturale.
 */
export function saverImageFit(
  naturalWidth: number,
  naturalHeight: number,
  viewportWidth = 1920,
  viewportHeight = 1080,
): SaverImageFit {
  if (!naturalWidth || !naturalHeight || naturalWidth < 0 || naturalHeight < 0) return "contain";
  const ratio = naturalWidth / naturalHeight;
  // Lontana da 16:9 (quadrata, verticale, 4:3, panoramica estrema): intera.
  if (ratio < 1.5 || ratio > 2.1) return "contain";
  // Cover la ingrandirebbe troppo oltre la risoluzione naturale: intera.
  const coverScale = Math.max(viewportWidth / naturalWidth, viewportHeight / naturalHeight);
  if (coverScale > 1.15) return "contain";
  return "cover";
}
