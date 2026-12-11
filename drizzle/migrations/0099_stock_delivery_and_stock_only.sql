alter table public.menu_ingredients add column if not exists stock_only boolean not null default false;
alter table public.cash_delivery_products add column if not exists stock_use jsonb not null default '[]'::jsonb;

create or replace function public.order_stock_usage(p_venue uuid, p_items jsonb)
returns jsonb language sql stable set search_path = public as $$
  with items as (
    select i, case when (i->>'qty') ~ '^[0-9]{1,4}$' then (i->>'qty')::int else 1 end as n,
           coalesce(nullif(i->>'dishId', ''), nullif(i->'edit'->>'dishId', ''), i->>'productId') as pid
    from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) i
  ), rules as (
    select it.n, p.stock_use from items it
    join public.menu_products p on p.venue_id = p_venue and p.id::text = it.pid
    union all
    select it.n, d.stock_use from items it
    join public.cash_delivery_products d on d.venue_id = p_venue and d.id::text = it.pid
  ), used as (
    select u->>'ingredient' as ing, ((u->>'qty')::int * r.n)::bigint as qty
    from rules r
    cross join lateral jsonb_array_elements(case when jsonb_typeof(r.stock_use) = 'array' then r.stock_use else '[]'::jsonb end) u
    where (u->>'qty') ~ '^[0-9]{1,4}$' and coalesce(u->>'ingredient', '') <> ''
    union all
    select g.id::text, (g.stock_extra_qty * it.n)::bigint
    from items it
    cross join lateral (
      select distinct lower(btrim(e)) as name
      from jsonb_array_elements_text(case when jsonb_typeof(it.i->'extras') = 'array' then it.i->'extras' else '[]'::jsonb end) e
    ) x
    join public.menu_ingredients g
      on g.venue_id = p_venue and g.stock_extra_qty > 0 and lower(btrim(g.name)) = x.name
  )
  select coalesce(jsonb_object_agg(s.ing, s.qty), '{}'::jsonb)
  from (select ing, sum(qty) as qty from used group by 1) s where s.qty > 0;
$$;

revoke all on function public.order_stock_usage(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.order_stock_usage(uuid, jsonb) to service_role;