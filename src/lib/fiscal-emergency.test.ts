import { describe, expect, it } from 'vitest';
import { EMERGENCY_SECTIONS, emergencyParts } from './fiscal-emergency';

const keys = (id: string) => EMERGENCY_SECTIONS.find(s => s.id === id)!.steps.flatMap(s => emergencyParts(s).filter(p => p.key).map(p => p.text));

describe('scheda di emergenza del registratore', () => {
  it('separa i tasti dal testo', () => {
    expect(emergencyParts('Premi [REP.1] ora')).toEqual([
      { key: false, text: 'Premi ' }, { key: true, text: 'REP.1' }, { key: false, text: ' ora' },
    ]);
  });
  it('la chiusura fiscale usa 2222 CHIAVE 01 CONTANTE', () => {
    expect(keys('chiusura').slice(0, 8)).toEqual(['2', '2', '2', '2', 'CHIAVE', '0', '1', 'CONTANTE']);
  });
  it('la lettura senza azzeramento usa 1111 CHIAVE 01 CONTANTE', () => {
    expect(keys('lettura').slice(0, 8)).toEqual(['1', '1', '1', '1', 'CHIAVE', '0', '1', 'CONTANTE']);
  });
  it('usa solo tasti presenti sul tastierino del locale', () => {
    const present = new Set(['↑G', 'CHIAVE', 'STORNO', 'ALL VOID', 'CL CLEAR', 'X', 'SCONTO %', 'VOID', 'REP.1', 'SUB TOTALE', 'CONTANTE', '000', ',', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    const all = EMERGENCY_SECTIONS.flatMap(s => [...s.steps, ...(s.notes ?? []), s.intro ?? '']).flatMap(t => emergencyParts(t).filter(p => p.key).map(p => p.text));
    expect(all.filter(k => !present.has(k))).toEqual([]);
  });
});
