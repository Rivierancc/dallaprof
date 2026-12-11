DO $$
DECLARE
  definition text;
  patched text;
  guard text := ' AND coalesce(v_line->>''adjust'','''') <> ''true''';
BEGIN
  definition := pg_get_functiondef('public.record_cash_payment_v2(uuid,uuid,integer,text,text,jsonb,integer,integer,text,numeric,numeric,text)'::regprocedure);
  patched := replace(definition, 'IF p_method = ''deliveroo'' AND NOT EXISTS(', 'IF p_method = ''deliveroo''' || guard || ' AND NOT EXISTS(');
  patched := replace(patched, 'IF p_method = ''justeat'' AND NOT EXISTS(', 'IF p_method = ''justeat''' || guard || ' AND NOT EXISTS(');
  IF length(patched) - length(definition) <> 2 * length(guard) THEN
    RAISE EXCEPTION 'record_cash_payment_v2: controllo delivery non trovato';
  END IF;
  EXECUTE patched;
END $$;