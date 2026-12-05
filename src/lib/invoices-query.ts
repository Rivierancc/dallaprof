import { queryOptions } from "@tanstack/react-query";
import { invoiceData } from "@/lib/invoices.functions";
export const invoiceQueryOptions = queryOptions({
  queryKey: ["invoices"],
  queryFn: () => invoiceData(),
  staleTime: 5000,
});
