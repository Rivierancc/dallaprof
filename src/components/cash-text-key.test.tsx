import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CashTextKey } from './cash-text-key';
import { CashTextDialog } from './cash-text-dialog';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const setup = (repeat = false) => {
  vi.stubGlobal('PointerEvent', MouseEvent);
  const onPress = vi.fn();
  const view = render(<CashTextKey repeat={repeat} onPress={onPress}>Prova</CashTextKey>);
  const button = screen.getByRole('button', { name: 'Prova' });
  return { onPress, button, ...view };
};
describe('Tocco immediato della tastiera', () => {
  it('scrive alla pressione e non duplica al rilascio e click', () => {
    const { button, onPress } = setup();
    fireEvent.pointerDown(button, { button: 0 });
    expect(onPress).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(button); fireEvent.click(button, { detail: 1 });
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('mantiene la conferma da tastiera e tecnologie assistive', () => {
    const { button, onPress } = setup();
    fireEvent.click(button, { detail: 0 });
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('ripete solo dopo la pausa e si ferma al rilascio', () => {
    vi.useFakeTimers(); const { button, onPress } = setup(true);
    fireEvent.pointerDown(button, { button: 0 });
    act(() => vi.advanceTimersByTime(399)); expect(onPress).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(141)); expect(onPress).toHaveBeenCalledTimes(4);
    fireEvent.pointerUp(button);
    act(() => vi.advanceTimersByTime(1000)); expect(onPress).toHaveBeenCalledTimes(4);
  });
  it.each(['pointerCancel', 'lostPointerCapture', 'blur', 'unmount'])('interrompe la ripetizione su %s', event => {
    vi.useFakeTimers(); const { button, onPress, unmount } = setup(true);
    fireEvent.pointerDown(button, { button: 0 });
    if (event === 'unmount') unmount();
    else if (event === 'blur') fireEvent.blur(window);
    else if (event === 'pointerCancel') fireEvent.pointerCancel(button);
    else fireEvent.lostPointerCapture(button);
    act(() => vi.advanceTimersByTime(1000)); expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('non ripete le lettere tenute premute', () => {
    vi.useFakeTimers(); const { button, onPress } = setup();
    fireEvent.pointerDown(button, { button: 0 });
    act(() => vi.advanceTimersByTime(1000)); expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('cancella il testo aggiornato a ogni ripetizione e si ferma', () => {
    vi.useFakeTimers(); vi.stubGlobal('PointerEvent', MouseEvent);
    render(<CashTextDialog title="Prova" initial="abcdef" maxLength={100} onClose={vi.fn()} onDone={vi.fn()} />);
    const back = screen.getByRole('button', { name: 'Cancella ultima lettera' });
    fireEvent.pointerDown(back, { button: 0 });
    expect(screen.getByLabelText('Testo').textContent).toBe('abcde');
    act(() => vi.advanceTimersByTime(540));
    expect(screen.getByLabelText('Testo').textContent).toBe('ab');
    fireEvent.pointerUp(back); fireEvent.click(back, { detail: 1 });
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByLabelText('Testo').textContent).toBe('ab');
  });
});