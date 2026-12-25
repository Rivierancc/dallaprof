-- Correzione numerazione unica totem/banco/delivery.
-- 1) La comanda cucina principale da conto banco nasce gia con
--    order_number = customer_number del conto: il trigger non deve
--    consumare un secondo numero sovrascrivendolo.
-- 2) I conti/ordini aperti di giornate precedenti non devono far
--    saltare numeri nella giornata corrente.
-- Numeri gia assegnati, storico e fiscale invariati.

begin;

-- Senza default di sequenza: totem/sala arrivano con order_number nullo
-- e lo assegna il trigger; banco/delivery lo scrivono esplicitamente.
alter table public.orders alter column order_number drop default;

create or replace function public.allocate_daily_order_number(p_venue_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_day date := public.daily_order_business_day();
  v_starts_at timestamptz := ((v_day + interval '5 hours') at time zone 'Europe/Rome');
  v_stored_day date;
  v_next integer;
  v_assigned integer;
begin
  select daily_order_day, daily_order_next
    into v_stored_day, v_next
  from public.venues
  where id = p_venue_id
  for update;

  if not found then
    raise exception 'Locale non trovato per la numerazione ordini';
  end if;

  if v_stored_day is distinct from v_day then
    v_next := 1;
  end if;

  loop
    exit when not exists (
      select 1 from public.cash_tabs ct
      where ct.venue_id = p_venue_id
        and ct.closed_at is null
        and ct.created_at >= v_starts_at
        and ct.customer_number = v_next
    ) and not exists (
      select 1 from public.orders o
      where o.venue_id = p_venue_id
        and o.tab_id is null
        and o.cash_tab_id is null
        and o.created_at >= v_starts_at
        and o.status not in ('completed', 'cancelled')
        and o.order_number = v_next
    );
    v_next := v_next + 1;
  end loop;

  v_assigned := v_next;

  update public.venues
  set daily_order_day = v_day,
      daily_order_next = v_assigned + 1,
      cash_customer_day = v_day,
      cash_customer_next = v_assigned + 1,
      next_order = case when v_assigned >= 9999 then 1 else v_assigned + 1 end
  where id = p_venue_id;

  return v_assigned;
end;
$function$;

create or replace function public.assign_order_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_next integer;
begin
  -- Comanda da conto banco/delivery: numero gia assegnato dal conto,
  -- stesso numero in Cassa, Cucina e Display.
  if new.order_number is not null and new.order_number > 0 then
    return new;
  end if;

  if new.cash_tab_id is not null then
    select ct.customer_number into v_next
    from public.cash_tabs ct
    where ct.id = new.cash_tab_id and ct.venue_id = new.venue_id;
    if v_next is null then
      raise exception 'Conto cassa non trovato per la comanda cucina';
    end if;
    new.order_number := v_next;
    return new;
  end if;

  if new.tab_id is not null then
    update public.venues
    set next_order = case when next_order >= 9999 then 1 else next_order + 1 end
    where id = new.venue_id
    returning case when next_order = 1 then 9999 else next_order - 1 end
      into v_next;
    if v_next is null then
      raise exception 'Locale non trovato per la numerazione sala';
    end if;
    new.order_number := v_next;
    return new;
  end if;

  new.order_number := public.allocate_daily_order_number(new.venue_id);
  return new;
end;
$function$;

create or replace function public.staff_next_order_number_v(
  v uuid,
  next_number integer default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  p_venue_id uuid := v;
  v_day date := public.daily_order_business_day();
  v_starts_at timestamptz := ((v_day + interval '5 hours') at time zone 'Europe/Rome');
  v_stored_day date;
  v_next integer;
begin
  select daily_order_day, daily_order_next
    into v_stored_day, v_next
  from public.venues where id = p_venue_id;
  if not found then
    raise exception 'Locale non trovato';
  end if;
  if v_stored_day is distinct from v_day then
    v_next := 1;
  end if;
  loop
    exit when not exists (
      select 1 from public.cash_tabs ct
      where ct.venue_id = p_venue_id
        and ct.closed_at is null
        and ct.created_at >= v_starts_at
        and ct.customer_number = v_next
    ) and not exists (
      select 1 from public.orders o
      where o.venue_id = p_venue_id
        and o.tab_id is null and o.cash_tab_id is null
        and o.created_at >= v_starts_at
        and o.status not in ('completed', 'cancelled')
        and o.order_number = v_next
    );
    v_next := v_next + 1;
  end loop;
  return v_next;
end;
$function$;

revoke all on function public.allocate_daily_order_number(uuid) from public;
revoke all on function public.staff_next_order_number_v(uuid, integer) from public;
grant execute on function public.staff_next_order_number_v(uuid, integer) to service_role;

commit;
