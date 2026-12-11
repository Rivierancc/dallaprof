import { describe, expect, it } from 'vitest';
import { cashAdditionDineOption, cashHasPending, cashKitchenAddition, cashKitchenButtonLabel, cashLineGroups, cashMainLines, cashMarkMainSent, cashTotal, kitchenDineLabel, priceCashLines, splitCashLine, type CashLine } from './cash-bank';

const line = (id: string, name: string, qty: number, extra: Partial<CashLine> = {}): CashLine => ({ id, productId: 'p', name, price: 2, qty, note: '', ...extra });
const ids = () => { let n = 0; return () => `new-${++n}`; };

describe('Mini-comande agganciate al conto', () => {
  it('un caffè aggiunto dopo la comanda evasa parte da solo, senza rimandare i piatti già serviti', () => {
    const tab = [line('a', 'Panino', 1, { sent: 1, kb: 1 }), line('b', 'Patatine', 1, { sent: 1, kb: 1 }), line('c', 'Caffè', 1)];
    const plan = cashKitchenAddition(tab, ids());
    expect(plan.added.map(l => l.name)).toEqual(['Caffè']);
    expect(plan.batch).toBe(2);
    expect(cashHasPending(plan.lines)).toBe(false);
  });
  it('il conto resta uno solo: dopo l’aggiunta il totale è la somma di tutto', () => {
    const tab = [line('a', 'Panino', 1, { sent: 1, kb: 1 }), line('c', 'Caffè', 2)];
    const plan = cashKitchenAddition(tab, ids());
    expect(cashTotal(plan.lines)).toBe(cashTotal(tab));
    expect(plan.lines).toHaveLength(2);
  });
  it('se aumento la quantità di una voce già partita, in cucina va solo la differenza', () => {
    const plan = cashKitchenAddition([line('a', 'Caffè', 3, { sent: 1, kb: 1 })], ids());
    expect(plan.added).toEqual([expect.objectContaining({ id: 'new-1', qty: 2, sent: 2, kb: 2 })]);
    expect(plan.lines.map(l => [l.qty, l.sent, l.kb])).toEqual([[1, 1, 1], [2, 2, 2]]);
  });
  it('senza voci nuove non parte nessuna mini-comanda', () => {
    expect(cashKitchenAddition([line('a', 'Panino', 1, { sent: 1, kb: 1 })], ids()).added).toEqual([]);
  });
  it('la seconda aggiunta diventa una nuova appendice', () => {
    const plan = cashKitchenAddition([line('a', 'Panino', 1, { sent: 1, kb: 1 }), line('b', 'Caffè', 1, { sent: 1, kb: 2 }), line('c', 'Amaro', 1)], ids());
    expect(plan.batch).toBe(3);
  });
  it('la prima comanda contiene solo le voci non agganciate ad altre comande', () => {
    const tab = [line('a', 'Panino', 1), line('b', 'Caffè', 1, { sent: 1, kb: 2, from: 'Cliente 3' })];
    expect(cashMainLines(tab).map(l => l.id)).toEqual(['a']);
    expect(cashMarkMainSent(tab).map(l => [l.sent, l.kb])).toEqual([[1, 1], [1, 2]]);
  });
  it('mostra il conto a gruppi: comanda, aggiunta in cucina, voci da un altro conto e aggiunta da inviare', () => {
    const groups = cashLineGroups([
      line('a', 'Panino', 1, { sent: 1, kb: 1 }),
      line('n', 'Amaro', 1),
      line('b', 'Caffè', 1, { sent: 1, kb: 2 }),
      line('m', 'Birra', 1, { sent: 1, kb: 3, from: 'Cliente 3' }),
    ], true);
    expect(groups.map(g => [g.kind, g.title])).toEqual([
      ['main', 'Comanda · in cucina'],
      ['addition', 'Aggiunta 1 · in cucina'],
      ['merged', 'Da Cliente 3 · già in cucina'],
      ['pending', 'Aggiunta da inviare in cucina'],
    ]);
  });
  it('un conto semplice non mostra intestazioni', () => {
    expect(cashLineGroups([line('a', 'Panino', 1)], false)).toEqual([expect.objectContaining({ kind: 'main', title: '' })]);
  });
  it('il pulsante della cucina propone l’aggiunta quando ci sono voci nuove', () => {
    expect(cashKitchenButtonLabel({ kitchenSentAt: '2026-12-11T13:00:00Z', dirty: true, pending: true })).toBe('Invia aggiunta in cucina');
  });
  it('dissociare una voce partita in parte lascia da inviare solo i pezzi nuovi', () => {
    const rows = splitCashLine([line('a', 'Caffè', 3, { sent: 2, kb: 1 })], 'a', ids());
    expect(rows.map(r => r.sent ?? 0)).toEqual([1, 1, 0]);
  });
  it('il ricalcolo dei prezzi conserva i segni di cucina e la provenienza', () => {
    const rows = priceCashLines([line('a', 'Panino', 1, { sent: 1, kb: 2, from: 'Cliente 3', price: 0.01 })], [{ id: 'p', name: 'Panino', price: 7, sold_out: false }]);
    expect(rows[0]).toMatchObject({ price: 7, sent: 1, kb: 2, from: 'Cliente 3' });
  });
  it('la comanda stampata dice a quale ordine si aggancia l’aggiunta', () => {
    expect(cashAdditionDineOption(12, 'Mario', 'qui')).toBe('Aggiunta #012 · qui');
    expect(kitchenDineLabel('Aggiunta #012 · qui')).toBe('AGGIUNTA #012 - MANGIA QUI');
    expect(kitchenDineLabel('Aggiunta Mario · asporto')).toBe('AGGIUNTA MARIO - ASPORTO');
    expect(kitchenDineLabel('qui')).toBe('MANGIA QUI');
    expect(kitchenDineLabel('asporto')).toBe('ASPORTO');
  });
});
