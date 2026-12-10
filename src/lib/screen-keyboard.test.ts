import { describe, expect, it } from 'vitest';
import { screenKeyboardPath, screenKeyKind, screenKeyMax, screenKeyValue } from './screen-keyboard';
import { textKeyPress } from './cash-text-keys';

describe('Tastiera a schermo sui campi di testo', () => {
  it('copre testo, ricerca, email, numeri e testi lunghi', () => {
    expect(screenKeyKind({ tagName: 'INPUT' })).toBe('text');
    expect(screenKeyKind({ tagName: 'INPUT', type: 'search' })).toBe('text');
    expect(screenKeyKind({ tagName: 'INPUT', type: 'email' })).toBe('plain');
    expect(screenKeyKind({ tagName: 'INPUT', type: 'number' })).toBe('number');
    expect(screenKeyKind({ tagName: 'TEXTAREA' })).toBe('multiline');
  });
  it('lascia stare password, date, colori, file, caselle e campi bloccati', () => {
    for (const type of ['password', 'date', 'color', 'file', 'checkbox', 'range']) expect(screenKeyKind({ tagName: 'INPUT', type })).toBeNull();
    expect(screenKeyKind({ tagName: 'INPUT', readOnly: true })).toBeNull();
    expect(screenKeyKind({ tagName: 'INPUT', disabled: true })).toBeNull();
    expect(screenKeyKind({ tagName: 'INPUT', nativeKeyboard: true })).toBeNull();
    expect(screenKeyKind({ tagName: 'SELECT' })).toBeNull();
  });
  it('non si attiva sulle pagine dei clienti', () => {
    for (const path of ['/', '/display', '/vetrina', '/cerca-piatti', '/menu-digitale', '/ordine-confermato/abc']) expect(screenKeyboardPath(path)).toBe(false);
    for (const path of ['/cassa', '/back-office', '/menu', '/admin', '/sala', '/cucina', '/scorte', '/fatture']) expect(screenKeyboardPath(path)).toBe(true);
  });
  it('scrive nel campo un valore pulito', () => {
    expect(screenKeyValue('text', '  Senza   cipolla ')).toBe('Senza cipolla');
    expect(screenKeyValue('plain', 'info@ dallaprof.food')).toBe('info@dallaprof.food');
    expect(screenKeyValue('number', '12,5')).toBe('12.5');
    expect(screenKeyValue('number', 'abc')).toBe('');
    expect(screenKeyValue('multiline', 'Riga uno \nRiga due\n')).toBe('Riga uno\nRiga due');
  });
  it('rispetta la lunghezza del campo o un tetto ragionevole', () => {
    expect(screenKeyMax('text', 300)).toBe(300);
    expect(screenKeyMax('text', -1)).toBe(200);
    expect(screenKeyMax('multiline', -1)).toBe(2000);
  });
  it('senza maiuscola automatica non altera email e indirizzi, e va a capo', () => {
    expect(textKeyPress('', 'i', 60, false, false)).toBe('i');
    expect(textKeyPress('Riga', 'enter', 60)).toBe('Riga\n');
    expect(textKeyPress('Riga\n', 'd', 60)).toBe('Riga\nD');
  });
});
