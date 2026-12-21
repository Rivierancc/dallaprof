-- Numero unico giornaliero condiviso da totem, banco e delivery.
-- La giornata operativa inizia alle 05:00 Europe/Rome, come il precedente
-- numero Cliente di cassa. I numeri gia assegnati non vengono mai riusati
-- nella stessa giornata: aggiunte, unioni e storni non rinumerano nulla.
-- Storico, scontrini e numerazione fiscale restano invariati.
--
-- IMPORTANTE: applicare solo dopo approvazione e copia di sicurezza del DB.
-- Il codice sul ramo separato non applica questa migrazione.

begin;

alter table public.venues
  add column if not exists daily_order_next integer not null default 1,
  add column if not exists daily_order_day date;

alter table public.venues
  drop constraint if exists venues_daily_order_next_positive;
alter table public.venues
  add constraint venues_daily_order_next_positive
  check (daily_order_next >= 1);

-- Se applicata a giornata iniziata, partire sopra i numeri gia usati oggi.
-- Comande cucina collegate a un conto, aggiunte e sala non consumano il
-- progressivo unico e non entrano nel calcolo.
with business as (
  select ((now() at time zone 'Europe/Rome') - interval '5 hours')::date as day,
         ((((now() at time zone 'Europe/Rome') - interval '5 hours')::date
           + interval '5 hours') at time zone 'Europe/Rome') as starts_at
), assigned as (
  select v.id as venue_id,
         greatest(
           coalesce(max(o.order_number), 0),
           coalesce(max(ct.customer_number), 0),
           case when v.cash_customer_day = b.day
                then greatest(coalesce(v.cash_customer_next, 1) - 1, 0)
                else 0 end
         ) as last_used
  from public.venues v
  cross join business b
  left join public.orders o
    on o.venue_id = v.id
   and o.tab_id is null
   and o.cash_tab_id is null
   and o.created_at >= b.starts_at
  left join public.cash_tabs ct
    on ct.venue_id = v.id
   and ct.created_at >= b.starts_at
  group by v.id, v.cash_customer_day, v.cash_customer_next, b.day
)
update public.venues v
set daily_order_day = b.day,
    daily_order_next = a.last_used + 1,
    cash_customer_day = b.day,
    cash_customer_next = a.last_used + 1
from assigned a
cross join business b
where v.id = a.venue_id;

create or replace function public.daily_order_business_day()
returns date
language sql
stable
set search_path = public
as $function$
  select ((now() at time zone 'Europe/Rome') - interval '5 hours')::date;
$function$;

