import { queryOptions } from '@tanstack/react-query';
import { getExpiryNotifications, listProductExpiries } from './product-expiry.functions';

export const expiryNotificationsQuery = queryOptions({
  queryKey: ['expiry-notification-settings'],
  queryFn: () => getExpiryNotifications(),
  staleTime: 15000,
});

export const productExpiryQuery = queryOptions({
  queryKey: ['product-expiries'],
  queryFn: () => listProductExpiries(),
  staleTime: 15000,
  refetchInterval: 60000,
});