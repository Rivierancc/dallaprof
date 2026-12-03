ALTER TABLE public.cash_delivery_products
  ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'deliveroo' CHECK (platform IN ('deliveroo','justeat'));
ALTER TABLE public.cash_delivery_products DROP CONSTRAINT IF EXISTS cash_delivery_products_venue_id_category_name_key;
ALTER TABLE public.cash_delivery_products ADD CONSTRAINT cash_delivery_products_venue_platform_cat_name_key UNIQUE(venue_id, platform, category, name);
CREATE INDEX IF NOT EXISTS cash_delivery_products_platform_idx ON public.cash_delivery_products(venue_id, platform, position);

ALTER TABLE public.cash_tabs
  ADD COLUMN IF NOT EXISTS discount_type text NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none','percent','amount')),
  ADD COLUMN IF NOT EXISTS discount_value numeric(10,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0 AND discount_value < 100000),
  ADD COLUMN IF NOT EXISTS fee numeric(10,2) NOT NULL DEFAULT 0 CHECK (fee >= 0 AND fee < 10000);

ALTER TABLE public.cash_payments DROP CONSTRAINT IF EXISTS cash_payments_method_check;
ALTER TABLE public.cash_payments ADD CONSTRAINT cash_payments_method_check CHECK (method IN ('contanti','carta','deliveroo','justeat'));

