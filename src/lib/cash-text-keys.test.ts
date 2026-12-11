import { describe, expect, it } from 'vitest';
import { shortcutCompletes, textKeyPress } from './cash-text-keys';

const type = (keys: string[], max = 60) => keys.reduce((text, key) => textKeyPress(text, key, max), '');

describe('Tastiera di testo a schermo della Cassa', () => {
  it('mette la maiuscola solo a inizio frase e non raddoppia gli spazi', () => {
    expect(type(['m', 'a', 'r', 'c', 'o', 'space', 'space', 'r', 'o', 's', 's', 'i'])).toBe('Marco rossi');
    expect(type(['space', 't', 'a', 'v', 'o', 'l', 'o', 'space', '4'])).toBe('Tavolo 4');
  });
  it('permette di disattivare la maiuscola iniziale e riparte dopo una frase', () => {
    expect(textKeyPress('', 's', 60, false, false)).toBe('s');
    expect(textKeyPress('Senza cipolla. ', 'g', 60)).toBe('Senza cipolla. G');
    expect(textKeyPress('Senza ', 'c', 60)).toBe('Senza c');
  });
  it('cancella l’ultimo carattere e azzera', () => {
    expect(textKeyPress('Bibita', 'back', 60)).toBe('Bibit');
    expect(textKeyPress('Bibita', 'clear', 60)).toBe('');
  });
  it('non supera la lunghezza massima e ignora tasti che non sono un carattere', () => {
    expect(type(['a', 'b', 'c', 'd'], 3)).toBe('Abc');
    expect(textKeyPress('Ab', 'Shift', 60)).toBe('Ab');
  });
  it('rispetta il maiuscolo scelto e le lettere di una tastiera fisica', () => {
    expect(textKeyPress('Ab', 'c', 60, true)).toBe('AbC');
    expect(textKeyPress('Ab', 'C', 60)).toBe('AbC');
  });
  it('«Tavolo » aspetta il numero, «Asporto» conferma subito', () => {
    expect(shortcutCompletes('Tavolo ')).toBe(false);
    expect(shortcutCompletes('Asporto')).toBe(true);
  });
});
