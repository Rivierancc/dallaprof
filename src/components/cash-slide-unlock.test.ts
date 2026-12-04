import { describe, expect, it } from 'vitest';
import { closedTillVenueLabel } from './cash-slide-unlock';

describe('closedTillVenueLabel', () => {
  it('uses the custom Dalla Prof label for Dalla Prof', () => {
    expect(closedTillVenueLabel('Dalla Prof')).toBe('Cassa Dalla prof... dove si Mangia.');
    expect(closedTillVenueLabel('dalla prof')).toBe('Cassa Dalla prof... dove si Mangia.');
  });

  it('uses Cassa <venue> for other venues and fallback when empty', () => {
    expect(closedTillVenueLabel('Da Mario')).toBe('Cassa Da Mario');
    expect(closedTillVenueLabel('  Iemme System  ')).toBe('Cassa Iemme System');
    expect(closedTillVenueLabel('')).toBe('Cassa Banco');
  });
});