CREATE OR REPLACE FUNCTION public.record_cash_payment(p_venue uuid, p_tab uuid, p_revision integer, p_method text, p_line_ids text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 t public.cash_tabs%ROWTYPE;
 v_subtotal numeric := 0;
 v_discount numeric := 0;
 v_fee numeric := 0;
 v_amount numeric := 0;
 v_remaining numeric := 0;
 v_items jsonb := '[]'::jsonb;
 v_lines jsonb := '[]'::jsonb;
 v_line jsonb;
 v_id text;
 v_paid boolean;
 v_payment_id uuid;
 v_created timestamptz;
BEGIN
 IF p_method NOT IN ('contanti','carta','deliveroo','justeat') THEN RAISE EXCEPTION 'Metodo di pagamento non valido'; END IF;
 IF p_line_ids IS NULL OR cardinality(p_line_ids) = 0 THEN RAISE EXCEPTION 'Seleziona le righe da incassare'; END IF;
 SELECT * INTO t FROM public.cash_tabs WHERE id=p_tab AND venue_id=p_venue AND closed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conto non disponibile'; END IF;
 IF t.revision <> p_revision THEN RAISE EXCEPTION 'Conto modificato altrove'; END IF;
 FOR v_line IN SELECT * FROM jsonb_array_elements(t.items) LOOP
  v_id:=coalesce(v_line->>'id','');
  v_paid:=CASE WHEN v_line->>'paid' IN ('true','false') THEN (v_line->>'paid')::boolean ELSE false END;
  IF NOT v_paid AND v_id=ANY(p_line_ids) THEN
   IF p_method='deliveroo' AND NOT EXISTS(SELECT 1 FROM public.cash_delivery_products WHERE id::text=v_line->>'productId' AND venue_id=p_venue AND platform='deliveroo') THEN
    RAISE EXCEPTION 'Pagamento Deliveroo solo per prodotti Deliveroo';
   END IF;
   IF p_method='justeat' AND NOT EXISTS(SELECT 1 FROM public.cash_delivery_products WHERE id::text=v_line->>'productId' AND venue_id=p_venue AND platform='justeat') THEN
    RAISE EXCEPTION 'Pagamento Just Eat solo per prodotti Just Eat';
   END IF;
   v_subtotal:=v_subtotal+round(coalesce((v_line->>'price')::numeric,0)*coalesce((v_line->>'qty')::numeric,0),2);
   v_items:=v_items||jsonb_set(v_line,'{paid}','true'::jsonb);
   v_lines:=v_lines||v_line;
  ELSE
   IF NOT v_paid THEN v_remaining:=v_remaining+round(coalesce((v_line->>'price')::numeric,0)*coalesce((v_line->>'qty')::numeric,0),2); END IF;
   v_items:=v_items||v_line;
  END IF;
 END LOOP;
 IF v_subtotal<=0 THEN RAISE EXCEPTION 'Nessuna riga da incassare'; END IF;
 IF t.discount_type='percent' THEN
  v_discount:=round(v_subtotal*least(100,greatest(0,coalesce(t.discount_value,0)))/100.0,2);
 ELSIF t.discount_type='amount' AND v_remaining=0 THEN
  v_discount:=least(v_subtotal,greatest(0,coalesce(t.discount_value,0)));
 END IF;
 IF p_method='justeat' AND v_remaining=0 THEN
  v_fee:=greatest(0,coalesce(t.fee,0));
 END IF;
 v_amount:=greatest(0,v_subtotal-v_discount)+v_fee;
 IF v_amount<=0 THEN RAISE EXCEPTION 'Importo da incassare non valido'; END IF;
 UPDATE public.cash_tabs SET items=v_items,updated_at=now(),revision=revision+1 WHERE id=t.id;
 INSERT INTO public.cash_payments(venue_id,tab_id,amount,method) VALUES(p_venue,p_tab,v_amount,p_method) RETURNING id,created_at INTO v_payment_id,v_created;
 RETURN jsonb_build_object(
  'amount',v_amount,'subtotal',v_subtotal,'discount',v_discount,'fee',v_fee,
  'method',p_method,'revision',t.revision+1,'paymentId',v_payment_id,'createdAt',v_created,'remaining',v_remaining,'lines',v_lines
 );
END $$;
REVOKE ALL ON FUNCTION public.record_cash_payment(uuid,uuid,integer,text,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_cash_payment(uuid,uuid,integer,text,text[]) TO service_role;

INSERT INTO public.cash_delivery_products(venue_id,platform,category,name,description,price,position,active)
SELECT '00000000-0000-0000-0000-000000000001'::uuid,'justeat',category,name,description,price,row_number() OVER ()::integer,active FROM (VALUES
('Piadine','Piadina Beatles','Philadelphiia, prosciutto cotto',11.50,true),
('Piadine','Piadina Ac/Dc','Stracchino, crema di pomodori secchi bio, prosciutto cotto',13.00,true),
('Piadine','Piadina Queen (piccante)','Stracchino, salame, insalata, pomodoro, tabasco, olio evo',14.50,true),
('Piadine','Piadina Guns N'' Roses','Stracchino, gorgonzola, prosciutto cotto, insalata, pomodoro, olio evo',15.00,true),
('Piadine','Piadina Metallica','Arrosto di tacchino, insalata, pomodoro, scaglie di grana, glassa di aceto balsamico, olio evo',15.00,true),
('Piadine','Piadina Nirvana','Philadelphia, zucchine grigliate sotto''olio, bresaola, glassa di aceto balsamico',16.00,true),
('Piadine','Piadina Led Zeppelin','Crema di olive, pomodoro, prosciutto crudo, rucola, scaglie di grana, olio evo',16.50,true),
('Piadine','Piadina Pink Floyd','Porchetta, patate fritte, maionese, rucola, scaglie di grana, olio evo',17.00,true),
('Piadine','Piadina Dire Straits','Cotoletta di petto di pollo a pezzi, insalata, pomodoro, maionese, olio evo',17.00,true),
('Hamburger','Hamburger Picasso','pane con semi di sesamo, hamburger di manzo, formaggio cheddar, maionese e ketchup',9.30,true),
('Hamburger','Hamburger Leonardo','pane con semi di sesamo, cotoletta di petto di pollo, insalata, pomodoro e maionese',12.00,true),
('Hamburger','Hamburger Botticelli','pane con semi di sesamo, hamburger di manzo, lattuga, pomodoro, formaggio cheddar e salsa al curry',11.40,true),
('Hamburger','Hamburger Giotto','Pane con semi di sesamo, hamburger di manzo, lardo al basilico, pomodoro, lattuga, formaggio cheddar e salsa barbecue',12.00,true),
('Hamburger','Hamburger Caravaggio','Pane con semi di sesamo, hamburger di manzo, scamorza, pomodoro, melanzane e maionese',11.00,true),
('Hamburger','Hamburger Matisse','Pane con semi di sesamo, hamburger di manzo, formaggio cheddar, bacon, maionese, ketchup',11.00,true),
('Hamburger','Hamburger Van Gogh','Pane con semi di sesamo, hamburger di manzo, lattuga, pomodoro, formaggio cheddar, bacon, salsa barbecue',12.00,true),
('Panini con porchetta','Panino Battisti con porchetta, olio evo','Panino con porchetta, olio evo',12.00,true),
('Panini con porchetta','Panino Battiato con porchetta, stracchino, olio evo','Porchetta, stracchino, olio evo',13.00,true),
('Panini con porchetta','Panino Dalla con porchetta, crema di olive, pomodoro, insalata, olio Evo','Porchetta, crema di olive, pomodoro, insalata, olio Evo',13.00,true),
('Panini con porchetta','Panino Morandi con porchetta, insalata, pomodoro, maionese','Panino con porchetta, insalata, pomodoro, maionese',14.00,true),
('Panini con porchetta','Panino con porchetta, crauti, senape','',14.00,true),
('Panini con porchetta','Panino Vasco con porchetta, patate fritte, salsa a scelta','Panino con porchetta, patate fritte, salsa a scelta',14.00,true),
('Panini con porchetta','Panino Vanoni, con porchetta, pecorino sardo, rucola, olio evo','Porchetta, pecorino sardo, rucola, olio evo',15.80,true),
('Toast','Toast Tartaglia','crema di carciofi, stracchino, scamorza e salame',10.30,true),
('Toast','Toast Fibonacci','crema di carciofi, stracchino e mortadella',10.30,true),
('Toast','Toast Pitagora','stracchino e prosciutto cotto',7.80,true),
('Toast','Toast Einstein','crema di olive, stracchino, pomodoro, bresaola, rucola e scaglie di Grana',11.50,true),
('Toast','Toast Euclide','crema di pomodori secchi BIO, stracchino e prosciutto cotto',9.30,true),
('Toast','Toast Newton','crema di olive, stracchino, pomodoro e arrosto di tacchino',9.30,true),
('Toast','Toast Eulero','Stracchino, Arrosto di tacchino',7.80,true),
('Toast','Toast Cartesio','Con stracchino, pecorino sardo , salame',10.30,true),
('Toast','Toast Matematica','Pomodoro fresco, stracchino, prosciutto cotto, patate fritte, tabasco',10.30,true),
('Schiacciate','Schiacciata Dante','prosciutto cotto, maionese e pomodoro',7.80,true),
('Schiacciate','Schiacciata Woolf','arrosto di tacchino, pomodoro, lattuga e salsa rosa',9.30,true),
('Schiacciate','Schiacciata Leopardi','salame, scamorza e crema di pomodori secchi Bio',10.00,true),
('Schiacciate','Schiacciata Foscolo','brie, funghi e speck',10.80,true),
('Schiacciate','Schiacciata Svevo','melanzane sott''olio e mortadella',10.80,true),
('Schiacciate','Schiacciata Manzoni','prosciutto crudo, stracchino e crema di olive',11.50,true),
('Schiacciate','Schiacciata Ungaretti','crema di carciofi, stracchino e salame',11.50,true),
('Schiacciate','Schiacciata Italiano','stracchino, salame, pomodoro fresco, insalata e tabasco · Piccante',12.80,true),
('Schiacciate','Schiacciata Pirandello','pomodoro, crema di olive, bresaola, rucola e grana',12.80,true),
('Schiacciate','Schiacciata Montale','cotoletta di petto di pollo, pomodoro, insalata e maionese',13.50,true),
('Schiacciate','Schiacciata Verga','Salame, pecorino sardo, zucchine grigliate sott''olio, glassa di aceto balsamico',13.50,true),
('Schiacciate','Schiacciata Moravia','Uova strapazzate, bacon, salsa rosa, olio evo',11.50,true),
('Schiacciate','Schiacciata Pasolini','Pomodoro, mozzarella, origano, olio evo',8.00,true),
('Schiacciate','Schiacciata Ariosto','Stracchino, gorgonzola, lardo al basilico, miele',12.00,true),
('Schiacciate','Schiacciata Eco','Pesto alla genovese Bio, stracchino, olio evo · Vegetariano',12.80,true),
('Schiacciate','Schiacciata Calvino','Pomodoro, crema di olive, prosciutto crudo, rucola, grana, olio evo',12.80,true),
('Hot dog','Hot Dog Marconi','con salse a scelta',7.50,true),
('Hot dog','Hot dog Volta con crauti e salsa a scelta','',9.30,true),
('Hot dog','Hot dog Faraday con formaggio cheddar, bacon, salsa ascelta','',10.80,true),
('Hot dog','Hot dog Tesla con patate fritte, formaggio cheddar, salsa a scelta','',12.00,true),
('Fritti','Patate Fritte','',5.00,true),
('Panini semplici','Panino con Nutella','',5.80,true),
('Panini semplici','Panino con Prosciutto Cotto','',6.50,true),
('Panini semplici','Panino con Salame','',6.50,true),
('Panini semplici','Panino con Mortadella','',6.50,true),
('Panini semplici','Panino con arrosto di tacchino','',6.50,true),
('Panini semplici','Panino con Gorgonzola','',7.20,true),
('Panini semplici','Panino con Prosciutto Crudo','',7.20,true),
('Panini semplici','Panino con speck','',7.20,true),
('Panini semplici','Panino con Pesto Genovese Bio e Stracchino','',7.20,true),
('Crêpes Salate','Crêpe Elementare','stracchino e prosciutto cotto',8.50,true),
('Crêpes Salate','Crêpe Media','besciamella, crema di pomodori secchi Bio e prosciutto cotto',9.90,true),
('Crêpes Salate','Crêpe Asilo','Besciamella, crema di pomodori secchi bio e arrosto di tacchino',9.90,true),
('Crêpes Salate','Crèpe Nido','Besciamella, stracchino, zucchine grigliate sott''olio, prosciutto cotto',9.90,true),
('Crêpes Salate','Crêpe Professionale','gorgonzola, lardo al basilico e miele',10.70,true),
('Crêpes Salate','Crêpe Universitá','besciamella, stracchino e pesto Genovese Bio',10.70,true),
('Crêpes Salate','Crêpe Liceale','stracchino, gorgonzola, scamorza e miele',10.70,true),
('Crêpes Salate','Crêpe Tecnica','besciamella, scamorza, funghi e salame',10.70,true),
('Crêpes Salate','Crêpe Infanzia','Stracchino, pecorino sardo, salame, miele',10.70,true),
('Crêpes Salate','Crêpe Primaria','Stracchino, brie, speck, rucola glassa di aceto balsamico',11.50,true),
('Crêpes Salate','Crêpe Superiore','stracchino, crema di olive, prosciutto crudo, rucola e scaglie di Grana',11.50,true),
('Crêpes Salate','Crêpe Master piccante','Stracchino, salame, funghetti, gorgonzola , tabasco',12.00,true),
('Bevande','Acqua Calizzano Naturale 50cl','',1.70,true),
('Bevande','Acqua Calizzano Frizzante 50cl','',1.70,true),
('Bevande','Coca-Cola Original Taste Can 33 cl','',3.40,true),
('Bevande','Coca-Cola Zero Zuccheri 330 ml','',3.40,true),
('Bevande','Sprite Can Sleek 33 cl','Bevanda analcolica. Gusto lemon-lime · Senza aggiunta di conservanti - con aromi naturali',3.40,true),
('Bevande','Fanta Original Sleek 33 cl','Bevanda analcolica. Prodotta in Italia · Senza coloranti - Con aromi naturali · Senza aggiunta di conservanti',3.40,true),
('Bevande','Estathé al Limone 33cl','',3.40,true),
('Bevande','Estathé alla Pesca 33cl','',3.40,true),
('Bevande','Chinotto 33cl','',3.40,true),
('Bevande','Schweppes 33cl','',3.40,true),
('Bevande','Bubble Tea Fragola','Fragola',6.00,true),
('Bevande','Bubble Tea Pesca','Pesca',6.00,true),
('Bevande','Bubble Tea Pink Fruit','Pink Fruit',6.00,true),
('Bevande','Bubble Tea Tropical Blue','Tropical Blue',6.00,true),
('Bevande','Ichnusa 33cl','',4.50,true),
('Bevande','Peroni Rossa Gran Riserva 33cl','',5.50,true),
('Bevande','Vino bianco fermo Chardonnay Igt - Marchesi Antinori / Tormaresca 37.5 cl 37.5cl','',10.00,true),
('Bevande','Vino rosso fermo Chianti Castiglioni - Frescobaldi 37.5cl','',10.00,true),
('Primi','Trofie al Pesto Genovese Bio e Grana Grattugiato','',9.80,true),
('Primi','Gnocchi al Pesto Genovese Bio e Grana Grattugiato','',9.80,true),
('Primi','Trofie alla Crema di Pomodori Secchi Bio e Grana Grattugiato','',9.80,true),
('Primi','Gnocchi alla Crema di Pomodori Secchi Bio e Grana Grattugiato','',9.80,true),
('Primi','Fusilli al Sugo di Pomodoro','',9.80,true),
('Primi','Penne al Sugo di Pomodoro','',9.80,true),
('Primi','Lasagne al forno','Lasagne con ragù di carne di manzo, besciamella, prosciutto cotto e formaggio grattugiato',16.50,true),
('Secondi','Cicerone','cotoletta di petto di pollo con patatine fritte',12.00,true),
('Secondi','Virgilio','cotoletta di petto di pollo con insalata mista',12.00,true),
('Secondi','Vaschetta di salumi misti affettati al momento','Prosciutto cotto, prosciutto crudo, mortadella, salame, lardo aromatizzato al basilico, speck',15.00,true),
('Secondi','Cesare','Hamburger di manzo con patatine fritte',12.50,true),
('Secondi','Ovidio','Hamburger di manzo con insalata mista',11.50,true),
('Insalate','Insalata Mozart','insalata, pomodoro, mais, mozzarelline, olio extravergine d''oliva e glassa di aceto balsamico',12.00,true),
('Insalate','Insalata Chopin','pomodoro, olive in salamoia, mozzarelline, olio extravergine d''oliva e origano',13.00,true),
('Insalate','Insalata Beethoven','pomodoro, olive in salamoia, feta greca, melanzane sott''olio, olio extravergine d''oliva e origano',13.00,true),
('Insalate','Insalata Bach','Insalata, rucola, pecorino sardo, olive in salamoia, olio evo, glassa di aceto balsamico',14.00,true),
('Insalate','Insalata Wagner','insalata, pomodoro, carote, olive in salamoia, tonno sott''olio, olio extravergine d''oliva e glassa di aceto balsamico',16.50,true),
('Insalate','Insalata Shubert','strisce di cotoletta di petto di pollo, insalata, pomodoro, mais, olio extravergine d''oliva e glassa di aceto balsamico',16.50,true),
('Insalate','Insalata Vivaldi','Bresaola, rucola, pomodoro fresco, scaglie di grana, olio evo, glassa di aceto balsamico',18.00,true),
('Pancake','Pancake Luna','succo d''acero e zucchero a velo',9.30,true),
('Pancake','Pancake Marte con Nutella o marmellata e zucchero a velo','Nutella o pistacchio o marmellata e zucchero a velo',8.00,true),
('Crêpes Dolci','Crêpe Segretaria','nutella e zucchero a velo',6.50,true),
('Crêpes Dolci','Crêpe Preside','marmellata e zucchero a velo',8.00,true),
('Crêpes Dolci','Crêpe Direttrice','nutella, banana e zucchero a velo',9.00,true),
('Crêpes Dolci','Crepe direttore','Cioccolato bianco e zucchero a velo',8.50,true),
('Crêpes Dolci','Crêpe Coordinatrice','Mela, zucchero, cannella, topping amaretto, zucchero a velo',9.30,true),
('Crêpes Dolci','Crêpe Vicepreside','Crema al pistacchio e zucchero a velo',9.30,true),
('Vaschette Yogurt','Vaschetta di Yogurt Soft','',12.50,true)
) AS seeds(category,name,description,price,active)
ON CONFLICT (venue_id, platform, category, name) DO NOTHING;