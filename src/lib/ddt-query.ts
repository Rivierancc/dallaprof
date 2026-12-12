import { queryOptions } from '@tanstack/react-query';
import { listDdtDocuments, ddtContacts, nextDdtNumber } from './ddt.functions';
export const ddtDocumentsQuery = queryOptions({ queryKey: ['ddt-documents'], queryFn: () => listDdtDocuments(), staleTime: 10000 });

export const ddtContactsQuery = queryOptions({ queryKey: ['ddt-contacts'], queryFn: () => ddtContacts(), staleTime: 0 });

export const ddtNextNumberQuery = (year: number) => queryOptions({ queryKey: ['ddt-next-number', year], queryFn: () => nextDdtNumber({ data: { year } }), staleTime: 0 });
