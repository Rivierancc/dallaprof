-- Read-only regression: fixture CTEs, aggregation copied from cash_drawer_balance_v. Every result must be true.
WITH cash_payments(venue_id,tab_id,created_at,amount,method) AS (
 VALUES ('v','t0',TIMESTAMPTZ '2026-12-14 12:00Z',100::numeric,'contanti'),
 ('v','t1',TIMESTAMPTZ '2026-12-15 12:00Z',30,'contanti'),
 ('v','t2',TIMESTAMPTZ '2026-12-15 12:00Z',500,'carta'),
 ('other','t3',TIMESTAMPTZ '2026-12-15 12:00Z',1000,'contanti'),
 ('v','t4',TIMESTAMPTZ '2026-12-16 12:00Z',99,'contanti')
 UNION ALL SELECT 'v','many',TIMESTAMPTZ '2026-12-15 12:00Z',0.01,'contanti' FROM generate_series(1,2001)
), orders(venue_id,id,cash_tab_id,paid_at,status,total,payment_method) AS (
 VALUES ('v','o1',null::text,TIMESTAMPTZ '2026-12-15 12:00Z','done',30::numeric,'cash'),
 ('v','o2',null,TIMESTAMPTZ '2026-12-15 12:00Z','done',7,'cash'),
 ('v','o3','t1',TIMESTAMPTZ '2026-12-15 12:00Z','done',9,'cash'),
 ('v','o4',null,TIMESTAMPTZ '2026-12-15 12:00Z','cancelled',90,'cash')
), cash_tabs(venue_id,id,order_id) AS (VALUES ('v','t1','o1')),
 cash_book_entries(venue_id,occurred_at,kind,amount) AS (
 VALUES ('v',TIMESTAMPTZ '2026-12-14 12:00Z','float',20::numeric),
 ('v',TIMESTAMPTZ '2026-12-14 12:00Z','expense',10),
 ('v',TIMESTAMPTZ '2026-12-15 12:00Z','expense',10),
 ('v',TIMESTAMPTZ '2026-12-15 12:00Z','withdrawal',25)
), cash_receipt_voids(venue_id,confirmed_at,status,method,amount) AS (
 VALUES ('v',TIMESTAMPTZ '2026-12-14 12:00Z','confirmed','contanti',5::numeric),
 ('v',TIMESTAMPTZ '2026-12-15 12:00Z','confirmed','contanti',3),
 ('v',TIMESTAMPTZ '2026-12-15 12:00Z','confirmed','carta',500),
 ('v',TIMESTAMPTZ '2026-12-15 12:00Z','pending','contanti',500)
)
 , movements AS (
 SELECT p.created_at at_time, 'sale' kind, p.amount amount FROM cash_payments p
 WHERE p.venue_id='v' AND p.created_at<=TIMESTAMPTZ '2026-12-15 23:59:59.999Z' AND p.amount>0 AND lower(trim(p.method)) NOT IN ('card','carta','mypos','deliveroo','justeat')
 UNION ALL
 SELECT o.paid_at, 'sale', o.total FROM orders o
 WHERE o.venue_id='v' AND o.paid_at<=TIMESTAMPTZ '2026-12-15 23:59:59.999Z' AND o.status<>'cancelled' AND o.total>0
 AND lower(trim(coalesce(o.payment_method,'contanti'))) NOT IN ('card','carta','mypos','deliveroo','justeat')
 AND NOT EXISTS (SELECT 1 FROM cash_tabs t WHERE t.venue_id='v' AND (t.order_id=o.id OR t.id=o.cash_tab_id))
 UNION ALL
 SELECT b.occurred_at, b.kind, b.amount FROM cash_book_entries b WHERE b.venue_id='v' AND b.occurred_at<=TIMESTAMPTZ '2026-12-15 23:59:59.999Z' AND b.amount>0
 UNION ALL
 SELECT r.confirmed_at, 'sale', -r.amount FROM cash_receipt_voids r WHERE r.venue_id='v' AND r.status='confirmed' AND r.confirmed_at<=TIMESTAMPTZ '2026-12-15 23:59:59.999Z' AND r.amount>0 AND lower(trim(r.method)) NOT IN ('card','carta','mypos','deliveroo','justeat')
), totals AS (
 SELECT coalesce(sum(CASE WHEN kind IN ('expense','withdrawal') THEN -amount ELSE amount END) FILTER (WHERE at_time<TIMESTAMPTZ '2026-12-15 00:00Z'),0) opening,
 coalesce(sum(amount) FILTER (WHERE at_time>=TIMESTAMPTZ '2026-12-15 00:00Z' AND kind='float'),0) floats,
 coalesce(sum(amount) FILTER (WHERE at_time>=TIMESTAMPTZ '2026-12-15 00:00Z' AND kind='sale'),0) sales,
 coalesce(sum(amount) FILTER (WHERE at_time>=TIMESTAMPTZ '2026-12-15 00:00Z' AND kind='expense'),0) costs,
 coalesce(sum(amount) FILTER (WHERE at_time>=TIMESTAMPTZ '2026-12-15 00:00Z' AND kind='withdrawal'),0) draws FROM movements
)
SELECT opening=105 AS carry_forward_ok, sales=54.01 AS cash_only_no_duplicates_or_row_cap_ok,
 costs=10 AND draws=25 AS expenses_and_withdrawals_ok,
 opening+floats+sales-costs-draws=124.01 AS closing_balance_ok FROM totals;
