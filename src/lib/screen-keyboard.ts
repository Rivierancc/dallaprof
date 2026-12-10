/** Tastiera a schermo per i campi di testo delle pagine del personale: regole pure, senza DOM. */
export type ScreenKeyKind = 'text' | 'plain' | 'number' | 'multiline';
export type ScreenKeyField = { tagName: string; type?: string; readOnly?: boolean; disabled?: boolean; nativeKeyboard?: boolean };

/** Pagine dei clienti e di presentazione: lì la tastiera resta quella del dispositivo. */
const CUSTOMER_PATHS = ['/', '/display', '/vetrina', '/cerca-piatti', '/menu-digitale', '/presentazione'];
export const screenKeyboardPath = (path: string) =>
  !CUSTOMER_PATHS.includes(path) && !path.startsWith('/ordine-confermato') && !path.startsWith('/installa/') && !path.startsWith('/api/');

/** Che tastiera serve a un campo, o null se va lasciato stare (password, date, colori, file, caselle, campi bloccati). */
export function screenKeyKind(field: ScreenKeyField): ScreenKeyKind | null {
  if (field.disabled || field.readOnly || field.nativeKeyboard) return null;
  const tag = field.tagName.toLowerCase();
  if (tag === 'textarea') return 'multiline';
  if (tag !== 'input') return null;
  const type = (field.type || 'text').toLowerCase();
  if (type === 'text' || type === 'search') return 'text';
  if (type === 'email' || type === 'url' || type === 'tel') return 'plain';
  if (type === 'number') return 'number';
  return null;
}

/** Il testo da scrivere nel campo alla conferma. I numeri usano il punto, come vuole il campo numerico. */
export function screenKeyValue(kind: ScreenKeyKind, text: string): string {
  if (kind === 'multiline') return text.replace(/[ \t]+\n/g, '\n').trimEnd();
  if (kind === 'number') {
    const n = text.replace(/,/g, '.').replace(/[^0-9.-]/g, '');
    return Number.isFinite(Number(n)) && n !== '' && n !== '-' && n !== '.' ? n : '';
  }
  if (kind === 'plain') return text.replace(/\s+/g, '');
  return text.replace(/\s+/g, ' ').trim();
}

export const screenKeyMax = (kind: ScreenKeyKind, maxLength: number) =>
  maxLength > 0 ? maxLength : kind === 'multiline' ? 2000 : kind === 'number' ? 12 : 200;
