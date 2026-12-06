import { queryOptions } from '@tanstack/react-query';
import { listReservations } from './reservations.functions';

export function reservationsRangeQueryOptions(from: string, to: string) {
  return queryOptions({
    queryKey: ['venue-reservations', from, to],
    queryFn: () => listReservations({ data: { from, to } }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}