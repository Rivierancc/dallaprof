DO $do$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.create_venue_with_starter_menu(text,text,text,text,text,text,date,boolean)'::regprocedure) INTO definition;
  definition := replace(definition, 'p_expires_at date,', 'p_expires_at date DEFAULT NULL::date,');
  EXECUTE definition;
END;
$do$;