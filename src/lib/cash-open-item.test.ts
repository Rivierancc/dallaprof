import { describe, expect, it } from 'vitest';
import { amountToKeypad, openArticleCategory, CASH_VAT_RATES, cleanCashVat, DEFAULT_CASH_VAT, fiscalLineItems, keypadAmount, keypadPress, openCashLine, OPEN_ITEM_NAME, weightLineDesc, weightSale, readLastCashVat, vatDepartment, type KeypadKey } from './cash-open-item';
import { cashTotal, priceCashLines, type CashLine } from './cash-bank';
import { fiscalReceiptXml } from './epson-fiscal';

const type = (keys: KeypadKey[]) => keys.reduce((text, key) => keypadPress(text, key), '');
const open: CashLine = { id: 'a', productId: '', open: true, vat: 22, name: 'Bottiglia vino', price: 12.5, qty: 2, note: '' };

describe('importo libero della Cassa', () => {
  it('la tastiera compone la cifra con virgola e due decimali al massimo', () => {
    expect(keypadAmount(type(['1', '2', ',', '5']))).toBe(12.5);
    expect(type(['1', '2', ',', '5', '0', '9'])).toBe('12,50');
    expect(type([','])).toBe('0,');
    expect(type(['0', '0', '5'])).toBe('5');
    expect(type(['1', '00'])).toBe('100');
    expect(type(['9', '9', '9', '9', '9'])).toBe('9999');
    expect(type(['1', '2', 'back'])).toBe('1');
    expect(type(['1', '2', 'clear'])).toBe('');
    expect(amountToKeypad(12.5)).toBe('12,50');
    expect(amountToKeypad(8)).toBe('8');
  });
  it('alla prima apertura propone il 10% e poi ricorda l’ultima aliquota usata', () => {
    expect(DEFAULT_CASH_VAT).toBe(10);
    expect(readLastCashVat(null)).toBe(10);
    expect(readLastCashVat('22')).toBe(22);
    expect(readLastCashVat('17')).toBe(10);
  });
  it('accetta solo le aliquote previste', () => {
    expect(cleanCashVat(4)).toBe(4);
    expect(cleanCashVat(0)).toBe(0);
    expect(cleanCashVat(21)).toBeNull();
    expect(cleanCashVat(undefined)).toBeNull();
  });
  it('il conto tiene il prezzo battuto e la descrizione, senza cercare un articolo del menu', () => {
    const rows = priceCashLines([open], []);
    expect(rows[0]).toMatchObject({ open: true, productId: '', name: 'Bottiglia vino', price: 12.5, qty: 2, vat: 22 });
    expect(cashTotal(rows)).toBe(25);
  });
  it('senza descrizione la riga si chiama «Importo libero»', () => {
    expect(openCashLine({ ...open, name: '  ' }).name).toBe(OPEN_ITEM_NAME);
  });
  it('rifiuta importi nulli, troppo alti o con aliquota sconosciuta', () => {
    expect(() => priceCashLines([{ ...open, price: 0 }], [])).toThrow('Importo libero');
    expect(() => priceCashLines([{ ...open, price: 10000 }], [])).toThrow('Importo libero');
    expect(() => priceCashLines([{ ...open, vat: 21 }], [])).toThrow('Aliquota');
  });
  it('un articolo salvato porta la sua aliquota sulla riga, uno senza aliquota no', () => {
    const line: CashLine = { id: 'b', productId: 'p', name: 'x', price: 0, qty: 1, note: '', vat: 4 };
    expect(priceCashLines([line], [{ id: 'p', name: 'Vino', price: 15, sold_out: false, vat_rate: 22 }])[0]?.vat).toBe(22);
    expect(priceCashLines([line], [{ id: 'p', name: 'Panino', price: 7, sold_out: false }])[0]?.vat).toBeUndefined();
  });
  it('sullo scontrino fiscale ogni aliquota va al suo reparto e il resto al reparto predefinito', () => {
    expect(vatDepartment(10)).toBe(1);
    expect(vatDepartment(4)).toBe(2);
    expect(vatDepartment(22)).toBe(3);
    expect(vatDepartment(5)).toBeNull();
    expect(CASH_VAT_RATES).toEqual([10, 22, 4, 0]);
    expect(vatDepartment(0)).toBe(5);
    const items = fiscalLineItems([{ name: 'Vino', price: 15, qty: 1, vat: 22 }, { name: 'Panino', price: 7, qty: 1 }]);
    const xml = fiscalReceiptXml({ items, total: 22 }, 'cash', 1, 1);
    expect(xml).toContain('description="Vino" quantity="1" unitPrice="15.00" department="3"');
    expect(xml).toContain('description="Panino" quantity="1" unitPrice="7.00" department="1"');
  });
});

