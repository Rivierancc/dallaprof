ALTER TABLE public.venue_menu_templates
  ADD COLUMN IF NOT EXISTS ingredients jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.venue_menu_templates
SET
  categories = $json$[
    {"slug":"antipasti","name":"Antipasti","strip":1,"name_tr":{"EN":"Starters","FR":"Entrées","ES":"Entrantes","DE":"Vorspeisen","AR":"مقبلات"}},
    {"slug":"primi-piatti","name":"Primi piatti","strip":1,"name_tr":{"EN":"First Courses","FR":"Premiers plats","ES":"Primeros platos","DE":"Erste Gänge","AR":"أطباق أولى"}},
    {"slug":"secondi-piatti","name":"Secondi piatti","strip":2,"name_tr":{"EN":"Main Courses","FR":"Plats principaux","ES":"Segundos platos","DE":"Hauptgerichte","AR":"أطباق رئيسية"}},
    {"slug":"pizze","name":"Pizze","strip":2,"name_tr":{"EN":"Pizzas","FR":"Pizzas","ES":"Pizzas","DE":"Pizzen","AR":"بيتزا"}},
    {"slug":"hamburger-panini","name":"Hamburger & Panini","strip":3,"name_tr":{"EN":"Burgers & Sandwiches","FR":"Burgers & Sandwichs","ES":"Hamburguesas y Bocadillos","DE":"Burger & Sandwiches","AR":"برجر وسندويشات"}},
    {"slug":"bevande-caffetteria","name":"Bevande & Caffetteria","strip":4,"name_tr":{"EN":"Drinks & Coffee","FR":"Boissons & Café","ES":"Bebidas y Cafetería","DE":"Getränke & Kaffee","AR":"مشروبات وقهوة"}}
  ]$json$::jsonb,
  products = $json$[
    {"category":"antipasti","name":"Tagliere Misto di Salumi e Formaggi","price":12,"ingredients":["Prosciutto crudo","Salame","Formaggi misti","Pane"],"description":"Prosciutto crudo, salame, formaggi misti, pane.","description_en":"Cured ham, salami, mixed cheeses, bread.","description_fr":"Jambon cru, salami, fromages assortis, pain.","description_es":"Jamón curado, salami, quesos variados, pan.","description_de":"Rohschinken, Salami, gemischter Käse, Brot.","description_ar":"لحم مقدد، سلامي، أجبان مشكلة، خبز."},
    {"category":"antipasti","name":"Bruschette al Pomodoro Fresco e Basilico","price":5,"ingredients":["Pane","Pomodoro","Basilico","Olio extravergine"],"description":"Pane tostato, pomodoro fresco, basilico, olio extravergine.","description_en":"Toasted bread, fresh tomato, basil, extra virgin olive oil.","description_fr":"Pain grillé, tomate fraîche, basilic, huile d'olive vierge extra.","description_es":"Pan tostado, tomate fresco, albahaca, aceite de oliva virgen extra.","description_de":"Geröstetes Brot, frische Tomaten, Basilikum, natives Olivenöl extra.","description_ar":"خبز محمص، طماطم طازجة، ريحان، زيت زيتون بكر ممتاز."},
    {"category":"antipasti","name":"Frittini Misti della Casa","price":6,"ingredients":["Patatine","Anelli di cipolla","Mozzarelline"],"description":"Patatine, anelli di cipolla, mozzarelline fritte.","description_en":"French fries, onion rings, fried mozzarella bites.","description_fr":"Frites, rondelles d'oignon, bouchées de mozzarella frites.","description_es":"Patatas fritas, aros de cebolla, bolitas de mozzarella fritas.","description_de":"Pommes frites, Zwiebelringe, frittierte Mozzarellakugeln.","description_ar":"بطاطس مقلية، حلقات بصل، كرات موزاريلا مقلية."},
    {"category":"primi-piatti","name":"Spaghetti alla Carbonara","price":10,"ingredients":["Spaghetti","Guanciale","Uovo","Pecorino","Pepe"],"description":"Spaghetti, guanciale, uovo, pecorino, pepe.","description_en":"Spaghetti, cured pork cheek, egg, pecorino cheese, black pepper.","description_fr":"Spaghetti, guanciale, œuf, pecorino, poivre noir.","description_es":"Espaguetis, guanciale, huevo, queso pecorino, pimienta negra.","description_de":"Spaghetti, Guanciale, Ei, Pecorino, schwarzer Pfeffer.","description_ar":"سباغيتي، لحم مقدد، بيض، جبن بيكورينو، فلفل أسود."},
    {"category":"primi-piatti","name":"Tagliatelle al Ragù Tradizionale","price":9.5,"ingredients":["Tagliatelle","Ragù di carne","Grana"],"description":"Tagliatelle, ragù di carne, grana.","description_en":"Tagliatelle pasta, traditional meat ragù, grated Grana cheese.","description_fr":"Tagliatelles, sauce bolognaise traditionnelle, fromage Grana.","description_es":"Tagliatelle, salsa boloñesa tradicional, queso Grana.","description_de":"Tagliatelle, traditionelles Fleischragù, Grana-Käse.","description_ar":"تالياتيلي، صلصة لحم تقليدية، جبن غرانا."},
    {"category":"primi-piatti","name":"Penne all'Arrabbiata","price":8,"ingredients":["Penne","Pomodoro","Peperoncino","Aglio","Prezzemolo"],"description":"Penne, pomodoro, peperoncino, aglio, prezzemolo.","description_en":"Penne pasta, tomato sauce, chili pepper, garlic, parsley.","description_fr":"Penne, sauce tomate, piment, ail, persil.","description_es":"Penne, salsa de tomate, guindilla, ajo, perejil.","description_de":"Penne, Tomatensoße, Chili, Knoblauch, Petersilie.","description_ar":"بيني، صلصة طماطم، فلفل حار، ثوم، بقدونس."},
    {"category":"primi-piatti","name":"Gnocchi ai Quattro Formaggi","price":9,"ingredients":["Gnocchi","Gorgonzola","Fontina","Grana","Mozzarella"],"description":"Gnocchi, gorgonzola, fontina, grana, mozzarella.","description_en":"Potato gnocchi with gorgonzola, fontina, Grana and mozzarella.","description_fr":"Gnocchis aux quatre fromages : gorgonzola, fontina, grana, mozzarella.","description_es":"Ñoquis con gorgonzola, fontina, grana y mozzarella.","description_de":"Gnocchi mit Gorgonzola, Fontina, Grana und Mozzarella.","description_ar":"نيوكي بأربعة أجبان: غورغونزولا، فونتينا، غرانا وموزاريلا."},
    {"category":"secondi-piatti","name":"Tagliata di Manzo con Rucola e Grana","price":16,"ingredients":["Manzo","Rucola","Grana","Olio extravergine"],"description":"Tagliata di manzo, rucola, scaglie di grana, olio extravergine.","description_en":"Sliced grilled beef, arugula, shaved Grana cheese, extra virgin olive oil.","description_fr":"Bœuf grillé tranché, roquette, copeaux de grana, huile d'olive vierge extra.","description_es":"Ternera a la parrilla laminada, rúcula, lascas de grana, aceite de oliva.","description_de":"Gegrilltes Rindfleisch in Scheiben, Rucola, Grana-Späne, Olivenöl extra.","description_ar":"شرائح لحم بقري مشوي، جرجير، رقائق جبن غرانا، زيت زيتون بكر."},
    {"category":"secondi-piatti","name":"Cotoletta alla Milanese con Patatine","price":11,"ingredients":["Cotoletta","Patatine","Limone"],"description":"Cotoletta impanata, patatine fritte, limone.","description_en":"Breaded cutlet, French fries, fresh lemon.","description_fr":"Escalope panée, frites, citron frais.","description_es":"Milanesa empanada, patatas fritas, limón.","description_de":"Paniertes Schnitzel, Pommes frites, Zitrone.","description_ar":"شريحة لحم مقلية بالبقسماط، بطاطس مقلية، ليمون."},
    {"category":"secondi-piatti","name":"Grigliata Mista di Carne","price":15,"ingredients":["Manzo","Pollo","Salsiccia","Rosmarino"],"description":"Manzo, pollo, salsiccia, rosmarino.","description_en":"Mixed grilled beef, chicken and sausage with rosemary.","description_fr":"Grillade mixte de bœuf, poulet et saucisse au romarin.","description_es":"Parrillada mixta de ternera, pollo y salchicha al romero.","description_de":"Gemischter Grillteller mit Rind, Hähnchen, Wurst und Rosmarin.","description_ar":"مشاوي مشكلة من اللحم البقري والدجاج والنقانق مع إكليل الجبل."},
    {"category":"pizze","name":"Pizza Margherita","price":6,"ingredients":["Impasto pizza","Pomodoro","Mozzarella","Basilico"],"description":"Pomodoro, mozzarella, basilico.","description_en":"Tomato sauce, mozzarella, fresh basil.","description_fr":"Sauce tomate, mozzarella, basilic frais.","description_es":"Salsa de tomate, mozzarella, albahaca fresca.","description_de":"Tomatensoße, Mozzarella, frisches Basilikum.","description_ar":"صلصة طماطم، موزاريلا، ريحان طازج.","extras":[{"name":"Mozzarella","price":1},{"name":"Funghi","price":1},{"name":"Prosciutto cotto","price":1.5}]},
    {"category":"pizze","name":"Pizza Diavola","price":7.5,"ingredients":["Impasto pizza","Pomodoro","Mozzarella","Salame piccante"],"description":"Pomodoro, mozzarella, salame piccante.","description_en":"Tomato sauce, mozzarella, spicy salami.","description_fr":"Sauce tomate, mozzarella, salami piquant.","description_es":"Salsa de tomate, mozzarella, salami picante.","description_de":"Tomatensoße, Mozzarella, scharfe Salami.","description_ar":"صلصة طماطم، موزاريلا، سلامي حار.","extras":[{"name":"Mozzarella","price":1},{"name":"Funghi","price":1}]},
    {"category":"pizze","name":"Pizza Capricciosa","price":8.5,"ingredients":["Impasto pizza","Pomodoro","Mozzarella","Prosciutto cotto","Funghi","Carciofi","Olive"],"description":"Pomodoro, mozzarella, prosciutto cotto, funghi, carciofi, olive.","description_en":"Tomato sauce, mozzarella, cooked ham, mushrooms, artichokes, olives.","description_fr":"Sauce tomate, mozzarella, jambon cuit, champignons, artichauts, olives.","description_es":"Salsa de tomate, mozzarella, jamón cocido, champiñones, alcachofas, aceitunas.","description_de":"Tomatensoße, Mozzarella, gekochter Schinken, Pilze, Artischocken, Oliven.","description_ar":"صلصة طماطم، موزاريلا، لحم مطبوخ، فطر، خرشوف، زيتون.","extras":[{"name":"Mozzarella","price":1},{"name":"Salame piccante","price":1.5}]},
    {"category":"pizze","name":"Focaccia Semplice con Rosmarino","price":4,"ingredients":["Impasto pizza","Rosmarino","Olio extravergine","Sale"],"description":"Focaccia, rosmarino, olio extravergine, sale.","description_en":"Oven-baked focaccia, rosemary, extra virgin olive oil, sea salt.","description_fr":"Focaccia au four, romarin, huile d'olive vierge extra, sel.","description_es":"Focaccia al horno, romero, aceite de oliva virgen extra, sal.","description_de":"Focaccia aus dem Ofen, Rosmarin, natives Olivenöl extra, Salz.","description_ar":"فوكاشيا مخبوزة، إكليل الجبل، زيت زيتون بكر ممتاز، ملح."},
    {"category":"hamburger-panini","name":"Classic Burger","price":7,"ingredients":["Pane bun","Hamburger di manzo","Lattuga","Pomodoro","Salsa burger"],"description":"Manzo, insalata, pomodoro, salsa burger.","description_en":"Beef patty, lettuce, tomato, burger sauce.","description_fr":"Steak de bœuf, laitue, tomate, sauce burger.","description_es":"Carne de ternera, lechuga, tomate, salsa burger.","description_de":"Rindfleisch-Patty, Salat, Tomate, Burgersoße.","description_ar":"برجر لحم بقري، خس، طماطم، صلصة برجر.","extras":[{"name":"Cheddar","price":1},{"name":"Bacon","price":1.5},{"name":"Cipolla caramellata","price":1}]},
    {"category":"hamburger-panini","name":"Bacon Cheeseburger","price":8.5,"ingredients":["Pane bun","Hamburger di manzo","Cheddar","Bacon","Cipolla caramellata"],"description":"Manzo, cheddar, bacon croccante, cipolla caramellata.","description_en":"Beef patty, cheddar cheese, crispy bacon, caramelized onions.","description_fr":"Steak de bœuf, cheddar, bacon croustillant, oignons caramélisés.","description_es":"Carne de ternera, queso cheddar, bacon crujiente, cebolla caramelizada.","description_de":"Rindfleisch-Patty, Cheddar, knuspriger Bacon, karamellisierte Zwiebeln.","description_ar":"برجر لحم بقري، جبن شيدر، لحم مقدد مقرمش، بصل مكرمل.","extras":[{"name":"Cheddar","price":1},{"name":"Bacon","price":1.5}]},
    {"category":"hamburger-panini","name":"Crispy Chicken Burger","price":7.5,"ingredients":["Pane bun","Pollo croccante","Maionese","Lattuga"],"description":"Pollo croccante, maionese, lattuga.","description_en":"Crispy chicken fillet, mayonnaise, lettuce.","description_fr":"Poulet croustillant, mayonnaise, laitue.","description_es":"Pollo crujiente, mayonesa, lechuga.","description_de":"Knuspriges Hähnchenfilet, Mayonnaise, Salat.","description_ar":"دجاج مقرمش، مايونيز، خس.","extras":[{"name":"Cheddar","price":1},{"name":"Bacon","price":1.5}]},
    {"category":"bevande-caffetteria","name":"Acqua Naturale o Frizzante 50cl","price":1.5,"ingredients":[],"description":"Bottiglietta da 50 cl, naturale o frizzante a scelta.","description_en":"50cl bottle, still or sparkling water.","description_fr":"Bouteille 50 cl, eau plate ou gazeuse au choix.","description_es":"Botella de 50 cl, agua sin gas o con gas a elegir.","description_de":"50-cl-Flasche, stilles oder sprudelndes Wasser nach Wahl.","description_ar":"زجاجة 50 سل، مياه عادية أو فوارة حسب الاختيار.","choice_groups":[{"name":"Tipo di acqua","min":1,"max":1,"options":[{"name":"Naturale","price":0},{"name":"Frizzante","price":0}]}]},
    {"category":"bevande-caffetteria","name":"Bibita in lattina","price":3,"ingredients":[],"description":"Coca-Cola o Fanta in lattina a scelta.","description_en":"Coca-Cola or Fanta can of your choice.","description_fr":"Canette de Coca-Cola ou Fanta au choix.","description_es":"Lata de Coca-Cola o Fanta a elegir.","description_de":"Dose Coca-Cola oder Fanta nach Wahl.","description_ar":"علبة كوكاكولا أو فانتا حسب الاختيار.","choice_groups":[{"name":"Bibita","min":1,"max":1,"options":[{"name":"Coca-Cola","price":0},{"name":"Fanta","price":0}]}]},
    {"category":"bevande-caffetteria","name":"Birra alla Spina Bionda Media","price":4.5,"ingredients":[],"description":"Birra bionda alla spina, formato medio.","description_en":"Medium draft blonde beer.","description_fr":"Bière blonde pression, format moyen.","description_es":"Cerveza rubia de barril, tamaño mediano.","description_de":"Mittleres helles Bier vom Fass.","description_ar":"بيرة شقراء متوسطة الحجم."},
    {"category":"bevande-caffetteria","name":"Caffè Espresso","price":1.2,"ingredients":[],"description":"Caffè espresso.","description_en":"Italian espresso coffee.","description_fr":"Café expresso italien.","description_es":"Café espresso italiano.","description_de":"Italienischer Espresso.","description_ar":"قهوة إسبريسو إيطالية."}
  ]$json$::jsonb,
  ingredients = $json${
    "Aglio":{"EN":"Garlic","FR":"Ail","ES":"Ajo","DE":"Knoblauch","AR":"ثوم"},
    "Anelli di cipolla":{"EN":"Onion rings","FR":"Rondelles d'oignon","ES":"Aros de cebolla","DE":"Zwiebelringe","AR":"حلقات بصل"},
    "Bacon":{"EN":"Bacon","FR":"Bacon","ES":"Bacon","DE":"Bacon","AR":"بيكون"},
    "Basilico":{"EN":"Basil","FR":"Basilic","ES":"Albahaca","DE":"Basilikum","AR":"ريحان"},
    "Carciofi":{"EN":"Artichokes","FR":"Artichauts","ES":"Alcachofas","DE":"Artischocken","AR":"خرشوف"},
    "Cheddar":{"EN":"Cheddar","FR":"Cheddar","ES":"Cheddar","DE":"Cheddar","AR":"شيدر"},
    "Cipolla caramellata":{"EN":"Caramelized onions","FR":"Oignons caramélisés","ES":"Cebolla caramelizada","DE":"Karamellisierte Zwiebeln","AR":"بصل مكرمل"},
    "Cotoletta":{"EN":"Breaded cutlet","FR":"Escalope panée","ES":"Milanesa","DE":"Schnitzel","AR":"شريحة مقلية"},
    "Fontina":{"EN":"Fontina cheese","FR":"Fontina","ES":"Queso fontina","DE":"Fontina-Käse","AR":"جبن فونتينا"},
    "Formaggi misti":{"EN":"Mixed cheeses","FR":"Fromages assortis","ES":"Quesos variados","DE":"Gemischter Käse","AR":"أجبان مشكلة"},
    "Frizzante":{"EN":"Sparkling","FR":"Gazeuse","ES":"Con gas","DE":"Sprudelnd","AR":"فوارة"},
    "Funghi":{"EN":"Mushrooms","FR":"Champignons","ES":"Champiñones","DE":"Pilze","AR":"فطر"},
    "Gnocchi":{"EN":"Gnocchi","FR":"Gnocchis","ES":"Ñoquis","DE":"Gnocchi","AR":"نيوكي"},
    "Gorgonzola":{"EN":"Gorgonzola","FR":"Gorgonzola","ES":"Gorgonzola","DE":"Gorgonzola","AR":"غورغونزولا"},
    "Grana":{"EN":"Grana cheese","FR":"Fromage Grana","ES":"Queso Grana","DE":"Grana-Käse","AR":"جبن غرانا"},
    "Guanciale":{"EN":"Cured pork cheek","FR":"Guanciale","ES":"Guanciale","DE":"Guanciale","AR":"لحم مقدد"},
    "Hamburger di manzo":{"EN":"Beef patty","FR":"Steak de bœuf","ES":"Carne de ternera","DE":"Rindfleisch-Patty","AR":"برجر لحم بقري"},
    "Impasto pizza":{"EN":"Pizza dough","FR":"Pâte à pizza","ES":"Masa de pizza","DE":"Pizzateig","AR":"عجينة بيتزا"},
    "Lattuga":{"EN":"Lettuce","FR":"Laitue","ES":"Lechuga","DE":"Salat","AR":"خس"},
    "Limone":{"EN":"Lemon","FR":"Citron","ES":"Limón","DE":"Zitrone","AR":"ليمون"},
    "Maionese":{"EN":"Mayonnaise","FR":"Mayonnaise","ES":"Mayonesa","DE":"Mayonnaise","AR":"مايونيز"},
    "Manzo":{"EN":"Beef","FR":"Bœuf","ES":"Ternera","DE":"Rindfleisch","AR":"لحم بقري"},
    "Mozzarella":{"EN":"Mozzarella","FR":"Mozzarella","ES":"Mozzarella","DE":"Mozzarella","AR":"موزاريلا"},
    "Mozzarelline":{"EN":"Fried mozzarella bites","FR":"Bouchées de mozzarella","ES":"Bolitas de mozzarella","DE":"Mozzarellakugeln","AR":"كرات موزاريلا"},
    "Naturale":{"EN":"Still","FR":"Plate","ES":"Sin gas","DE":"Still","AR":"عادية"},
    "Olio extravergine":{"EN":"Extra virgin olive oil","FR":"Huile d'olive vierge extra","ES":"Aceite de oliva virgen extra","DE":"Natives Olivenöl extra","AR":"زيت زيتون بكر ممتاز"},
    "Olive":{"EN":"Olives","FR":"Olives","ES":"Aceitunas","DE":"Oliven","AR":"زيتون"},
    "Pane":{"EN":"Bread","FR":"Pain","ES":"Pan","DE":"Brot","AR":"خبز"},
    "Pane bun":{"EN":"Burger bun","FR":"Pain burger","ES":"Pan de hamburguesa","DE":"Burger-Brötchen","AR":"خبز برجر"},
    "Patatine":{"EN":"French fries","FR":"Frites","ES":"Patatas fritas","DE":"Pommes frites","AR":"بطاطس مقلية"},
    "Pecorino":{"EN":"Pecorino cheese","FR":"Pecorino","ES":"Queso pecorino","DE":"Pecorino","AR":"جبن بيكورينو"},
    "Penne":{"EN":"Penne pasta","FR":"Penne","ES":"Penne","DE":"Penne","AR":"بيني"},
    "Pepe":{"EN":"Black pepper","FR":"Poivre noir","ES":"Pimienta negra","DE":"Schwarzer Pfeffer","AR":"فلفل أسود"},
    "Peperoncino":{"EN":"Chili pepper","FR":"Piment","ES":"Guindilla","DE":"Chili","AR":"فلفل حار"},
    "Pollo":{"EN":"Chicken","FR":"Poulet","ES":"Pollo","DE":"Hähnchen","AR":"دجاج"},
    "Pollo croccante":{"EN":"Crispy chicken","FR":"Poulet croustillant","ES":"Pollo crujiente","DE":"Knuspriges Hähnchen","AR":"دجاج مقرمش"},
    "Pomodoro":{"EN":"Tomato","FR":"Tomate","ES":"Tomate","DE":"Tomate","AR":"طماطم"},
    "Prezzemolo":{"EN":"Parsley","FR":"Persil","ES":"Perejil","DE":"Petersilie","AR":"بقدونس"},
    "Prosciutto cotto":{"EN":"Cooked ham","FR":"Jambon cuit","ES":"Jamón cocido","DE":"Gekochter Schinken","AR":"لحم مطبوخ"},
    "Prosciutto crudo":{"EN":"Cured ham","FR":"Jambon cru","ES":"Jamón curado","DE":"Rohschinken","AR":"لحم مقدد"},
    "Ragù di carne":{"EN":"Meat ragù","FR":"Sauce bolognaise","ES":"Salsa boloñesa","DE":"Fleischragù","AR":"صلصة لحم"},
    "Rosmarino":{"EN":"Rosemary","FR":"Romarin","ES":"Romero","DE":"Rosmarin","AR":"إكليل الجبل"},
    "Rucola":{"EN":"Arugula","FR":"Roquette","ES":"Rúcula","DE":"Rucola","AR":"جرجير"},
    "Salame":{"EN":"Salami","FR":"Salami","ES":"Salami","DE":"Salami","AR":"سلامي"},
    "Salame piccante":{"EN":"Spicy salami","FR":"Salami piquant","ES":"Salami picante","DE":"Scharfe Salami","AR":"سلامي حار"},
    "Sale":{"EN":"Salt","FR":"Sel","ES":"Sal","DE":"Salz","AR":"ملح"},
    "Salsa burger":{"EN":"Burger sauce","FR":"Sauce burger","ES":"Salsa burger","DE":"Burgersoße","AR":"صلصة برجر"},
    "Salsiccia":{"EN":"Sausage","FR":"Saucisse","ES":"Salchicha","DE":"Wurst","AR":"نقانق"},
    "Spaghetti":{"EN":"Spaghetti","FR":"Spaghetti","ES":"Espaguetis","DE":"Spaghetti","AR":"سباغيتي"},
    "Tagliatelle":{"EN":"Tagliatelle","FR":"Tagliatelles","ES":"Tagliatelle","DE":"Tagliatelle","AR":"تالياتيلي"},
    "Uovo":{"EN":"Egg","FR":"Œuf","ES":"Huevo","DE":"Ei","AR":"بيض"}
  }$json$::jsonb
WHERE code = 'restaurant-fast-food';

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
    jsonb_build_object('badge', true, 'orders', 'simulate', 'max_products',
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