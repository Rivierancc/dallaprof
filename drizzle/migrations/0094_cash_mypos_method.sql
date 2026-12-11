ALTER TABLE public.cash_payments DROP CONSTRAINT cash_payments_method_check;
ALTER TABLE public.cash_payments ADD CONSTRAINT cash_payments_method_check CHECK (method IN ('contanti','carta','mypos','deliveroo','justeat'));
DO $$ DECLARE f record; definition text; BEGIN
FOR f IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('record_cash_payment','record_cash_payment_v2') LOOP
 definition := pg_get_functiondef(f.oid);
 definition := replace(definition, '''contanti'',''carta'',''deliveroo'',''justeat''', '''contanti'',''carta'',''mypos'',''deliveroo'',''justeat''');
 definition := replace(definition, 'CASE WHEN p_method = ''carta'' THEN ''card'' ELSE ''cash'' END', 'CASE WHEN p_method = ''mypos'' THEN ''mypos'' WHEN p_method = ''carta'' THEN ''card'' ELSE ''cash'' END');
 EXECUTE definition;
END LOOP;
END $$;