import { customerMenu } from './menu-visibility';
describe('articoli riservati alla Cassa', () => {
  const menu = {
    categories: [{ id: 'a', custom_kind: 'none' }, { id: 'b', custom_kind: 'none' }, { id: 'c', custom_kind: 'none' }],
    products: [{ id: '1', category_id: 'a' }, { id: '2', category_id: 'a', cash_only: true }, { id: '3', category_id: 'b', cash_only: true }],
  };
  it('i clienti non vedono gli articoli solo Cassa né le categorie che contengono solo quelli', () => {
    const seen = customerMenu(menu);
    expect(seen.products.map(p => p.id)).toEqual(['1']);
    expect(seen.categories.map(c => c.id)).toEqual(['a', 'c']);
  });
});

describe('vendita a peso', () => {
  const line = { id: 'w', productId: '', open: true, vat: 10, name: 'Formaggio', price: 1, qty: 1, note: '', grams: 350, perKg: 24 };
  it('350 g a 24,00 €/kg fanno 8,40 €', () => {
    expect(weightSale(350, 24).price).toBe(8.4);
    expect(weightSale(1250, 18.9).price).toBe(23.63);
  });
  it('la riga ricalcola il prezzo dal peso e scrive il dettaglio nel nome', () => {
    const clean = openCashLine(line);
    expect(clean.price).toBe(8.4);
    expect(clean.name).toBe('Formaggio · 0,350 kg × 24,00 €/kg');
    expect(openCashLine(clean).name).toBe(clean.name);
    expect(weightLineDesc(clean.name)).toBe('Formaggio');
    expect(openCashLine({ ...line, name: '' }).name).toBe('A peso · 0,350 kg × 24,00 €/kg');
  });
  it('rifiuta pesi o prezzi al kg non validi', () => {
    expect(() => weightSale(0, 24)).toThrow();
    expect(() => weightSale(350.5, 24)).toThrow();
    expect(() => weightSale(350, 0)).toThrow();
    expect(() => openCashLine({ ...line, perKg: undefined as unknown as number })).toThrow();
  });
  it('il peso in kg accetta tre decimali sul tastierino', () => {
    const kg = (['0', ',', '3', '5', '0', '9'] as KeypadKey[]).reduce((t, k) => keypadPress(t, k, { whole: 2, decimals: 3 }), '');
    expect(kg).toBe('0,350');
    expect(keypadPress('350', ',', { whole: 5, decimals: 0 })).toBe('350');
  });
});


describe('categoria degli articoli creati dalla Cassa', () => {
  it('senza scelta usa la categoria dedicata e non la prima del menu', () => {
    expect(openArticleCategory()).toEqual({ categoryId: '', newCategory: 'Articoli da Cassa' });
  });
  it('rispetta la categoria scelta', () => {
    const id = 'e571b367-1807-41db-98e2-a11236de68c4';
    expect(openArticleCategory(id)).toEqual({ categoryId: id, newCategory: '' });
  });
  it('rispetta una nuova categoria digitata', () => {
    expect(openArticleCategory('', '  Dolci   freddi ')).toEqual({ categoryId: '', newCategory: 'Dolci freddi' });
  });
  it('non sostituisce una categoria invalida con quella di ripiego', () => {
    expect(() => openArticleCategory('non-valida')).toThrow('Categoria non valida');
  });
});
