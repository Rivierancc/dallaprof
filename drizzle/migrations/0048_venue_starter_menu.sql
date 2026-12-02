CREATE TABLE public.venue_menu_templates (
  code text PRIMARY KEY,
  categories jsonb NOT NULL,
  products jsonb NOT NULL
);
GRANT ALL ON public.venue_menu_templates TO service_role;
ALTER TABLE public.venue_menu_templates ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.venue_menu_templates IS 'Global service-role-only starter menu templates, copied into venue-owned menu rows at creation; never read directly by customer screens.';

INSERT INTO public.venue_menu_templates (code, categories, products) VALUES (
  'restaurant-fast-food',
  $json$[
    {"slug":"antipasti","name":"Antipasti","strip":1},
    {"slug":"primi-piatti","name":"Primi piatti","strip":1},
    {"slug":"secondi-piatti","name":"Secondi piatti","strip":2},
    {"slug":"pizze","name":"Pizze","strip":2},
    {"slug":"hamburger-panini","name":"Hamburger & Panini","strip":3},
    {"slug":"bevande-caffetteria","name":"Bevande & Caffetteria","strip":4}
  ]$json$::jsonb,
  $json$[
    {"category":"antipasti","name":"Tagliere Misto di Salumi e Formaggi","price":12,"ingredients":["Prosciutto crudo","Salame","Formaggi misti","Pane"],"description":"Prosciutto crudo, salame, formaggi misti, pane."},
    {"category":"antipasti","name":"Bruschette al Pomodoro Fresco e Basilico","price":5,"ingredients":["Pane","Pomodoro","Basilico","Olio extravergine"],"description":"Pane tostato, pomodoro fresco, basilico, olio extravergine."},
    {"category":"antipasti","name":"Frittini Misti della Casa","price":6,"ingredients":["Patatine","Anelli di cipolla","Mozzarelline"],"description":"Patatine, anelli di cipolla, mozzarelline fritte."},
    {"category":"primi-piatti","name":"Spaghetti alla Carbonara","price":10,"ingredients":["Spaghetti","Guanciale","Uovo","Pecorino","Pepe"],"description":"Spaghetti, guanciale, uovo, pecorino, pepe."},
    {"category":"primi-piatti","name":"Tagliatelle al Ragù Tradizionale","price":9.5,"ingredients":["Tagliatelle","Ragù di carne","Grana"],"description":"Tagliatelle, ragù di carne, grana."},
    {"category":"primi-piatti","name":"Penne all'Arrabbiata","price":8,"ingredients":["Penne","Pomodoro","Peperoncino","Aglio","Prezzemolo"],"description":"Penne, pomodoro, peperoncino, aglio, prezzemolo."},
    {"category":"primi-piatti","name":"Gnocchi ai Quattro Formaggi","price":9,"ingredients":["Gnocchi","Gorgonzola","Fontina","Grana","Mozzarella"],"description":"Gnocchi, gorgonzola, fontina, grana, mozzarella."},
    {"category":"secondi-piatti","name":"Tagliata di Manzo con Rucola e Grana","price":16,"ingredients":["Manzo","Rucola","Grana","Olio extravergine"],"description":"Tagliata di manzo, rucola, scaglie di grana, olio extravergine."},
    {"category":"secondi-piatti","name":"Cotoletta alla Milanese con Patatine","price":11,"ingredients":["Cotoletta","Patatine","Limone"],"description":"Cotoletta impanata, patatine fritte, limone."},
    {"category":"secondi-piatti","name":"Grigliata Mista di Carne","price":15,"ingredients":["Manzo","Pollo","Salsiccia","Rosmarino"],"description":"Manzo, pollo, salsiccia, rosmarino."},
    {"category":"pizze","name":"Pizza Margherita","price":6,"ingredients":["Impasto pizza","Pomodoro","Mozzarella","Basilico"],"description":"Pomodoro, mozzarella, basilico.","extras":[{"name":"Mozzarella","price":1},{"name":"Funghi","price":1},{"name":"Prosciutto cotto","price":1.5}]},
    {"category":"pizze","name":"Pizza Diavola","price":7.5,"ingredients":["Impasto pizza","Pomodoro","Mozzarella","Salame piccante"],"description":"Pomodoro, mozzarella, salame piccante.","extras":[{"name":"Mozzarella","price":1},{"name":"Funghi","price":1}]},
    {"category":"pizze","name":"Pizza Capricciosa","price":8.5,"ingredients":["Impasto pizza","Pomodoro","Mozzarella","Prosciutto cotto","Funghi","Carciofi","Olive"],"description":"Pomodoro, mozzarella, prosciutto cotto, funghi, carciofi, olive.","extras":[{"name":"Mozzarella","price":1},{"name":"Salame piccante","price":1.5}]},
    {"category":"pizze","name":"Focaccia Semplice con Rosmarino","price":4,"ingredients":["Impasto pizza","Rosmarino","Olio extravergine","Sale"],"description":"Focaccia, rosmarino, olio extravergine, sale."},
    {"category":"hamburger-panini","name":"Classic Burger","price":7,"ingredients":["Pane bun","Hamburger di manzo","Lattuga","Pomodoro","Salsa burger"],"description":"Manzo, insalata, pomodoro, salsa burger.","extras":[{"name":"Cheddar","price":1},{"name":"Bacon","price":1.5},{"name":"Cipolla caramellata","price":1}]},
    {"category":"hamburger-panini","name":"Bacon Cheeseburger","price":8.5,"ingredients":["Pane bun","Hamburger di manzo","Cheddar","Bacon","Cipolla caramellata"],"description":"Manzo, cheddar, bacon croccante, cipolla caramellata.","extras":[{"name":"Cheddar","price":1},{"name":"Bacon","price":1.5}]},
    {"category":"hamburger-panini","name":"Crispy Chicken Burger","price":7.5,"ingredients":["Pane bun","Pollo croccante","Maionese","Lattuga"],"description":"Pollo croccante, maionese, lattuga.","extras":[{"name":"Cheddar","price":1},{"name":"Bacon","price":1.5}]},
    {"category":"bevande-caffetteria","name":"Acqua Naturale o Frizzante 50cl","price":1.5,"ingredients":[],"description":"Bottiglietta da 50 cl, naturale o frizzante a scelta.","choice_groups":[{"name":"Tipo di acqua","min":1,"max":1,"options":[{"name":"Naturale","price":0},{"name":"Frizzante","price":0}]}]},
    {"category":"bevande-caffetteria","name":"Bibita in lattina","price":3,"ingredients":[],"description":"Coca-Cola o Fanta in lattina a scelta.","choice_groups":[{"name":"Bibita","min":1,"max":1,"options":[{"name":"Coca-Cola","price":0},{"name":"Fanta","price":0}]}]},
    {"category":"bevande-caffetteria","name":"Birra alla Spina Bionda Media","price":4.5,"ingredients":[],"description":"Birra bionda alla spina, formato medio."},
    {"category":"bevande-caffetteria","name":"Caffè Espresso","price":1.2,"ingredients":[],"description":"Caffè espresso."}
  ]$json$::jsonb
);

