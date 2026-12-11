COMMENT ON FUNCTION public.invoice_next_number(integer,integer,integer,integer) IS 'Annual RF series: saved initial number only in initial year; subsequent years start at one; NULL blocks unconfigured venues.';
DO $$
BEGIN
 IF public.invoice_next_number(3,2026,2026,NULL) IS DISTINCT FROM 3 THEN RAISE EXCEPTION 'Initial number not preserved'; END IF;
 IF public.invoice_next_number(3,2026,2026,3) IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'Existing sequence not preserved'; END IF;
 IF public.invoice_next_number(15,2026,2026,15) IS DISTINCT FROM 16 THEN RAISE EXCEPTION 'Imported sequence not preserved'; END IF;
 IF public.invoice_next_number(15,2026,2027,NULL) IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'January did not reset to one'; END IF;
 IF public.invoice_next_number(15,2026,2027,1) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'New year does not continue'; END IF;
 IF public.invoice_next_number(15,2026,2029,NULL) IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'Skipped years did not reset'; END IF;
 IF public.invoice_next_number(NULL,NULL,2026,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Unconfigured venue not blocked'; END IF;
 IF public.invoice_next_number(1,NULL,2026,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Unconfirmed year not blocked'; END IF;
 IF public.invoice_next_number(0,2026,2026,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Zero not blocked'; END IF;
 IF public.invoice_next_number(3,2026,2025,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Unconfigured past year not blocked'; END IF;
 IF public.invoice_next_number(15,2026,2026,20) IS DISTINCT FROM 21 THEN RAISE EXCEPTION 'Sequence has a gap'; END IF;
 IF public.invoice_next_number(1,2026,2026,999999) IS DISTINCT FROM 1000000 THEN RAISE EXCEPTION 'Exhaustion not detectable'; END IF;
END; $$;