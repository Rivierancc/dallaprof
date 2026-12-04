import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CashDeleteSlide } from './cash-delete-slide';

afterEach(cleanup);
function pointer(element: HTMLElement, type: string, x: number) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, button: 0 });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  fireEvent(element, event);
}
function prepareDrag(slider: HTMLElement) {
  const parent = slider.parentElement;
  if (!parent) throw new Error('Slide privo di binario');
  Object.defineProperty(parent, 'clientWidth', { value: 300 });
  Object.defineProperty(slider, 'offsetWidth', { value: 60 });
  slider.setPointerCapture = vi.fn();
}
describe('conferma eliminazione con slide', () => {
  it('un semplice tocco non elimina il conto', () => {
    const confirm = vi.fn();
    render(<CashDeleteSlide disabled={false} onConfirm={confirm} />);
    fireEvent.click(screen.getByRole('slider'));
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'Enter' });
    expect(confirm).not.toHaveBeenCalled();
  });
  it('un avanzamento incompleto non conferma', () => {
    const confirm = vi.fn();
    render(<CashDeleteSlide disabled={false} onConfirm={confirm} />);
    const slider = screen.getByRole('slider');
    for (let step = 0; step < 5; step++) fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'Enter' });
    expect(confirm).not.toHaveBeenCalled();
  });
  it('arrivare in fondo e confermare elimina una volta sola', () => {
    const confirm = vi.fn();
    render(<CashDeleteSlide disabled={false} onConfirm={confirm} />);
    const slider = screen.getByRole('slider');
    for (let step = 0; step < 10; step++) fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'Enter' });
    fireEvent.keyDown(slider, { key: 'Enter' });
    expect(confirm).toHaveBeenCalledTimes(1);
  });
  it('annullare il gesto impedisce la conferma', () => {
    const confirm = vi.fn();
    render(<CashDeleteSlide disabled={false} onConfirm={confirm} />);
    const slider = screen.getByRole('slider');
    for (let step = 0; step < 10; step++) fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.pointerCancel(slider);
    fireEvent.keyDown(slider, { key: 'Enter' });
    expect(confirm).not.toHaveBeenCalled();
  });
  it('un trascinamento completo conferma soltanto al rilascio', () => {
    const confirm = vi.fn();
    render(<CashDeleteSlide disabled={false} onConfirm={confirm} />);
    const slider = screen.getByRole('slider');
    prepareDrag(slider);
    pointer(slider, 'pointerdown', 30);
    pointer(slider, 'pointermove', 258);
    expect(confirm).not.toHaveBeenCalled();
    pointer(slider, 'pointerup', 258);
    expect(confirm).toHaveBeenCalledTimes(1);
  });
  it('un trascinamento corto torna indietro senza eliminare', () => {
    const confirm = vi.fn();
    render(<CashDeleteSlide disabled={false} onConfirm={confirm} />);
    const slider = screen.getByRole('slider');
    prepareDrag(slider);
    pointer(slider, 'pointerdown', 30);
    pointer(slider, 'pointermove', 130);
    pointer(slider, 'pointerup', 130);
    fireEvent.keyDown(slider, { key: 'Enter' });
    expect(confirm).not.toHaveBeenCalled();
  });
});