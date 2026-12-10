/** Tastiera di testo a schermo della Cassa: logica pura dei tasti. */
export const TEXT_KEY_ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', "àèéìòù'.-"] as const;
/** Secondo livello: simboli per indirizzi, email e punteggiatura. Stesso numero di righe delle lettere. */
export const SYMBOL_KEY_ROWS = ['1234567890', '@.,:;!?()/', '€%&+=*#_"', '<>[]\\|~', "àèéìòù'.-"] as const;

/** Applica un tasto: 'back', 'clear', 'space', 'enter' (a capo) o un carattere. Maiuscola automatica a inizio parola (solo con auto), mai due spazi, mai oltre maxLength. */
export function textKeyPress(current: string, key: string, maxLength: number, upper = false, auto = true): string {
  if (key === 'clear') return '';
  if (key === 'back') return current.slice(0, -1);
  const ch = key === 'space' ? ' ' : key === 'enter' ? '\n' : key;
  if ([...ch].length !== 1) return current;
  const wordStart = !current || /\s$/.test(current);
  if (ch === ' ' && wordStart) return current;
  if (current.length >= maxLength) return current;
  return current + (upper || (auto && wordStart) ? ch.toLocaleUpperCase('it') : ch);
}

/** Una scorciatoia che finisce con uno spazio (es. «Tavolo ») aspetta il resto; le altre confermano subito. */
export const shortcutCompletes = (shortcut: string) => !shortcut.endsWith(' ');
