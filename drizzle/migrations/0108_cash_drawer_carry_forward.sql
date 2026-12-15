CREATE FUNCTION public.cash_drawer_balance_v(v uuid, from_at timestamptz, to_at timestamptz)
RETURNS TABLE(opening_balance numeric, float_in numeric, cash_sales numeric, expenses numeric, withdrawals numeric, expected_in_drawer numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
WITH movements AS (
 SELECT p.created_at at_time, 'sale' kind, p.amount amount FROM public.cash_payments p
 WHERE p.venue_id=v AND p.created_at<=to_at AND p.amount>0 AND lower(trim(p.method)) NOT IN ('card','carta','mypos','deliveroo','justeat')
 UNION ALL
 SELECT o.paid_at, 'sale', o.total FROM public.orders o
 WHERE o.venue_id=v AND o.paid_at<=to_at AND o.status<>'cancelled' AND o.total>0
 AND lower(trim(coalesce(o.payment_method,'contanti'))) NOT IN ('card','carta','mypos','deliveroo','justeat')
 AND NOT EXISTS (SELECT 1 FROM public.cash_tabs t WHERE t.venue_id=v AND (t.order_id=o.id OR t.id=o.cash_tab_id))
 UNION ALL
 SELECT b.occurred_at, b.kind, b.amount FROM public.cash_book_entries b WHERE b.venue_id=v AND b.occurred_at<=to_at AND b.amount>0
 UNION ALL
 SELECT r.confirmed_at, 'sale', -r.amount FROM public.cash_receipt_voids r WHERE r.venue_id=v AND r.status='confirmed' AND r.confirmed_at<=to_at AND r.amount>0 AND lower(trim(r.method)) NOT IN ('card','carta','mypos','deliveroo','justeat')
), totals AS (
 SELECT coalesce(sum(CASE WHEN kind IN ('expense','withdrawal') THEN -amount ELSE amount END) FILTER (WHERE at_time<from_at),0) opening,
 coalesce(sum(amount) FILTER (WHERE at_time>=from_at AND kind='float'),0) floats,
 coalesce(sum(amount) FILTER (WHERE at_time>=from_at AND kind='sale'),0) sales,
 coalesce(sum(amount) FILTER (WHERE at_time>=from_at AND kind='expense'),0) costs,
 coalesce(sum(amount) FILTER (WHERE at_time>=from_at AND kind='withdrawal'),0) draws FROM movements
)
SELECT opening, floats, sales, costs, draws, opening+floats+sales-costs-draws FROM totals;
$$;
REVOKE ALL ON FUNCTION public.cash_drawer_balance_v(uuid,timestamptz,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cash_drawer_balance_v(uuid,timestamptz,timestamptz) TO service_role;
CREATE INDEX IF NOT EXISTS cash_drawer_payments_time_idx ON public.cash_payments(venue_id,created_at);
CREATE INDEX IF NOT EXISTS cash_drawer_orders_paid_idx ON public.orders(venue_id,paid_at) WHERE paid_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS cash_drawer_book_time_idx ON public.cash_book_entries(venue_id,occurred_at);
CREATE INDEX IF NOT EXISTS cash_drawer_void_time_idx ON public.cash_receipt_voids(venue_id,confirmed_at) WHERE status='confirmed';
CREATE INDEX IF NOT EXISTS cash_drawer_order_link_idx ON public.cash_tabs(venue_id,order_id);