CREATE TABLE public.cash_delivery_products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 category text NOT NULL,
 name text NOT NULL,
 description text NOT NULL DEFAULT '',
 price numeric(10,2) CHECK(price > 0),
 position integer NOT NULL DEFAULT 0,
 active boolean NOT NULL DEFAULT true,
 choice_groups jsonb NOT NULL DEFAULT '[]'::jsonb,
 UNIQUE(venue_id,category,name)
);
GRANT ALL ON public.cash_delivery_products TO service_role;
REVOKE ALL ON public.cash_delivery_products FROM anon, authenticated;
ALTER TABLE public.cash_delivery_products ENABLE ROW LEVEL SECURITY;
CREATE INDEX cash_delivery_products_venue_idx ON public.cash_delivery_products(venue_id,position);
INSERT INTO public.cash_delivery_products(venue_id,category,name,description,price,position,active)
SELECT '00000000-0000-0000-0000-000000000001'::uuid, category,name,description,price, row_number() OVER ()::integer,active FROM (VALUES
('Piadine','Piadina AC/DC','stracchino, crema di pomodori secchi BIO, prosciutto cotto',13.00,true),
('Piadine','Piadina Beatles','philadelphia, prosciutto cotto.',11.50,true),
('Piadine','Piadina Queen (piccante)','stracchino, salame, insalata, pomodoro, tabasco, olio EVO',14.50,true),
('Piadine','Piadina Guns N'' Roses','stracchino, gorgonzola, prosciutto cotto, insalata, pomodoro, olio EVO',15.00,true),
('Piadine','Piadina Metallica','arrosto di tacchino, insalata, pomodoro, scaglie di grana, glassa di aceto balsamico, olio EVO',15.00,true),
('Piadine','Piadina Nirvana','philadelphia, zucchine grigliate sott''olio, bresaola, glassa di aceto balsamico',16.00,true),
('Piadine','Piadina Led Zeppelin','crema di olive, pomodoro, prosciutto crudo, rucola, scaglie di grana, olio EVO',16.50,true),
('Piadine','Piadina Pink Floyd','porchetta, patate fritte, maionese, rucola, scaglie di grana, olio EVO',17.00,true),
('Piadine','Piadina Dire Straits','cotoletta di petto di pollo a pezzi, insalata, pomodoro, maionese, olio EVO',17.00,true),
('Panini con porchetta','Panino con porchetta','porchetta, crauti, salsa a scelta, olio EVO',14.00,true),
('Panini con porchetta','Panino MORANDI','porchetta, insalata, pomodoro, maionese, olio EVO',14.00,true),
('Panini con porchetta','Panino VASCO','porchetta, patate fritte, salsa a scelta, olio EVO',14.00,true),
('Panini con porchetta','Panino BATTISTI','porchetta, olio EVO',12.00,true),
('Panini con porchetta','Panino VANONI','porchetta, pecorino sardo, rucola, olio EVO',15.80,true),
('Panini con porchetta','Panino BATTIATO','porchetta, stracchino, olio EVO',13.00,true),
('Panini con porchetta','Panino DALLA','porchetta, crema di olive, pomodoro, insalata, olio EVO',13.00,true),
('Hamburger','Hamburger Picasso','Pane con semi di sesamo, hamburger di manzo, formaggio cheddar, maionese e ketchup',9.30,true),
('Hamburger','Hamburger Botticelli','Pane con semi di sesamo, hamburger di manzo, lattuga, pomodoro, formaggio cheddar, salsa al curry',11.40,true),
('Hamburger','Hamburger Giotto','Pane con semi di sesamo, hamburger di manzo, lardo al basilico, pomodoro, lattuga, formaggio cheddar, salsa barbecue',12.00,true),
('Hamburger','Hamburger Caravaggio','Pane con semi di sesamo, hamburger di manzo, scamorza, pomodoro, melanzane, maionese',11.00,true),
('Hamburger','Hamburger Leonardo','Pane con semi di sesamo, cotoletta di petto di pollo, insalata, pomodoro, maionese',12.00,true),
('Hamburger','Hamburger Matisse','pane con semi di sesamo, hamburger di manzo, formaggio cheddar, bacon, maionese, ketchup',11.00,true),
('Hamburger','Hamburger Van Gogh','pane con semi di sesamo, hamburger di manzo, lattuga, pomodoro, formaggio cheddar, bacon, salsa barbecue',12.00,true),
('Hot dog','Hot Dog MARCONI','Con salse a scelta',7.50,true),
('Hot dog','Hot Dog VOLTA','wurstel, crauti, salse a scelta',9.30,true),
('Hot dog','Hot Dog FARADAY','wurstel, formaggio cheddar, bacon, salse a scelta',10.80,true),
('Hot dog','Hot Dog Tesla','Wurstel, patate fritte, formaggio cheddar, salsa a scelta',12.00,true),
('Panini schiacciata','Schiacciata Manzoni','Prosciutto crudo, stracchino, crema di olive',11.50,true),
('Panini schiacciata','Schiacciata Ungaretti','Crema di carciofi, stracchino, salame',11.50,true),
('Panini schiacciata','Schiacciata Dante','Prosciutto cotto, maionese, pomodoro',7.80,true),
('Panini schiacciata','Schiacciata Pirandello','Pomodoro, crema di olive, bresaola, rucola, Grana',12.80,true),
('Panini schiacciata','Schiacciata Leopardi','Salame, scamorza, crema di pomodori secchi BIO',10.00,true),
('Panini schiacciata','Schiacciata Woolf','arrosto di tacchino, pomodoro, lattuga, salsa rosa',9.30,true),
('Panini schiacciata','Schiacciata Svevo','Melanzane sott''olio, mortadella',10.80,true),
('Panini schiacciata','Schiacciata Foscolo','Brie, funghi, speck',10.80,true),
('Panini schiacciata','Schiacciata Italiano (piccante)','Stracchino, salame, pomodoro fresco, insalata, tabasco',12.80,true),
('Panini schiacciata','Schiacciata Montale','Cotoletta di petto di pollo, pomodoro, insalata e maionese',13.50,true),
('Panini schiacciata','Schiacciata Verga','salame, pecorino sardo, zucchine grigliate sott''olio, glassa di aceto balsamico',13.50,true),
('Panini schiacciata','Schiacciata Moravia','uova strapazzate, bacon, salsa rosa, olio EVO',11.50,true),
('Panini schiacciata','Schiacciata Pasolini','pomodoro, mozzarella, origano, olio EVO',8.00,true),
('Panini schiacciata','Schiacciata Ariosto','stracchino, gorgonzola, lardo al basilico, miele',12.00,true),
('Panini schiacciata','Schiacciata Eco','pesto alla genovese BIO, stracchino, olio EVO',12.80,true),
('Panini schiacciata','Schiacciata Calvino','pomodoro, crema di olive, prosciutto crudo, rucola, grana, olio EVO',12.80,true),
('Toasts','Toast Tartaglia','Crema di carciofi, stracchino, scamorza, salame',10.30,true),
('Toasts','Toast Pitagora','Stracchino, prosciutto cotto',7.80,true),
('Toasts','Toast Euclide','Crema di pomodori secchi BIO, stracchino, prosciutto cotto',9.30,true),
('Toasts','Toast Einstein','Crema di olive, stracchino, pomodoro, bresaola, rucola e scaglie di Grana',11.50,true),
('Toasts','Toast Fibonacci','Crema di carciofi, stracchino, mortadella',10.30,true),
('Toasts','Toast Newton','crema di olive, stracchino, pomodoro, arrosto di tacchino',9.30,true),
('Toasts','Toast Eulero','Stracchino, arrosto di tacchino',7.80,true),
('Toasts','Toast Cartesio','stracchino, pecorino sardo, salame',10.30,true),
('Toasts','Toast Matematica','Stracchino, pomodoro fresco, prosciutto cotto, patate fritte, tabasco',11.50,true),
('Acqua e bibite','Acqua Calizzano Naturale 50cl','',1.70,true),
('Acqua e bibite','Acqua Calizzano Frizzante 50cl','Frizzante',1.70,true),
('Acqua e bibite','Estathé alla Pesca 33cl','In lattina',3.40,true),
('Acqua e bibite','Estathé al Limone 33cl','',3.40,true),
('Acqua e bibite','Coca-Cola 33cl','In lattina',3.40,true),
('Acqua e bibite','Coca-Cola Zero 33cl','In lattina',3.40,true),
('Acqua e bibite','Sprite 33cl','In lattina',3.40,true),
('Acqua e bibite','Chinotto 33cl','In lattina',3.40,true),
('Acqua e bibite','Schweppes 33 cl','',3.40,true),
('Acqua e bibite','Fanta 33 cl','',3.40,true),
('Crêpes salate','Crêpe Elementare','Stracchino, prosciutto cotto',8.50,true),
('Crêpes salate','Crêpe Asilo','Besciamella, crema di pomodori secchi BIO, arrosto di tacchino',9.90,true),
('Crêpes salate','Crêpe Nido','besciamella, stracchino, zucchine grigliate sott''olio, prosciutto cotto',9.90,true),
('Crêpes salate','Crêpe Media','Besciamella, crema di pomodori secchi BIO, prosciutto cotto',9.90,true),
('Crêpes salate','Crêpe Liceale','Stracchino, gorgonzola, scamorza, miele',10.70,true),
('Crêpes salate','Crêpe Tecnica','Besciamella, scamorza, funghi, salame',10.70,true),
('Crêpes salate','Crêpe Professionale','Gorgonzola, lardo al basilico, miele',10.70,true),
('Crêpes salate','Crêpe Università','Besciamella, stracchino e pesto Genovese BIO',10.70,true),
('Crêpes salate','Crêpe Infanzia','Stracchino, pecorino sardo, salame, miele',10.70,true),
('Crêpes salate','Crêpe Primaria','Stracchino, brie, speck, rucola, glassa di aceto balsamico',11.50,true),
('Crêpes salate','Crêpe Superiore','Stracchino, crema di olive, prosciutto crudo, rucola, scaglie di Grana',11.50,true),
('Crêpes salate','Crêpe Master piccante','Stracchino, salame, funghetti, gorgonzola, tabasco',12.00,true),
('Fritti','Patate fritte grandi','',6.00,true),
('Fritti','Patate fritte medie','',5.00,true),
('Pasta','Trofie alla crema di pomodori secchi BIO e Grana grattugiato','',9.80,true),
('Pasta','Trofie al pesto Genovese BIO e Grana grattugiato','',9.80,true),
('Pasta','Gnocchi alla crema di pomodori secchi BIO e Grana grattugiato','',9.80,true),
('Pasta','Gnocchi al pesto Genovese BIO e Grana grattugiato','',9.80,true),
('Pasta','Penne al sugo di pomodoro','',9.80,true),
('Pasta','Fusilli al sugo di pomodoro','',9.80,true),
('Pasta','Lasagne al ragù','lasagne con ragù di carne di manzo, besciamella, prosciutto cotto e formaggio grattugiato.',16.50,true),
('Secondi piatti','Cicerone','Cotoletta di petto di pollo con patatine fritte',13.00,true),
('Secondi piatti','Virgilio','Cotoletta di petto di pollo con insalata mista',13.00,true),
('Secondi piatti','Cesare','Hamburger di manzo con patatine fritte',12.50,true),
('Secondi piatti','Ovidio','Hamburger di manzo con insalata mista',12.50,true),
('Secondi piatti','Vaschetta di salumi misti affettati al momento','Prosciutto cotto, prosciutto crudo, mortadella, salame, lardo aromatizzato al basilico, speck',15.00,true),
('Insalate','Insalata Mozart','insalata, pomodoro, mais, mozzarelline, olio EVO, glassa di aceto balsamico',12.00,true),
('Insalate','Insalata Beethoven','pomodoro, olive in salamoia, feta greca, melanzane sott''olio, olio EVO, origano',13.00,true),
('Insalate','Insalata Chopin','pomodoro, olive in salamoia, mozzarelline, olio EVO, origano',13.00,true),
('Insalate','Insalata Bach','Insalata, rucola, pecorino sardo, olive in salamoia, olio EVO, glassa di aceto balsamico',14.00,true),
('Insalate','Insalata Wagner','insalata, pomodoro, carote, olive in salamoia, tonno sott''olio, olio EVO, glassa di aceto balsamico',16.50,true),
('Insalate','Insalata Shubert','strisce di cotoletta di petto di pollo, insalata, pomodoro, mais, olio EVO, glassa di aceto balsamico',16.50,true),
('Insalate','Insalata Vivaldi','bresaola, rucola, pomodoro fresco, scaglie di grana, olio EVO, glassa di aceto balsamico',18.00,true),
('Yogurts','Vaschetta di Yogurt Soft - 350gr','',12.50,true),
('Yogurts','Vaschetta di Yogurt Soft - 500gr','',17.00,true),
('Crêpes dolci','Crêpe alla nutella (Segretaria)','Nutella, zucchero a velo',6.50,true),
('Crêpes dolci','Crêpe alla marmellata (Preside)','Marmellata, zucchero a velo',8.00,true),
('Crêpes dolci','Crêpe Direttrice','Nutella, banana, zucchero a velo',9.00,true),
('Crêpes dolci','Crêpe Direttore','Cioccolato bianco e zucchero a velo',8.50,true),
('Crêpes dolci','Crêpe Coordinatrice','mela, zucchero, cannella, topping amaretto, zucchero a velo',9.30,true),
('Crêpes dolci','Crêpe Vicepreside','crema al pistacchio e zucchero a velo',9.30,true),
('Pancake','Pancake Luna','succo d''acero e zucchero a velo',9.30,true),
('Pancake','Pancake Marte','Marmellata o nutella e zucchero a velo',8.00,true),
('Pancake','Pancake Nettuno','Nutella, banana, zucchero a velo, codette colorate',9.40,true),
('Birra, vino, liquori','Ichnusa 33cl','',4.50,true),
('Birra, vino, liquori','Vino bianco fermo Chardonnay IGT - MarchesiAntinori/Tormaresca 37,5cl','',10.00,true),
('Birra, vino, liquori','Vino rosso fermo Chianti Castiglioni - Frescobaldi 37,5cl','',10.00,true),
('Birra, vino, liquori','Peroni rossa gran riserva 33cl','',6.50,true),
('Menù','Menu hamburger per 2 persone','Prezzo e composizione da confermare',NULL,false),
('Menù','Menu hamburger 1 persona','Prezzo e composizione da confermare',NULL,false),
('Panini semplici','Panino con nutella','',5.80,true),
('Panini semplici','Panino con mortadella','',6.50,true),
('Panini semplici','Panino con prosciutto cotto','',6.50,true),
('Panini semplici','Panino con salame','',6.50,true),
('Panini semplici','Panino con prosciutto crudo','',7.20,true),
('Panini semplici','Panino con gorgonzola','',7.20,true),
('Panini semplici','Panino con pesto genovese bio e stracchino','',7.20,true),
('Bubble tea','Bubble tea 450 ml Fragola','Fragola',6.00,true),
('Bubble tea','Bubble tea 450 ml Pesca','Pesca: prezzo da confermare',NULL,false),
('Bubble tea','Bubble tea 450 ml Pink Fruit','Pink Fruit',6.00,true),
('Bubble tea','Bubble tea 450 ml Tropical blue','Tropical blue: prezzo da confermare',NULL,false)
) AS seeds(category,name,description,price,active);
ALTER TABLE public.cash_payments DROP CONSTRAINT cash_payments_method_check;
ALTER TABLE public.cash_payments ADD CONSTRAINT cash_payments_method_check CHECK(method IN ('contanti','carta','deliveroo'));
CREATE OR REPLACE FUNCTION public.record_cash_payment(p_venue uuid, p_tab uuid, p_revision integer, p_method text, p_line_ids text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 t public.cash_tabs%ROWTYPE; v_amount numeric := 0; v_remaining numeric := 0; v_items jsonb := '[]'::jsonb; v_lines jsonb := '[]'::jsonb; v_line jsonb; v_id text; v_paid boolean; v_payment_id uuid; v_created timestamptz;
BEGIN
 IF p_method NOT IN ('contanti','carta','deliveroo') THEN RAISE EXCEPTION 'Metodo di pagamento non valido'; END IF;
 IF p_line_ids IS NULL OR cardinality(p_line_ids) = 0 THEN RAISE EXCEPTION 'Seleziona le righe da incassare'; END IF;
 SELECT * INTO t FROM public.cash_tabs WHERE id=p_tab AND venue_id=p_venue AND closed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conto non disponibile'; END IF;
 IF t.revision <> p_revision THEN RAISE EXCEPTION 'Conto modificato altrove'; END IF;
 FOR v_line IN SELECT * FROM jsonb_array_elements(t.items) LOOP
  v_id:=coalesce(v_line->>'id',''); v_paid:=CASE WHEN v_line->>'paid' IN ('true','false') THEN (v_line->>'paid')::boolean ELSE false END;
  IF NOT v_paid AND v_id=ANY(p_line_ids) THEN
   IF p_method='deliveroo' AND NOT EXISTS(SELECT 1 FROM public.cash_delivery_products WHERE id::text=v_line->>'productId' AND venue_id=p_venue) THEN RAISE EXCEPTION 'Pagamento Deliveroo solo per prodotti Deliveroo'; END IF;
   v_amount:=v_amount+round(coalesce((v_line->>'price')::numeric,0)*coalesce((v_line->>'qty')::numeric,0),2);
   v_items:=v_items||jsonb_set(v_line,'{paid}','true'::jsonb); v_lines:=v_lines||v_line;
  ELSE
   IF NOT v_paid THEN v_remaining:=v_remaining+round(coalesce((v_line->>'price')::numeric,0)*coalesce((v_line->>'qty')::numeric,0),2); END IF;
   v_items:=v_items||v_line;
  END IF;
 END LOOP;
 IF v_amount<=0 THEN RAISE EXCEPTION 'Nessuna riga da incassare'; END IF;
 UPDATE public.cash_tabs SET items=v_items,updated_at=now(),revision=revision+1 WHERE id=t.id;
 INSERT INTO public.cash_payments(venue_id,tab_id,amount,method) VALUES(p_venue,p_tab,v_amount,p_method) RETURNING id,created_at INTO v_payment_id,v_created;
 RETURN jsonb_build_object('amount',v_amount,'method',p_method,'revision',t.revision+1,'paymentId',v_payment_id,'createdAt',v_created,'remaining',v_remaining,'lines',v_lines);
END $$;
REVOKE ALL ON FUNCTION public.record_cash_payment(uuid,uuid,integer,text,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_cash_payment(uuid,uuid,integer,text,text[]) TO service_role;