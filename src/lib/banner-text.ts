import { OPTIONAL_LANGUAGES, type Language } from "@/lib/customer";

/** Traduzioni della striscia in alto del Totem, salvate accanto al testo italiano. */
export const BANNER_TR_KEY = "text_tr";
/** Testo italiano da cui sono nate le traduzioni: se il testo cambia, non valgono più. */
export const BANNER_TR_SRC_KEY = "text_tr_src";
export type BannerTranslations = Partial<Record<Exclude<Language, "IT">, string>>;

export function cleanBannerTranslations(value: unknown): BannerTranslations {
  const out: BannerTranslations = {};
  if (!value || typeof value !== "object") return out;
  for (const code of OPTIONAL_LANGUAGES) {
    const text = (value as Record<string, unknown>)[code];
    if (typeof text === "string" && text.trim()) out[code as keyof BannerTranslations] = text.trim().slice(0, 300);
  }
  return out;
}

/** Striscia nella lingua del cliente; resta l'italiano se manca la traduzione o il testo è cambiato dopo. */
export function bannerTextFor(banner: { text: string; text_tr?: unknown; text_tr_src?: unknown }, language: Language): string {
  if (language === "IT") return banner.text;
  if (typeof banner.text_tr_src !== "string" || banner.text_tr_src.trim() !== banner.text.trim()) return banner.text;
  return cleanBannerTranslations(banner.text_tr)[language] || banner.text;
}