CREATE FUNCTION public.create_venue_with_starter_menu(
  p_slug text, p_name text, p_email text, p_pin_hash text,
  p_status text, p_plan text, p_expires_at date, p_starter_menu boolean DEFAULT true
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public
AS $fn$
DECLARE
  new_venue uuid;
  template public.venue_menu_templates%ROWTYPE;
  category_record record;
  product_record record;
  category_id uuid;
  item jsonb;
BEGIN
  IF p_starter_menu THEN
    SELECT * INTO STRICT template FROM public.venue_menu_templates WHERE code = 'restaurant-fast-food';
  END IF;
  INSERT INTO public.venues (slug, name) VALUES (p_slug, p_name) RETURNING id INTO new_venue;
  INSERT INTO public.license (venue_id, business_name, owner_email, status, plan, expires_at, demo)
  VALUES (new_venue, p_name, p_email, p_status, p_plan, p_expires_at,
    jsonb_build_object('badge', true, 'orders', 'simulate', 'max_products',
      CASE WHEN p_starter_menu THEN jsonb_array_length(template.products) ELSE 6 END));
  INSERT INTO public.kiosk_banner (venue_id, offers_title) VALUES (new_venue, 'Menu in offerta');
  INSERT INTO public.staff_credentials (venue_id, pin_hash) VALUES (new_venue, p_pin_hash);
  IF NOT p_starter_menu THEN RETURN new_venue; END IF;

  FOR category_record IN SELECT value, ordinality FROM jsonb_array_elements(template.categories) WITH ORDINALITY LOOP
    INSERT INTO public.menu_categories (venue_id, slug, name, position, strip)
    VALUES (new_venue, category_record.value->>'slug', category_record.value->>'name', category_record.ordinality - 1,
      (category_record.value->>'strip')::integer)
    RETURNING id INTO category_id;
    FOR product_record IN SELECT value, ordinality FROM jsonb_array_elements(template.products) WITH ORDINALITY
      WHERE value->>'category' = category_record.value->>'slug' LOOP
      item := product_record.value;
      INSERT INTO public.menu_products (venue_id, category_id, name, price, description, position, ingredients, extras, choice_groups)
      VALUES (new_venue, category_id, item->>'name', (item->>'price')::numeric, item->>'description',
        product_record.ordinality - 1, item->'ingredients', coalesce(item->'extras', '[]'::jsonb),
        coalesce(item->'choice_groups', '[]'::jsonb));
    END LOOP;
  END LOOP;

  INSERT INTO public.menu_ingredients (venue_id, name, price, position, grp)
  SELECT new_venue, name, max(price), row_number() OVER (ORDER BY name) - 1, 'Ingredienti di prova'
  FROM (
    SELECT jsonb_array_elements_text(p.ingredients) AS name, 0::numeric AS price
    FROM public.menu_products p WHERE p.venue_id = new_venue
    UNION ALL
    SELECT e->>'name', (e->>'price')::numeric
    FROM public.menu_products p CROSS JOIN LATERAL jsonb_array_elements(p.extras) e
    WHERE p.venue_id = new_venue
  ) ingredients GROUP BY name;
  RETURN new_venue;
END;
$fn$;
REVOKE ALL ON FUNCTION public.create_venue_with_starter_menu(text,text,text,text,text,text,date,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_venue_with_starter_menu(text,text,text,text,text,text,date,boolean) TO service_role;

-- Exercise the atomic creation with temporary rows, rolled back by the nested exception.
DO $test$
DECLARE v uuid; empty_v uuid; second_v uuid; n integer;
BEGIN
  BEGIN
    v := public.create_venue_with_starter_menu('starter-test-' || gen_random_uuid(), 'Test', 'test@example.invalid', 'test-hash', 'demo', 'prova', NULL, true);
    SELECT count(*) INTO n FROM public.menu_categories WHERE venue_id = v;
    IF n <> 6 THEN RAISE EXCEPTION 'Expected 6 categories, got %', n; END IF;
    SELECT count(*) INTO n FROM public.menu_products WHERE venue_id = v;
    IF n <> 21 THEN RAISE EXCEPTION 'Expected 21 products, got %', n; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.menu_products WHERE venue_id = v AND name = 'Caffè Espresso' AND price = 1.20) THEN RAISE EXCEPTION 'Coffee price mismatch'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.license WHERE venue_id = v AND (demo->>'max_products')::integer = 21 AND demo->>'orders' = 'simulate') THEN RAISE EXCEPTION 'Demo rules mismatch'; END IF;
    IF EXISTS (SELECT 1 FROM public.menu_products p JOIN public.menu_categories c ON c.id = p.category_id WHERE p.venue_id = v AND c.venue_id <> v) THEN RAISE EXCEPTION 'Category isolation failed'; END IF;
    empty_v := public.create_venue_with_starter_menu('empty-test-' || gen_random_uuid(), 'Test empty', 'test@example.invalid', 'test-hash', 'demo', 'prova', NULL, false);
    IF EXISTS (SELECT 1 FROM public.menu_products WHERE venue_id = empty_v) OR EXISTS (SELECT 1 FROM public.menu_categories WHERE venue_id = empty_v) OR EXISTS (SELECT 1 FROM public.menu_ingredients WHERE venue_id = empty_v) THEN RAISE EXCEPTION 'Empty venue has menu rows'; END IF;
    second_v := public.create_venue_with_starter_menu('second-test-' || gen_random_uuid(), 'Test second', 'test@example.invalid', 'test-hash', 'demo', 'prova', NULL, true);
    UPDATE public.menu_products SET price = 99 WHERE venue_id = v AND name = 'Caffè Espresso';
    IF NOT EXISTS (SELECT 1 FROM public.menu_products WHERE venue_id = second_v AND name = 'Caffè Espresso' AND price = 1.20) THEN RAISE EXCEPTION 'Independent prices failed'; END IF;
    RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'starter tests passed; discard test rows';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
END;
$test$;