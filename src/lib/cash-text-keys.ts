/** Tastiera di testo a schermo della Cassa: logica pura dei tasti. */
export const TEXT_KEY_ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', "àèéìòù'.-"] as const;

/** Applica un tasto: 'back', 'clear', 'space' o un carattere. Maiuscola automatica a inizio parola, mai due spazi, mai oltre maxLength. */
export function textKeyPress(current: string, key: string, maxLength: number, upper = false): string {
  if (key === 'clear') return '';
  if (key === 'back') return current.slice(0, -1);
  const ch = key === 'space' ? ' ' : key;
  if ([...ch].length !== 1) return current;
  const wordStart = !current || current.endsWith(' ');
  if (ch === ' ' && wordStart) return current;
  if (current.length >= maxLength) return current;
  return current + (upper || wordStart ? ch.toLocaleUpperCase('it') : ch);
}

/** Una scorciatoia che finisce con uno spazio (es. «Tavolo ») aspetta il resto; le altre confermano subito. */
export const shortcutCompletes = (shortcut: string) => !shortcut.endsWith(' ');
