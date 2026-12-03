ALTER TABLE public.license
  ALTER COLUMN demo SET DEFAULT '{"badge": true, "orders": "real", "max_products": 6}'::jsonb;

CREATE OR REPLACE FUNCTION public.license_allows_orders()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE (public.license_state()->>'state')
    WHEN 'expired' THEN false
    WHEN 'demo' THEN COALESCE(public.license_state()->'demo'->>'orders', 'real') = 'real'
    ELSE true END
$$;
GRANT EXECUTE ON FUNCTION public.license_allows_orders() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.license_allows_orders_v(v uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE (public.license_state_v(v)->>'state')
    WHEN 'expired' THEN false
    WHEN 'demo' THEN COALESCE(public.license_state_v(v)->'demo'->>'orders', 'real') = 'real'
    ELSE true END
$$;
GRANT EXECUTE ON FUNCTION public.license_allows_orders_v(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_venue_with_starter_menu(
  p_slug text, p_name text, p_email text, p_pin_hash text,
  p_status text, p_plan text, p_expires_at date DEFAULT NULL::date, p_starter_menu boolean DEFAULT true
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
    jsonb_build_object('badge', true, 'orders', 'real', 'max_products',
      CASE WHEN p_starter_menu THEN jsonb_array_length(template.products) ELSE 6 END));
  INSERT INTO public.kiosk_banner (venue_id, offers_title, offers_title_tr, languages)
  VALUES (
    new_venue,
    'Menu in offerta',
    '{"EN":"Menu offers","FR":"Menus en offre","ES":"Menús en oferta","DE":"Menüangebote","AR":"عروض القوائم"}'::jsonb,
    '["EN","FR","ES","DE","AR"]'::jsonb
  );
  INSERT INTO public.staff_credentials (venue_id, pin_hash) VALUES (new_venue, p_pin_hash);
  IF NOT p_starter_menu THEN RETURN new_venue; END IF;

  FOR category_record IN SELECT value, ordinality FROM jsonb_array_elements(template.categories) WITH ORDINALITY LOOP
    INSERT INTO public.menu_categories (venue_id, slug, name, name_tr, position, strip)
    VALUES (
      new_venue,
      category_record.value->>'slug',
      category_record.value->>'name',
      coalesce(category_record.value->'name_tr', '{}'::jsonb),
      category_record.ordinality - 1,
      (category_record.value->>'strip')::integer
    )
    RETURNING id INTO category_id;
    FOR product_record IN SELECT value, ordinality FROM jsonb_array_elements(template.products) WITH ORDINALITY
      WHERE value->>'category' = category_record.value->>'slug' LOOP
      item := product_record.value;
      INSERT INTO public.menu_products (
        venue_id, category_id, name, price, description,
        description_en, description_fr, description_es, description_de, description_ar,
        position, ingredients, extras, choice_groups
      )
      VALUES (
        new_venue, category_id, item->>'name', (item->>'price')::numeric, item->>'description',
        coalesce(item->>'description_en', ''), coalesce(item->>'description_fr', ''),
        coalesce(item->>'description_es', ''), coalesce(item->>'description_de', ''),
        coalesce(item->>'description_ar', ''),
        product_record.ordinality - 1, item->'ingredients', coalesce(item->'extras', '[]'::jsonb),
        coalesce(item->'choice_groups', '[]'::jsonb)
      );
    END LOOP;
  END LOOP;

  INSERT INTO public.menu_ingredients (venue_id, name, name_en, name_fr, name_es, name_de, name_ar, price, position, grp)
  SELECT
    new_venue,
    i.name,
    coalesce(template.ingredients->i.name->>'EN', ''),
    coalesce(template.ingredients->i.name->>'FR', ''),
    coalesce(template.ingredients->i.name->>'ES', ''),
    coalesce(template.ingredients->i.name->>'DE', ''),
    coalesce(template.ingredients->i.name->>'AR', ''),
    max(i.price),
    row_number() OVER (ORDER BY i.name) - 1,
    'Ingredienti di prova'
  FROM (
    SELECT jsonb_array_elements_text(p.ingredients) AS name, 0::numeric AS price
    FROM public.menu_products p WHERE p.venue_id = new_venue
    UNION ALL
    SELECT e->>'name', (e->>'price')::numeric
    FROM public.menu_products p CROSS JOIN LATERAL jsonb_array_elements(p.extras) e
    WHERE p.venue_id = new_venue
    UNION ALL
    SELECT opt->>'name', (opt->>'price')::numeric
    FROM public.menu_products p
    CROSS JOIN LATERAL jsonb_array_elements(p.choice_groups) g
    CROSS JOIN LATERAL jsonb_array_elements(g->'options') opt
    WHERE p.venue_id = new_venue AND template.ingredients ? (opt->>'name')
  ) i GROUP BY i.name;
  RETURN new_venue;
END;
$fn$;
REVOKE ALL ON FUNCTION public.create_venue_with_starter_menu(text,text,text,text,text,text,date,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_venue_with_starter_menu(text,text,text,text,text,text,date,boolean) TO service_role;