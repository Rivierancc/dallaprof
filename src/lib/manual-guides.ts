import type { VenueMode } from "@/lib/license";

export type ManualGuide = "fast_food" | "restaurant";

export function availableGuides(mode: VenueMode): ManualGuide[] {
  return mode === "both" ? ["fast_food", "restaurant"] : [mode];
}

export function selectedGuide(mode: VenueMode, requested?: ManualGuide): ManualGuide {
  return requested && availableGuides(mode).includes(requested)
    ? requested
    : mode === "restaurant" ? "restaurant" : "fast_food";
}

export function manualTitle(guide: ManualGuide) {
  return guide === "restaurant" ? "Manuale Ristorante" : "Manuale Fast Food";
}