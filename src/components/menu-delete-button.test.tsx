import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MenuDeleteButton } from './menu-delete-button';

afterEach(cleanup);
describe.each(['categoria', 'piatto'] as const)('eliminazione protetta %s', kind => {
  it('un tocco, un avanzamento incompleto e Annulla non eliminano', () => {
    const confirm = vi.fn().mockResolvedValue(undefined);
    render(<MenuDeleteButton name="Prova" kind={kind} onConfirm={confirm} />);
    fireEvent.click(screen.getByRole('button', { name: `Elimina ${kind} Prova` }));
    const slider = screen.getByRole('slider');
    fireEvent.click(slider);
    fireEvent.keyDown(slider, { key: 'Enter' });
    for (let step = 0; step < 5; step++) fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(confirm).not.toHaveBeenCalled();
  });
  it('solo il completamento confermato elimina una volta', async () => {
    const confirm = vi.fn().mockResolvedValue(undefined);
    render(<MenuDeleteButton name="Prova" kind={kind} onConfirm={confirm} />);
    fireEvent.click(screen.getByRole('button', { name: `Elimina ${kind} Prova` }));
    const slider = screen.getByRole('slider');
    for (let step = 0; step < 10; step++) fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.keyDown(slider, { key: 'Enter' });
    fireEvent.keyDown(slider, { key: 'Enter' });
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  });
});