-- Allocazione atomica: il blocco sulla riga del locale serializza totem,
-- banco e delivery concorrenti. Un numero ancora aperto da una giornata
-- precedente viene saltato finche resta visibile.
create or replace function public.allocate_daily_order_number(p_venue_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_day date := public.daily_order_business_day();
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
        and ct.customer_number = v_next
    ) and not exists (
      select 1 from public.orders o
      where o.venue_id = p_venue_id
        and o.tab_id is null
        and o.cash_tab_id is null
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

revoke all on function public.allocate_daily_order_number(uuid) from public;
revoke all on function public.daily_order_business_day() from public;

-- Totem: consuma il progressivo unico.
-- Comanda cucina da conto banco/delivery: eredita il numero del conto,
-- anche per le aggiunte, senza consumare un nuovo numero.
-- Sala: resta sul vecchio contatore interno dei tavoli e non crea buchi
-- nel progressivo totem/banco/delivery.
create or replace function public.assign_order_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_next integer;
begin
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

-- Banco e delivery nascono come conti cassa: stesso progressivo del totem.
-- Un conto importato dal totem porta gia il suo numero e non ne consuma
-- un secondo.
create or replace function public.assign_cash_customer_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.customer_number is null then
    new.customer_number := public.allocate_daily_order_number(new.venue_id);
  end if;
  if new.kitchen_order_number is null then
    new.kitchen_order_number := new.customer_number;
  end if;
  return new;
end;
$function$;

drop trigger if exists cash_tabs_customer_number on public.cash_tabs;
drop trigger if exists cash_tabs_customer_number_release on public.cash_tabs;
drop trigger if exists cash_tabs_assign_customer_number on public.cash_tabs;
create trigger cash_tabs_assign_customer_number
before insert on public.cash_tabs
for each row execute function public.assign_cash_customer_number();

-- Il nome RPC resta quello esistente, ma ora indica il numero unico.
create or replace function public.staff_next_order_number_v(v uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  p_venue_id uuid := v;
  v_day date := public.daily_order_business_day();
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
        and ct.customer_number = v_next
    ) and not exists (
      select 1 from public.orders o
      where o.venue_id = p_venue_id
        and o.tab_id is null and o.cash_tab_id is null
        and o.status not in ('completed', 'cancelled')
        and o.order_number = v_next
    );
    v_next := v_next + 1;
  end loop;
  return v_next;
end;
$function$;

-- Impostazione manuale solo in avanti rispetto ai numeri gia assegnati
-- oggi: non si puo riusare un numero stornato, unito o gia chiuso.
create or replace function public.staff_set_order_number_v(
  v uuid,
  next_number integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  p_venue_id uuid := v;
p_next_number integer := next_number;
  v_day date := public.daily_order_business_day();
  v_starts_at timestamptz :=
    ((v_day + interval '5 hours') at time zone 'Europe/Rome');
  v_last_used integer;
begin
  if p_next_number is null or p_next_number < 1 or p_next_number > 9999 then
    raise exception 'Il prossimo numero deve essere tra 1 e 9999';
  end if;

  perform 1 from public.venues where id = p_venue_id for update;
  if not found then
    raise exception 'Locale non trovato';
  end if;

  select greatest(
    coalesce(max(o.order_number), 0),
    coalesce(max(ct.customer_number), 0)
  ) into v_last_used
  from public.venues v
  left join public.orders o
    on o.venue_id = v.id and o.tab_id is null and o.cash_tab_id is null
   and o.created_at >= v_starts_at
  left join public.cash_tabs ct
    on ct.venue_id = v.id and ct.created_at >= v_starts_at
  where v.id = p_venue_id;

  if p_next_number <= v_last_used then
    raise exception 'Numero gia usato oggi: scegliere un numero maggiore di %', v_last_used;
  end if;

  update public.venues
  set daily_order_day = v_day,
      daily_order_next = p_next_number,
      cash_customer_day = v_day,
      cash_customer_next = p_next_number,
      next_order = case when p_next_number > 9999 then 1 else p_next_number end
  where id = p_venue_id;
  return p_next_number;
end;
$function$;

-- Reset esplicito di fine servizio dalla chiusura cassa. Non viene usato
-- da storni, unioni o cancellazioni.
create or replace function public.staff_reset_daily_order_number_v(p_venue_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_day date := public.daily_order_business_day();
begin
  update public.venues
  set daily_order_day = v_day,
      daily_order_next = 1,
      cash_customer_day = v_day,
      cash_customer_next = 1,
      next_order = 1
  where id = p_venue_id;
  if not found then
    raise exception 'Locale non trovato';
  end if;
  return 1;
end;
$function$;

revoke all on function public.staff_next_order_number_v(uuid) from public;
revoke all on function public.staff_set_order_number_v(uuid, integer) from public;
revoke all on function public.staff_reset_daily_order_number_v(uuid) from public;
grant execute on function public.staff_next_order_number_v(uuid) to service_role;
grant execute on function public.staff_set_order_number_v(uuid, integer) to service_role;
grant execute on function public.staff_reset_daily_order_number_v(uuid) to service_role;

-- Cancellare un conto vuoto o stornare non libera il numero: resta un
-- buco nella sequenza, ma nessuno puo ricevere lo stesso numero oggi.
drop trigger if exists cash_tabs_release_empty_customer_number on public.cash_tabs;

create or replace function public.release_empty_cash_customer_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  return old;
end;
$function$;

-- La funzione di storno completa viene ridefinita qui sotto senza il
-- blocco di rinumerazione introdotto dalla migrazione 0110.

CREATE OR REPLACE FUNCTION public.delete_nonfiscal_voided_cash_payment(
  p_venue_id uuid,
  p_payment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  payment_row public.cash_payments%ROWTYPE;
  void_row public.cash_receipt_voids%ROWTYPE;
  tab_row public.cash_tabs%ROWTYPE;
  linked_order_ids uuid[] := ARRAY[]::uuid[];
  deleted_orders integer := 0;
  renumbered_tabs integer := 0;
  deleted_day date;
  max_remaining integer := 0;
BEGIN
  IF p_venue_id IS NULL OR p_payment_id IS NULL THEN
    RAISE EXCEPTION 'Pagamento non valido';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.license
    WHERE venue_id = p_venue_id
      AND cash_mode <> 'off'
      AND status <> 'expired'
      AND (expires_at IS NULL OR expires_at >= current_date)
  ) THEN
    RAISE EXCEPTION 'Cassa non abilitata';
  END IF;

  -- Se in futuro una nuova tabella puntera' a pagamenti, conti o comande,
  -- questa cancellazione deve fermarsi finche' quel collegamento non viene
  -- valutato esplicitamente. I soli FK noti sono quelli gestiti qui sotto.
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_class src ON src.oid = c.conrelid
    JOIN pg_catalog.pg_namespace src_ns ON src_ns.oid = src.relnamespace
    JOIN pg_catalog.pg_class dst ON dst.oid = c.confrelid
    JOIN pg_catalog.pg_namespace dst_ns ON dst_ns.oid = dst.relnamespace
    WHERE c.contype = 'f'
      AND dst_ns.nspname = 'public'
      AND dst.relname IN ('cash_payments', 'cash_tabs', 'orders')
      AND NOT (
        src_ns.nspname = 'public'
        AND cardinality(c.conkey) = 1
        AND cardinality(c.confkey) = 1
        AND EXISTS (
          SELECT 1
          FROM pg_catalog.pg_attribute src_col
          JOIN pg_catalog.pg_attribute dst_col
            ON dst_col.attrelid = c.confrelid
           AND dst_col.attnum = c.confkey[1]
          WHERE src_col.attrelid = c.conrelid
            AND src_col.attnum = c.conkey[1]
            AND dst_col.attname = 'id'
            AND (
              (src.relname = 'cash_receipt_voids' AND src_col.attname = 'payment_id' AND dst.relname = 'cash_payments')
              OR (src.relname = 'cash_receipt_voids' AND src_col.attname = 'order_id' AND dst.relname = 'orders')
              OR (src.relname = 'cash_payments' AND src_col.attname = 'tab_id' AND dst.relname = 'cash_tabs')
              OR (src.relname = 'orders' AND src_col.attname = 'cash_tab_id' AND dst.relname = 'cash_tabs')
              OR (src.relname = 'cash_tabs' AND src_col.attname = 'order_id' AND dst.relname = 'orders')
            )
        )
      )
  ) THEN
    RAISE EXCEPTION 'Collegamento non previsto: eliminazione bloccata per sicurezza';
  END IF;

  SELECT *
    INTO payment_row
  FROM public.cash_payments
  WHERE venue_id = p_venue_id
    AND id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pagamento non trovato in questo locale';
  END IF;

  IF payment_row.amount <= 0
     OR payment_row.fiscal_status IS DISTINCT FROM 'failed'
     OR nullif(btrim(coalesce(payment_row.fiscal_document, '')), '') IS NOT NULL
     OR payment_row.fiscal_at IS NOT NULL THEN
    RAISE EXCEPTION 'Solo un pagamento con scontrino fiscale non emesso puo essere eliminato';
  END IF;

  SELECT *
    INTO void_row
  FROM public.cash_receipt_voids
  WHERE venue_id = p_venue_id
    AND payment_id = payment_row.id
  FOR UPDATE;

  IF NOT FOUND
     OR void_row.order_id IS NOT NULL
     OR void_row.status <> 'confirmed'
     OR void_row.mode <> 'demo'
     OR void_row.reference IS NOT NULL
     OR void_row.confirmed_at IS NULL
     OR void_row.amount <> payment_row.amount
     OR void_row.method <> payment_row.method THEN
    RAISE EXCEPTION 'Solo un pagamento gia stornato Solo gestionale puo essere eliminato';
  END IF;

  SELECT *
    INTO tab_row
  FROM public.cash_tabs
  WHERE venue_id = p_venue_id
    AND id = payment_row.tab_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conto collegato non trovato in questo locale';
  END IF;

  IF tab_row.closed_at IS NULL THEN
    RAISE EXCEPTION 'Il conto collegato e ancora aperto';
  END IF;

  IF tab_row.invoice_client_id IS NOT NULL THEN
    RAISE EXCEPTION 'Il conto e collegato a un cliente fattura: eliminazione bloccata';
  END IF;

  -- Giornata lavorativa del conto eliminato (confine 05:00 Europe/Rome) e lock
  -- sul locale: serializza rinumerazione e assegnazione di nuovi numeri Cliente.
  deleted_day := ((tab_row.created_at AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date;
  PERFORM 1 FROM public.venues WHERE id = p_venue_id FOR UPDATE;

  -- Blocca anche eventuali altri pagamenti prima di contarli: un conto con
  -- pagamenti multipli non deve perdere conto e comande per uno solo storno.
  PERFORM 1
  FROM public.cash_payments
  WHERE venue_id = p_venue_id
    AND tab_id = tab_row.id
  ORDER BY id
  FOR UPDATE;

  IF EXISTS (
    SELECT 1
    FROM public.cash_payments
    WHERE venue_id = p_venue_id
      AND tab_id = tab_row.id
      AND id <> payment_row.id
  ) THEN
    RAISE EXCEPTION 'Il conto ha altri pagamenti registrati: eliminazione bloccata';
  END IF;

  -- Comanda principale Totem/Cassa e mini-comande/aggiunte agganciate.
  SELECT coalesce(array_agg(o.id ORDER BY o.id), ARRAY[]::uuid[])
    INTO linked_order_ids
  FROM public.orders o
  WHERE o.venue_id = p_venue_id
    AND (o.id = tab_row.order_id OR o.cash_tab_id = tab_row.id);

  IF tab_row.order_id IS NOT NULL
     AND NOT (tab_row.order_id = ANY(linked_order_ids)) THEN
    RAISE EXCEPTION 'Comanda collegata non trovata in questo locale';
  END IF;

  PERFORM 1
  FROM public.orders
  WHERE venue_id = p_venue_id
    AND id = ANY(linked_order_ids)
  ORDER BY id
  FOR UPDATE;

  IF EXISTS (
    SELECT 1
    FROM public.orders
    WHERE venue_id = p_venue_id
      AND id = ANY(linked_order_ids)
      AND (tab_id IS NOT NULL OR customer_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Comanda collegata a Sala o cliente: eliminazione bloccata';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.cash_tabs
    WHERE venue_id = p_venue_id
      AND id <> tab_row.id
      AND order_id = ANY(linked_order_ids)
  ) THEN
    RAISE EXCEPTION 'Comanda collegata anche a un altro conto: eliminazione bloccata';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.cash_receipt_voids
    WHERE venue_id = p_venue_id
      AND order_id = ANY(linked_order_ids)
  ) THEN
    RAISE EXCEPTION 'Comanda con un proprio annullo: eliminazione bloccata';
  END IF;

  -- Ordine obbligato dai FK RESTRICT. Pagamento e storno hanno lo stesso
  -- importo/metodo: rimuoverli insieme lascia invariati totale netto e saldo
  -- cumulativo. Le giacenze non vengono toccate: il trigger magazzino agisce
  -- solo su INSERT/UPDATE di orders, non su DELETE.
  DELETE FROM public.cash_receipt_voids
  WHERE venue_id = p_venue_id
    AND id = void_row.id
    AND payment_id = payment_row.id;

  DELETE FROM public.cash_payments
  WHERE venue_id = p_venue_id
    AND id = payment_row.id
    AND tab_id = tab_row.id;

  DELETE FROM public.orders
  WHERE venue_id = p_venue_id
    AND id = ANY(linked_order_ids);
  GET DIAGNOSTICS deleted_orders = ROW_COUNT;

  DELETE FROM public.cash_tabs
  WHERE venue_id = p_venue_id
    AND id = tab_row.id;

  -- Numero unico: lo storno elimina il conto ma non rinumera gli altri
  -- e non arretra il contatore. renumbered_tabs resta 0 per compatibilita.
  renumbered_tabs := 0;

  RETURN jsonb_build_object(
    'deleted', true,
    'paymentId', payment_row.id,
    'voidId', void_row.id,
    'tabId', tab_row.id,
    'amount', payment_row.amount,
    'method', payment_row.method,
    'deletedOrders', deleted_orders,
    'customerNumber', tab_row.customer_number,
    'renumberedTabs', renumbered_tabs
  );
END
$$;

REVOKE ALL ON FUNCTION public.delete_nonfiscal_voided_cash_payment(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_nonfiscal_voided_cash_payment(uuid, uuid)
  TO service_role;

commit;
