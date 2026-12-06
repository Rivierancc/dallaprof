import { queryOptions } from '@tanstack/react-query';
import { listProductExpiries } from './product-expiry.functions';

export const productExpiryQuery = queryOptions({
  queryKey: ['product-expiries'],
  queryFn: () => listProductExpiries(),
  staleTime: 15000,
  refetchInterval: 60000,
});