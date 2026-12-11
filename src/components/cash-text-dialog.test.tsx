import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CashTextDialog } from './cash-text-dialog';
afterEach(cleanup);
const key = (name: string) => fireEvent.click(screen.getByRole('button', {name}));
const setup = (auto = true) => render(<CashTextDialog title="Prova tastiera" initial="" maxLength={100} auto={auto} onClose={vi.fn()} onDone={vi.fn()}/>);
const output = () => screen.getByLabelText('Testo').textContent;
describe('Tastiera stile smartphone', () => {
  it('inizia maiuscolo poi continua minuscolo anche dopo lo spazio', () => {
    setup(); key('S'); key('e'); key('n'); key('z'); key('a'); key('Spazio'); key('c'); key('i');
    expect(output()).toBe('Senza ci');
  });
  it('consente di iniziare minuscolo e una maiuscola singola manuale', () => {
    setup(); key('Maiuscole'); key('s'); key('Maiuscole'); key('C'); key('i');
    expect(output()).toBe('sCi');
  });
  it('doppio tocco blocca le maiuscole e un tocco torna minuscolo', () => {
    setup(false); key('Maiuscole'); key('Maiuscole'); key('B'); key('C'); key('Maiuscole'); key('c');
    expect(output()).toBe('BCc');
  });
  it('riparte maiuscolo dopo il punto e lo spazio, ma resta disattivabile', () => {
    setup(); key('C'); key('.'); key('Spazio'); key('Maiuscole'); key('c');
    expect(output()).toBe('C. c');
  });
  it('dopo una frase propone una sola nuova maiuscola', () => {
    setup(); key('C'); key('.'); key('Spazio'); key('C'); key('i');
    expect(output()).toBe('C. Ci');
  });
  it('non capitalizza email e indirizzi', () => {
    setup(false); key('i'); key('n'); key('f'); key('o');
    expect(output()).toBe('info');
  });
});
