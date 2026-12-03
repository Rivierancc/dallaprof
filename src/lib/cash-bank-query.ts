import { queryOptions } from '@tanstack/react-query';
import { cashData } from './cash-bank.functions';
export const cashQueryOptions = queryOptions({ queryKey: ['cash-bank'], queryFn: () => cashData(), staleTime: 5000, refetchInterval: 10000 });
