ALTER TABLE public.cash_tabs DROP CONSTRAINT IF EXISTS cash_tabs_discount_type_check;
ALTER TABLE public.cash_tabs ADD CONSTRAINT cash_tabs_discount_type_check CHECK (discount_type IN ('none', 'percent', 'amount', 'ten_for_one'));

UPDATE public.cash_tabs AS t
SET
  discount_type = CASE
    WHEN floor((coalesce(o.total, 0) + coalesce(o.discount, 0)) / 10.0) = o.discount THEN 'ten_for_one'
    ELSE 'amount'
  END,
  discount_value = CASE
    WHEN floor((coalesce(o.total, 0) + coalesce(o.discount, 0)) / 10.0) = o.discount THEN 0
    ELSE o.discount
  END
FROM public.orders AS o
WHERE t.order_id = o.id
  AND t.source = 'totem'
  AND t.closed_at IS NULL
  AND t.discount_type = 'none'
  AND coalesce(o.discount, 0) > 0;