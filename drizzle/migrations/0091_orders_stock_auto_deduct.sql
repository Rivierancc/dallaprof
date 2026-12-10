alter table public.menu_products add column if not exists stock_use jsonb not null default '[]'::jsonb;
alter table public.orders add column if not exists stock_used jsonb not null default '{}'::jsonb;

create or replace function public.order_stock_usage(p_venue uuid, p_items jsonb)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_object_agg(s.ing, s.qty), '{}'::jsonb) from (
    select u->>'ingredient' as ing,
           sum((u->>'qty')::int * case when (i->>'qty') ~ '^[0-9]{1,4}$' then (i->>'qty')::int else 1 end) as qty
    from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) i
    join public.menu_products p
      on p.venue_id = p_venue
     and p.id::text = coalesce(nullif(i->>'dishId', ''), nullif(i->'edit'->>'dishId', ''), i->>'productId')
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.stock_use) = 'array' then p.stock_use else '[]'::jsonb end) u
    where (u->>'qty') ~ '^[0-9]{1,3}$' and coalesce(u->>'ingredient', '') <> ''
    group by 1
  ) s where s.qty > 0;
$$;

create or replace function public.apply_order_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  had jsonb := '{}'::jsonb;
  want jsonb;
  k text;
  delta integer;
  idle constant text[] := array['awaiting_payment', 'cancelled'];
begin
  if tg_op = 'UPDATE' then
    had := coalesce(old.stock_used, '{}'::jsonb);
    if new.items is not distinct from old.items and (new.status = any(idle)) = (old.status = any(idle)) then
      new.stock_used := had;
      return new;
    end if;
  end if;
  want := case when new.status = any(idle) then '{}'::jsonb else public.order_stock_usage(new.venue_id, new.items) end;
  for k in select jsonb_object_keys(want || had) loop
    delta := coalesce((want->>k)::integer, 0) - coalesce((had->>k)::integer, 0);
    if delta <> 0 then
      update public.menu_ingredients
         set stock_qty = greatest(0, stock_qty - delta)
       where id::text = k and venue_id = new.venue_id and stock_mode = 'pezzi';
    end if;
  end loop;
  new.stock_used := want;
  return new;
end;
$$;

revoke all on function public.order_stock_usage(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.apply_order_stock() from public, anon, authenticated;
grant execute on function public.order_stock_usage(uuid, jsonb) to service_role;

drop trigger if exists orders_apply_stock on public.orders;
create trigger orders_apply_stock before insert or update of items, status on public.orders
for each row execute function public.apply_order_stock();