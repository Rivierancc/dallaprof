-- Rinumerazione automatica Cliente dopo eliminazione definitiva di una scheda
-- stornata non fiscale (estende la RPC della 0109, guardie invariate).
-- Nella stessa transazione dell'eliminazione, i conti successivi dello stesso
-- locale e della stessa giornata lavorativa (confine 05:00 Europe/Rome, come
-- cash_business_day) scalano di 1, cosi' la sequenza Cliente non lascia buchi.
-- Solo le etichette automatiche (Cliente N / Totem NNN) seguono il numero;
-- quelle personalizzate restano. Pagamenti, storni, documenti fiscali,
-- importi, ordini e numeri cucina non vengono toccati.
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

  -- Rinumerazione: i conti successivi della stessa giornata scalano di 1.
  -- Il trigger release_cash_customer_number ha gia' eventualmente arretrato il
  -- contatore se il conto eliminato era l'ultimo: la formula sotto non lo fa
  -- arretrare due volte e non scende mai sotto massimo rimasto + 1.
  IF tab_row.customer_number IS NOT NULL THEN
    UPDATE public.cash_tabs
    SET label = CASE
          WHEN label = 'Cliente ' || customer_number::text
            THEN 'Cliente ' || (customer_number - 1)::text
          WHEN label = 'Totem ' || repeat('0', GREATEST(0, 3 - length(customer_number::text))) || customer_number::text
            THEN 'Totem ' || repeat('0', GREATEST(0, 3 - length((customer_number - 1)::text))) || (customer_number - 1)::text
          ELSE label
        END,
        customer_number = customer_number - 1
    WHERE venue_id = p_venue_id
      AND customer_number > tab_row.customer_number
      AND ((created_at AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date = deleted_day;
    GET DIAGNOSTICS renumbered_tabs = ROW_COUNT;

    SELECT coalesce(max(customer_number), 0)
    INTO max_remaining
    FROM public.cash_tabs
    WHERE venue_id = p_venue_id
      AND ((created_at AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date = deleted_day;

    -- Solo se il contatore e' ancora fermo alla giornata del conto eliminato:
    -- una giornata passata non deve toccare il contatore corrente.
    UPDATE public.venues
    SET cash_customer_next = GREATEST(coalesce(cash_customer_next, 1) - 1, max_remaining + 1, 1)
    WHERE id = p_venue_id
      AND cash_customer_day = deleted_day;
  END IF;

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
