import type { Language } from "@/lib/customer";

export type PresentationPath =
  | "/"
  | "/menu-digitale"
  | "/cassa"
  | "/cassa-banco"
  | "/back-office"
  | "/cucina"
  | "/display"
  | "/sala"
  | "/vetrina"
  | "/menu"
  | "/scorte"
  | "/cerca-piatti"
  | "/clienti"
  | "/admin"
  | "/manuale";

export type PresentationCopy = {
  modulesTitle: string;
  modulesIntro: string;
  fastFoodTitle: string;
  fastFoodDescription: string;
  restaurantTitle: string;
  restaurantDescription: string;
  bothTitle: string;
  bothDescription: string;
  cashTitle: string;
  cashDescription: string;
  ctaTablet: string;
  ctaCash: string;
  manualFastFood: string;
  manualRestaurant: string;
  configFor: string;
  fallbackVenue: string;
  eyebrowDemo: string;
  eyebrowLive: string;
  subtitle: string;
  preparedFor: string;
  logoAlt: string;
  intro: string;
  ctaRestaurant: string;
  ctaKiosk: string;
  ctaManual: string;
  tourTitle: string;
  statusSim: string;
  statusReal: string;
  tourSim: string;
  tourRestaurant: string;
  tourFastFood: string;
  tourCash: string;
  pinNotice: string;
  realWarning: string;
  sectionsTitle: string;
  sectionsCount: string;
  accessStaff: string;
  accessTablet: string;
  accessPublic: string;
  openPage: string;
  footer: string;
  returnLabel: string;
  languageLabel: string;
  pages: Record<PresentationPath, { name: string; description: string }>;
};

export const PRESENTATION_COPY: Record<Language, PresentationCopy> = {
  IT: {
    modulesTitle: "Due modalità, anche indipendenti",
    modulesIntro: "Riviera Menu Suite si può usare per il Fast Food, per il Ristorante oppure per entrambi: non è necessario attivare tutte e due le modalità.",
    fastFoodTitle: "Solo Fast Food",
    fastFoodDescription: "Il cliente ordina al Totem, paga in Cassa e ritira quando il Tabellone segnala che è pronto.",
    restaurantTitle: "Solo Ristorante",
    restaurantDescription: "Il cameriere prende le comande dal tablet, le invia in Cucina e gestisce tavoli e conto in Cassa. Non serve un Totem.",
    bothTitle: "Fast Food + Ristorante",
    bothDescription: "Entrambi i percorsi nello stesso locale, con menu condiviso e ordini distinti per numero o tavolo.",
    cashTitle: "Cassa Banco e Back Office",
    cashDescription: "Una cassa touch attivabile anche da sola: comande, paga subito o dopo, conti divisi, sconti e listini delivery separati. Il Back Office raccoglie incassi, prima nota, venduti, riordino e accesso alla gestione menu.",
    ctaTablet: "Prova il tablet Ristorante",
    ctaCash: "Prova Cassa Banco",
    manualFastFood: "Manuale Fast Food",
    manualRestaurant: "Manuale Ristorante",
    configFor: "Configurazione per {venue}", fallbackVenue: "questo locale",
    eyebrowDemo: "Ambiente dimostrativo", eyebrowLive: "Presentazione del gestionale",
    subtitle: "Piattaforma gestionale per la ristorazione", preparedFor: "Presentazione preparata per",
    logoAlt: "Logo di {venue}, destinatario della presentazione",
    intro: "Esplora questa configurazione di Riviera Menu Suite: dal menu alla comanda, dalla cucina alla cassa, scopri le sezioni dal punto di vista dei clienti e del personale.",
    ctaRestaurant: "Consulta il menu", ctaKiosk: "Prova il totem", ctaManual: "Apri il manuale",
    tourTitle: "Il percorso di prova", statusSim: "Questo locale usa ordini simulati.", statusReal: "Questo locale può ricevere ordini reali.",
    tourSim: "Puoi scegliere e personalizzare i piatti al totem, ma la simulazione non invia ordini alla cassa o alla cucina.",
    tourRestaurant: "Apri un tavolo in Sala, invia una comanda in Cucina e consulta il conto in Cassa.",
    tourFastFood: "Scegli un piatto al Totem, conferma l’incasso in Cassa e segui la preparazione in Cucina e sul Tabellone.",
    tourCash: "Apri la Cassa Banco, prendi un ordine o richiama un conto dagli Ordini aperti, prova Paga dopo o Paga conto e consulta il Back Office.",
    pinNotice: "Per le sezioni riservate chiedi il PIN al responsabile. La Sala richiede il PIN di un tablet autorizzato. Nessun codice è incluso in questo link.",
    realWarning: "💡 Tutto pronto per le prove: il sistema è pienamente operativo. Per provare tutte le funzioni senza consumare carta, lascia la stampa in modalità prova.",
    sectionsTitle: "Entra nel locale", sectionsCount: "{n} sezioni · {venue}",
    accessStaff: "PIN personale", accessTablet: "PIN tablet", accessPublic: "Accesso libero",
    openPage: "Apri {name}", footer: "Software: {software} · Presentazione preparata per {venue}",
    returnLabel: "Torna alla presentazione", languageLabel: "Lingua",
    pages: {
      "/cassa-banco": { name: "Cassa Banco", description: "Prendi e modifica gli ordini, incassa alla romana o alla genovese, applica sconti e omaggi, oppure invia in cucina con Paga dopo. Deliveroo e Just Eat hanno listini separati." },
      "/back-office": { name: "Back Office", description: "Resoconto incassi per metodo, prima nota contanti, ordini chiusi e ristampa, riordino, scorte e collegamento alla Gestione Menu." },
      "/": { name: "Totem ordini", description: "Il cliente sceglie i piatti, personalizza ingredienti ed extra e riceve il numero da presentare alla cassa." },
      "/menu-digitale": { name: "Menu digitale", description: "Categorie, foto e prezzi da consultare sul telefono, anche in più lingue. Non raccoglie ordini." },
      "/cassa": { name: "Punto cassa", description: "Il personale conferma l’incasso in contanti o con carta e invia gli ordini pagati in cucina. Gestisce anche i conti dei tavoli." },
      "/cucina": { name: "Monitor cucina", description: "Comande aggiornate in tempo reale: piatti da preparare, ingredienti, ordini pronti e consegne." },
      "/display": { name: "Tabellone clienti", description: "Mostra i numeri degli ordini in preparazione e pronti da ritirare, con avvisi sonori." },
      "/sala": { name: "Sala e tavoli", description: "I camerieri aprono i tavoli, aggiungono piatti e inviano le comande in cucina; il conto si chiude in cassa." },
      "/vetrina": { name: "Vetrina del locale", description: "Foto, video e piatti con prezzi su uno schermo dedicato, con QR code per consultare il menu." },
      "/menu": { name: "Gestione menu", description: "Categorie, piatti, prezzi, foto, offerte e ingredienti modificabili dal personale del locale." },
      "/scorte": { name: "Scorte e allergeni", description: "Disponibilità degli ingredienti, soglie da riordinare, allergeni e prodotti surgelati. Si attiva dall’Admin." },
      "/cerca-piatti": { name: "Cerca piatti", description: "Ricerca nel catalogo per nome, ingrediente o fascia di prezzo." },
      "/clienti": { name: "Rubrica clienti", description: "Schede cliente, storico, preferenze, compleanni e iniziative di fidelizzazione del locale." },
      "/admin": { name: "Admin del locale", description: "Logo, lingue, schermi, codici e impostazioni condivise: il centro di controllo del locale." },
      "/manuale": { name: "Manuale", description: "Istruzioni consultabili con ricerca per conoscere le funzioni e le impostazioni disponibili." },
    },
  },
  EN: {
    modulesTitle: "Two modes, also independent",
    modulesIntro: "Riviera Menu Suite works for Fast Food, Restaurant service or both: you do not need to activate both modes.",
    fastFoodTitle: "Fast Food only",
    fastFoodDescription: "Customers order at the Kiosk, pay at the Till and collect when the Customer Display shows the order is ready.",
    restaurantTitle: "Restaurant only",
    restaurantDescription: "Waiters take orders on a tablet, send them to the Kitchen and manage tables and bills at the Till. No Kiosk is needed.",
    bothTitle: "Fast Food + Restaurant",
    bothDescription: "Both workflows in one venue, with a shared menu and orders identified by number or table.",
    cashTitle: "Counter Till and Back Office",
    cashDescription: "A touch till that can also operate independently: orders, pay now or later, split bills, discounts and separate delivery catalogs. Back Office brings together receipts, cash book, sales history, restocking and menu management access.",
    ctaTablet: "Try the Restaurant tablet",
    ctaCash: "Try Counter Till",
    manualFastFood: "Fast Food manual",
    manualRestaurant: "Restaurant manual",
    configFor: "Setup for {venue}", fallbackVenue: "this venue",
    eyebrowDemo: "Demo environment", eyebrowLive: "Software overview",
    subtitle: "Restaurant management platform", preparedFor: "Presentation prepared for",
    logoAlt: "Logo of {venue}, presentation recipient",
    intro: "Explore this Riviera Menu Suite configuration: from menu to order ticket, from kitchen to till, try every section as both customer and staff.",
    ctaRestaurant: "View the menu", ctaKiosk: "Try the kiosk", ctaManual: "Open manual",
    tourTitle: "Suggested test flow", statusSim: "This venue uses simulated orders.", statusReal: "This venue can receive real orders.",
    tourSim: "You can browse and customize dishes on the kiosk, while simulation avoids sending real orders to the till or kitchen.",
    tourRestaurant: "Open a table in Dining Room, send an order to the Kitchen and review the bill at the Till.",
    tourFastFood: "Pick a dish on the Kiosk, confirm payment at the Till and track preparation in Kitchen and on the Customer Display.",
    tourCash: "Open the Counter Till, take an order or load one from Open orders, try Pay later or Pay bill, and inspect the Back Office.",
    pinNotice: "Ask the manager for the staff PIN to open restricted areas. Dining Room requires an authorized tablet PIN. No codes are included in this link.",
    realWarning: "💡 Everything is ready for testing: the system is fully operational. To try every function without using paper, leave printing in test mode.",
    sectionsTitle: "Explore the venue", sectionsCount: "{n} sections · {venue}",
    accessStaff: "Staff PIN", accessTablet: "Tablet PIN", accessPublic: "Open access",
    openPage: "Open {name}", footer: "Software: {software} · Presentation prepared for {venue}",
    returnLabel: "Back to presentation", languageLabel: "Language",
    pages: {
      "/cassa-banco": { name: "Counter Till", description: "Take and edit orders, split bills equally or by items, apply discounts and complimentary items, or send to the kitchen with Pay later. Deliveroo and Just Eat use separate catalogs." },
      "/back-office": { name: "Back Office", description: "Income by payment method, cash book, closed bills and receipt reprints, restocking, stock and access to Menu Management." },
      "/": { name: "Order kiosk", description: "Customers pick dishes, customize ingredients and extras, and receive a ticket number to pay at the till." },
      "/menu-digitale": { name: "Digital menu", description: "Categories, photos and prices to browse on any phone in multiple languages. Read-only." },
      "/cassa": { name: "Till / POS", description: "Staff confirm cash or card payments and release paid orders to the kitchen. Also handles table bills." },
      "/cucina": { name: "Kitchen display", description: "Real-time order queue: dishes to cook, ingredients, ready alerts and deliveries." },
      "/display": { name: "Customer display", description: "Shows order numbers in preparation and ready for pickup, with audio chimes." },
      "/sala": { name: "Dining room", description: "Waiters open tables, add courses and send orders to the kitchen; bills are settled at the till." },
      "/vetrina": { name: "Venue showcase", description: "Photos, videos and dishes with prices on a dedicated display, plus a menu QR code." },
      "/menu": { name: "Menu manager", description: "Categories, dishes, prices, photos, offers and ingredients editable by venue staff." },
      "/scorte": { name: "Stock & allergens", description: "Ingredient availability, restock thresholds, allergens and frozen items. Enabled from Admin." },
      "/cerca-piatti": { name: "Dish search", description: "Search the catalog by name, ingredient or price range." },
      "/clienti": { name: "Customer directory", description: "Customer profiles, history, preferences, birthdays and loyalty perks." },
      "/admin": { name: "Venue admin", description: "Logo, languages, screens, PIN codes and shared settings: the venue control center." },
      "/manuale": { name: "User manual", description: "Searchable guide covering all available features and settings." },
    },
  },
  FR: {
    modulesTitle: "Deux modes, également indépendants",
    modulesIntro: "Riviera Menu Suite fonctionne pour le Fast Food, le Restaurant ou les deux : il n’est pas nécessaire d’activer les deux modes.",
    fastFoodTitle: "Fast Food uniquement",
    fastFoodDescription: "Le client commande à la Borne, paie en Caisse et retire sa commande lorsque l’Écran clients indique qu’elle est prête.",
    restaurantTitle: "Restaurant uniquement",
    restaurantDescription: "Le serveur prend les commandes sur tablette, les envoie en Cuisine et gère les tables et les additions en Caisse. Aucune Borne nécessaire.",
    bothTitle: "Fast Food + Restaurant",
    bothDescription: "Les deux parcours dans un même établissement, avec un menu partagé et des commandes identifiées par numéro ou table.",
    cashTitle: "Caisse comptoir et Back Office",
    cashDescription: "Une caisse tactile utilisable seule : commandes, paiement immédiat ou différé, partage des additions, remises et catalogues livraison séparés. Le Back Office réunit encaissements, livre de caisse, ventes, réapprovisionnement et gestion du menu.",
    ctaTablet: "Essayer la tablette Restaurant",
    ctaCash: "Essayer la Caisse comptoir",
    manualFastFood: "Manuel Fast Food",
    manualRestaurant: "Manuel Restaurant",
    configFor: "Configuration pour {venue}", fallbackVenue: "cet établissement",
    eyebrowDemo: "Environnement de démonstration", eyebrowLive: "Présentation du logiciel",
    subtitle: "Plateforme de gestion pour la restauration", preparedFor: "Présentation préparée pour",
    logoAlt: "Logo de {venue}, destinataire de la présentation",
    intro: "Découvrez cette configuration de Riviera Menu Suite : du menu à la commande, de la cuisine à la caisse, testez chaque espace côté client et côté équipe.",
    ctaRestaurant: "Consulter le menu", ctaKiosk: "Essayer la borne", ctaManual: "Ouvrir le manuel",
    tourTitle: "Parcours de test", statusSim: "Cet établissement utilise des commandes simulées.", statusReal: "Cet établissement peut recevoir de vraies commandes.",
    tourSim: "Vous pouvez choisir et personnaliser des plats sur la borne sans envoyer de vraies commandes en caisse ou en cuisine.",
    tourRestaurant: "Ouvrez une table en Salle, envoyez une commande en Cuisine et consultez l’addition en Caisse.",
    tourFastFood: "Choisissez un plat sur la Borne, confirmez le paiement en Caisse et suivez la préparation en Cuisine et sur l’Écran clients.",
    tourCash: "Ouvrez la Caisse comptoir, prenez une commande ou ouvrez-en une depuis Commandes ouvertes, testez Payer plus tard ou Encaisser, puis consultez le Back Office.",
    pinNotice: "Demandez le code PIN au responsable pour les zones réservées. La Salle utilise le PIN d’une tablette autorisée. Aucun code n’est inclus dans ce lien.",
    realWarning: "💡 Tout est prêt pour les tests : le système est pleinement opérationnel. Pour essayer toutes les fonctions sans consommer de papier, laissez l’impression en mode test.",
    sectionsTitle: "Explorer l’établissement", sectionsCount: "{n} sections · {venue}",
    accessStaff: "PIN personnel", accessTablet: "PIN tablette", accessPublic: "Accès libre",
    openPage: "Ouvrir {name}", footer: "Logiciel : {software} · Présentation préparée pour {venue}",
    returnLabel: "Retour à la présentation", languageLabel: "Langue",
    pages: {
      "/cassa-banco": { name: "Caisse comptoir", description: "Prenez et modifiez les commandes, partagez les additions à parts égales ou par article, appliquez remises et articles offerts, ou envoyez en cuisine avec Payer plus tard. Catalogues Deliveroo et Just Eat séparés." },
      "/back-office": { name: "Back Office", description: "Encaissements par moyen de paiement, livre de caisse, additions clôturées et réimpression, réapprovisionnement, stocks et accès à la gestion du menu." },
      "/": { name: "Borne de commande", description: "Le client choisit ses plats, personnalise ingrédients et suppléments, puis reçoit son numéro pour payer en caisse." },
      "/menu-digitale": { name: "Menu numérique", description: "Catégories, photos et prix à consulter sur téléphone en plusieurs langues. Sans prise de commande." },
      "/cassa": { name: "Caisse", description: "Le personnel confirme le paiement en espèces ou par carte et envoie la commande en cuisine. Gère aussi les additions." },
      "/cucina": { name: "Écran cuisine", description: "Commandes en temps réel : plats à préparer, ingrédients, alertes prêt et remises." },
      "/display": { name: "Écran clients", description: "Affiche les numéros en préparation et prêts à retirer, avec signaux sonores." },
      "/sala": { name: "Salle et tables", description: "Les serveurs ouvrent les tables, ajoutent les plats et envoient en cuisine ; l’addition se règle en caisse." },
      "/vetrina": { name: "Vitrine du lieu", description: "Photos, vidéos et plats avec prix sur écran dédié, avec QR code du menu." },
      "/menu": { name: "Gestion du menu", description: "Catégories, plats, prix, photos, offres et ingrédients modifiables par l’équipe." },
      "/scorte": { name: "Stocks et allergènes", description: "Disponibilité des ingrédients, seuils de réapprovisionnement, allergènes et surgelés." },
      "/cerca-piatti": { name: "Recherche plats", description: "Recherche dans le catalogue par nom, ingrédient ou tranche de prix." },
      "/clienti": { name: "Fichier clients", description: "Fiches clients, historique, préférences, anniversaires et fidélité." },
      "/admin": { name: "Admin du lieu", description: "Logo, langues, écrans, codes et réglages partagés : le centre de contrôle." },
      "/manuale": { name: "Manuel", description: "Guide avec recherche pour découvrir toutes les fonctions et réglages." },
    },
  },
  ES: {
    modulesTitle: "Dos modos, también independientes",
    modulesIntro: "Riviera Menu Suite funciona para Fast Food, Restaurante o ambos: no es necesario activar los dos modos.",
    fastFoodTitle: "Solo Fast Food",
    fastFoodDescription: "El cliente pide en el Tótem, paga en Caja y recoge cuando la Pantalla de clientes indica que está listo.",
    restaurantTitle: "Solo Restaurante",
    restaurantDescription: "El camarero toma pedidos en la tablet, los envía a Cocina y gestiona mesas y cuentas en Caja. No necesita un Tótem.",
    bothTitle: "Fast Food + Restaurante",
    bothDescription: "Ambos recorridos en el mismo local, con menú compartido y pedidos identificados por número o mesa.",
    cashTitle: "Caja de mostrador y Back Office",
    cashDescription: "Una caja táctil que también funciona de forma independiente: pedidos, pago inmediato o posterior, cuentas divididas, descuentos y catálogos delivery separados. El Back Office reúne ingresos, libro de caja, ventas, reposición y gestión del menú.",
    ctaTablet: "Probar la tablet Restaurante",
    ctaCash: "Probar Caja de mostrador",
    manualFastFood: "Manual Fast Food",
    manualRestaurant: "Manual Restaurante",
    configFor: "Configuración para {venue}", fallbackVenue: "este local",
    eyebrowDemo: "Entorno de demostración", eyebrowLive: "Presentación del software",
    subtitle: "Plataforma de gestión para restauración", preparedFor: "Presentación preparada para",
    logoAlt: "Logotipo de {venue}, destinatario de la presentación",
    intro: "Explora esta configuración de Riviera Menu Suite: del menú a la comanda, de la cocina a la caja, descubre cada sección desde el punto de vista del cliente y del personal.",
    ctaRestaurant: "Ver el menú", ctaKiosk: "Probar el tótem", ctaManual: "Abrir el manual",
    tourTitle: "Recorrido de prueba", statusSim: "Este local usa pedidos simulados.", statusReal: "Este local puede recibir pedidos reales.",
    tourSim: "Puedes elegir y personalizar platos en el tótem, pero la simulación no envía pedidos a caja ni a cocina.",
    tourRestaurant: "Abre una mesa en Sala, envía una comanda a Cocina y consulta la cuenta en Caja.",
    tourFastFood: "Elige un plato en el Tótem, confirma el cobro en Caja y sigue la preparación en Cocina y en la Pantalla de clientes.",
    tourCash: "Abre la Caja de mostrador, toma un pedido o ábrelo desde Pedidos abiertos, prueba Pagar después o Cobrar y revisa el Back Office.",
    pinNotice: "Para las secciones privadas pide el PIN al responsable. La Sala requiere el PIN de una tablet autorizada. Ningún código está incluido en este enlace.",
    realWarning: "💡 Todo está listo para las pruebas: el sistema está plenamente operativo. Para probar todas las funciones sin gastar papel, deja la impresión en modo prueba.",
    sectionsTitle: "Entrar al local", sectionsCount: "{n} secciones · {venue}",
    accessStaff: "PIN personal", accessTablet: "PIN tablet", accessPublic: "Acceso libre",
    openPage: "Abrir {name}", footer: "Software: {software} · Presentación preparada para {venue}",
    returnLabel: "Volver a la presentación", languageLabel: "Idioma",
    pages: {
      "/cassa-banco": { name: "Caja de mostrador", description: "Toma y modifica pedidos, divide la cuenta a partes iguales o por productos, aplica descuentos y obsequios, o envía a cocina con Pagar después. Deliveroo y Just Eat tienen catálogos separados." },
      "/back-office": { name: "Back Office", description: "Ingresos por forma de pago, libro de caja, cuentas cerradas y reimpresión, reposición, existencias y acceso a la gestión del menú." },
      "/": { name: "Tótem de pedidos", description: "El cliente elige platos, personaliza ingredientes y extras, y recibe el número para pagar en caja." },
      "/menu-digitale": { name: "Menú digital", description: "Categorías, fotos y precios para consultar en el móvil en varios idiomas. Solo consulta." },
      "/cassa": { name: "Caja", description: "El personal confirma el pago en efectivo o tarjeta y envía los pedidos pagados a cocina. También gestiona mesas." },
      "/cucina": { name: "Monitor cocina", description: "Comandas en tiempo real: platos por preparar, ingredientes, pedidos listos y entregas." },
      "/display": { name: "Pantalla clientes", description: "Muestra los números de pedidos en preparación y listos para recoger, con avisos sonoros." },
      "/sala": { name: "Sala y mesas", description: "Los camareros abren mesas, añaden platos y envían comandas a cocina; la cuenta se cierra en caja." },
      "/vetrina": { name: "Escaparate", description: "Fotos, vídeos y platos con precios en pantalla dedicada, con código QR del menú." },
      "/menu": { name: "Gestión del menú", description: "Categorías, platos, precios, fotos, ofertas e ingredientes editables por el personal." },
      "/scorte": { name: "Stock y alérgenos", description: "Disponibilidad de ingredientes, mínimos de reposición, alérgenos y congelados." },
      "/cerca-piatti": { name: "Buscar platos", description: "Búsqueda en el catálogo por nombre, ingrediente o rango de precio." },
      "/clienti": { name: "Clientes", description: "Fichas de clientes, historial, preferencias, cumpleaños y fidelización." },
      "/admin": { name: "Admin del local", description: "Logo, idiomas, pantallas, códigos y ajustes compartidos: el centro de control." },
      "/manuale": { name: "Manual", description: "Instrucciones con búsqueda para conocer todas las funciones y ajustes." },
    },
  },
  DE: {
    modulesTitle: "Zwei Betriebsarten, auch unabhängig",
    modulesIntro: "Riviera Menu Suite eignet sich für Fast Food, Restaurantbetrieb oder beides: Sie müssen nicht beide Betriebsarten aktivieren.",
    fastFoodTitle: "Nur Fast Food",
    fastFoodDescription: "Gäste bestellen am Kiosk, zahlen an der Kasse und holen ab, sobald die Gästeanzeige die Bestellung als fertig meldet.",
    restaurantTitle: "Nur Restaurant",
    restaurantDescription: "Kellner nehmen Bestellungen am Tablet auf, senden sie an die Küche und verwalten Tische und Rechnungen an der Kasse. Kein Kiosk erforderlich.",
    bothTitle: "Fast Food + Restaurant",
    bothDescription: "Beide Abläufe im selben Lokal, mit gemeinsamem Menü und Bestellungen nach Nummer oder Tisch.",
    cashTitle: "Thekenkasse und Back Office",
    cashDescription: "Eine Touch-Kasse, die auch eigenständig nutzbar ist: Bestellungen, sofort oder später bezahlen, geteilte Rechnungen, Rabatte und getrennte Lieferkataloge. Das Back Office bündelt Einnahmen, Kassenbuch, Verkäufe, Nachbestellung und Menüverwaltung.",
    ctaTablet: "Restaurant-Tablet testen",
    ctaCash: "Thekenkasse testen",
    manualFastFood: "Fast-Food-Handbuch",
    manualRestaurant: "Restaurant-Handbuch",
    configFor: "Konfiguration für {venue}", fallbackVenue: "dieses Lokal",
    eyebrowDemo: "Demo-Umgebung", eyebrowLive: "Software-Präsentation",
    subtitle: "Management-Plattform für die Gastronomie", preparedFor: "Präsentation vorbereitet für",
    logoAlt: "Logo von {venue}, Empfänger der Präsentation",
    intro: "Entdecken Sie diese Riviera Menu Suite Konfiguration: vom Menü bis zum Bon, von der Küche bis zur Kasse – erleben Sie alle Bereiche für Gäste und Personal.",
    ctaRestaurant: "Menü ansehen", ctaKiosk: "Kiosk testen", ctaManual: "Handbuch öffnen",
    tourTitle: "Empfohlener Testablauf", statusSim: "Dieses Lokal nutzt simulierte Bestellungen.", statusReal: "Dieses Lokal kann echte Bestellungen empfangen.",
    tourSim: "Sie können Gerichte am Kiosk auswählen und anpassen, ohne echte Bestellungen an Kasse oder Küche zu senden.",
    tourRestaurant: "Öffnen Sie einen Tisch im Service, senden Sie eine Bestellung an die Küche und prüfen Sie die Rechnung an der Kasse.",
    tourFastFood: "Wählen Sie ein Gericht am Kiosk, bestätigen Sie die Zahlung an der Kasse und verfolgen Sie die Zubereitung in Küche und Anzeige.",
    tourCash: "Öffnen Sie die Thekenkasse, erfassen Sie eine Bestellung oder laden Sie eine aus Offene Bestellungen, testen Sie Später bezahlen oder Bezahlen und prüfen Sie das Back Office.",
    pinNotice: "Für geschützte Bereiche fragen Sie den Leiter nach der Personal-PIN. Der Service nutzt eine Tablet-PIN. In diesem Link sind keine Codes enthalten.",
    realWarning: "💡 Alles ist bereit für Tests: Das System ist voll funktionsfähig. Um alle Funktionen ohne Papierverbrauch auszuprobieren, lassen Sie den Druck im Testmodus.",
    sectionsTitle: "Lokal erkunden", sectionsCount: "{n} Bereiche · {venue}",
    accessStaff: "Personal-PIN", accessTablet: "Tablet-PIN", accessPublic: "Freier Zugang",
    openPage: "{name} öffnen", footer: "Software: {software} · Präsentation vorbereitet für {venue}",
    returnLabel: "Zurück zur Präsentation", languageLabel: "Sprache",
    pages: {
      "/cassa-banco": { name: "Thekenkasse", description: "Bestellungen aufnehmen und ändern, Rechnungen gleichmäßig oder nach Artikeln teilen, Rabatte und Gratisartikel anwenden oder mit Später bezahlen an die Küche senden. Getrennte Kataloge für Deliveroo und Just Eat." },
      "/back-office": { name: "Back Office", description: "Einnahmen nach Zahlungsart, Kassenbuch, abgeschlossene Rechnungen und Nachdruck, Nachbestellungen, Bestände und Zugang zur Menüverwaltung." },
      "/": { name: "Bestell-Kiosk", description: "Gäste wählen Gerichte, passen Zutaten und Extras an und erhalten ihre Nummer für die Kasse." },
      "/menu-digitale": { name: "Digitales Menü", description: "Kategorien, Fotos und Preise mehrsprachig auf dem Smartphone ansehen. Keine Bestellfunktion." },
      "/cassa": { name: "Kasse", description: "Personal bestätigt Bar- oder Kartenzahlung und gibt Bestellungen an die Küche frei. Verwaltet auch Tische." },
      "/cucina": { name: "Küchenmonitor", description: "Echtzeit-Bestellungen: zuzubereitende Gerichte, Zutaten, Fertig-Meldungen und Ausgabe." },
      "/display": { name: "Gästeanzeige", description: "Zeigt Bestellnummern in Zubereitung und abholbereit mit Signalton." },
      "/sala": { name: "Service & Tische", description: "Kellner öffnen Tische, erfassen Bestellungen für die Küche; abgerechnet wird an der Kasse." },
      "/vetrina": { name: "Schaufenster", description: "Fotos, Videos und Gerichte mit Preisen auf eigenem Bildschirm samt Menü-QR-Code." },
      "/menu": { name: "Menüverwaltung", description: "Kategorien, Gerichte, Preise, Fotos, Angebote und Zutaten direkt bearbeitbar." },
      "/scorte": { name: "Lager & Allergene", description: "Verfügbarkeit von Zutaten, Mindestbestände, Allergene und Tiefkühlprodukte." },
      "/cerca-piatti": { name: "Gerichtesuche", description: "Suche im Katalog nach Name, Zutat oder Preisspanne." },
      "/clienti": { name: "Kundenkartei", description: "Kundenprofile, Historie, Vorlieben, Geburtstage und Treueaktionen." },
      "/admin": { name: "Lokal-Admin", description: "Logo, Sprachen, Bildschirme, PINs und gemeinsame Einstellungen." },
      "/manuale": { name: "Handbuch", description: "Durchsuchbare Anleitung für alle Funktionen und Einstellungen." },
    },
  },
  AR: {
    modulesTitle: "وضعان يمكن استخدامهما بشكل مستقل",
    modulesIntro: "يمكن استخدام Riviera Menu Suite للوجبات السريعة أو لخدمة المطعم أو لكليهما: لا يلزم تفعيل الوضعين معاً.",
    fastFoodTitle: "الوجبات السريعة فقط",
    fastFoodDescription: "يطلب العميل من الكشك ويدفع عند الصندوق ويستلم طلبه عندما تعرض شاشة العملاء أنه جاهز.",
    restaurantTitle: "المطعم فقط",
    restaurantDescription: "يأخذ النادل الطلبات على الجهاز اللوحي ويرسلها إلى المطبخ ويدير الطاولات والفواتير عند الصندوق. لا حاجة إلى كشك.",
    bothTitle: "الوجبات السريعة + المطعم",
    bothDescription: "المساران في المكان نفسه، مع قائمة مشتركة وطلبات مميزة برقم الطلب أو الطاولة.",
    cashTitle: "كاشير المنضدة والمكتب الخلفي",
    cashDescription: "كاشير يعمل باللمس ويمكن تشغيله بشكل مستقل: الطلبات والدفع الآن أو لاحقاً وتقسيم الحساب والخصومات وقوائم توصيل منفصلة. يجمع المكتب الخلفي الإيرادات ودفتر النقد والمبيعات وإعادة الطلب وإدارة القائمة.",
    ctaTablet: "جرّب الجهاز اللوحي للمطعم",
    ctaCash: "جرّب كاشير المنضدة",
    manualFastFood: "دليل الوجبات السريعة",
    manualRestaurant: "دليل المطعم",
    configFor: "إعداد مخصّص لـ {venue}", fallbackVenue: "هذا المطعم",
    eyebrowDemo: "بيئة تجريبية", eyebrowLive: "عرض البرنامج",
    subtitle: "منصة متكاملة لإدارة المطاعم", preparedFor: "عرض مُعدّ خصيصاً لـ",
    logoAlt: "شعار {venue}، الجهة المستفيدة من العرض",
    intro: "استكشف هذا الإعداد من Riviera Menu Suite: من القائمة إلى الطلب، ومن المطبخ إلى الصندوق، جرّب كل قسم من منظور العملاء والموظفين.",
    ctaRestaurant: "استعرض القائمة", ctaKiosk: "جرّب الكشك", ctaManual: "افتح الدليل",
    tourTitle: "مسار التجربة المقترح", statusSim: "يستخدم هذا المكان طلبات تجريبية محاكاة.", statusReal: "يمكن لهذا المكان استقبال طلبات حقيقية.",
    tourSim: "يمكنك اختيار الأطباق وتخصيصها على الكشك دون إرسال طلبات فعلية إلى الصندوق أو المطبخ.",
    tourRestaurant: "افتح طاولة في الصالة، أرسل الطلب إلى المطبخ وراجع الفاتورة في الصندوق.",
    tourFastFood: "اختر طبقاً على الكشك، أكّد الدفع في الصندوق وتابع التحضير في المطبخ وعلى شاشة العملاء.",
    tourCash: "افتح كاشير المنضدة، استقبل طلباً أو افتح طلباً من الطلبات المفتوحة، جرّب الدفع لاحقاً أو الدفع الآن ثم استعرض المكتب الخلفي.",
    pinNotice: "للأقسام المحمية اطلب رمز PIN من المسؤول. تتطلب الصالة رمز جهاز لوحي مصرح له. لا يتضمن هذا الرابط أي رموز.",
    realWarning: "💡 كل شيء جاهز للتجربة: النظام يعمل بشكل كامل. لتجربة جميع الوظائف دون استهلاك الورق، اترك الطباعة في وضع التجربة.",
    sectionsTitle: "استكشف أقسام المطعم", sectionsCount: "{n} أقسام · {venue}",
    accessStaff: "رمز الموظفين", accessTablet: "رمز الجهاز اللوحي", accessPublic: "وصول مفتوح",
    openPage: "افتح {name}", footer: "البرنامج: {software} · عرض مُعدّ لـ {venue}",
    returnLabel: "العودة إلى العرض", languageLabel: "اللغة",
    pages: {
      "/cassa-banco": { name: "كاشير المنضدة", description: "استقبل الطلبات وعدّلها وقسّم الحساب بالتساوي أو حسب الأصناف وطبّق الخصومات والهدايا أو أرسل الطلب للمطبخ للدفع لاحقاً. قوائم Deliveroo وJust Eat منفصلة." },
      "/back-office": { name: "المكتب الخلفي", description: "الإيرادات حسب طريقة الدفع ودفتر النقد والحسابات المغلقة وإعادة الطباعة وإعادة الطلب والمخزون والوصول إلى إدارة القائمة." },
      "/": { name: "كشك الطلبات", description: "يختار العميل الأطباق ويخصّص المكونات والإضافات ويستلم رقماً للدفع عند الصندوق." },
      "/menu-digitale": { name: "القائمة الرقمية", description: "فئات وصور وأسعار للتصفح على الهاتف بعدة لغات دون إرسال طلبات." },
      "/cassa": { name: "نقطة الصندوق", description: "يؤكد الموظفون الدفع نقداً أو بالبطاقة ويرسلون الطلبات المدفوعة إلى المطبخ، مع إدارة فواتير الطاولات." },
      "/cucina": { name: "شاشة المطبخ", description: "الطلبات لحظياً: الأطباق المطلوب تحضيرها، المكونات، تنبيهات الجاهزية والتسليم." },
      "/display": { name: "شاشة العملاء", description: "تعرض أرقام الطلبات قيد التحضير والجاهزة للاستلام مع تنبيهات صوتية." },
      "/sala": { name: "الصالة والطاولات", description: "يفتح النادل الطاولات ويضيف الأطباق ويرسلها للمطبخ، وتُغلق الفاتورة عند الصندوق." },
      "/vetrina": { name: "واجهة العرض", description: "صور وفيديوهات وأطباق مع الأسعار على شاشة مخصصة مع رمز QR للقائمة." },
      "/menu": { name: "إدارة القائمة", description: "تعديل الفئات والأطباق والأسعار والصور والعروض والمكونات من قبل الموظفين." },
      "/scorte": { name: "المخزون ومسببات الحساسية", description: "توفر المكونات وحدود إعادة الطلب ومسببات الحساسية والمنتجات المجمدة." },
      "/cerca-piatti": { name: "البحث في الأطباق", description: "بحث في الكتالوج حسب الاسم أو المكون أو نطاق السعر." },
      "/clienti": { name: "دليل العملاء", description: "ملفات العملاء، السجل، التفضيلات، أعياد الميلاد وبرامج الولاء." },
      "/admin": { name: "إدارة المطعم", description: "الشعار واللغات والشاشات والرموز والإعدادات المشتركة: مركز التحكم الكامل." },
      "/manuale": { name: "الدليل", description: "إرشادات قابلة للبحث للتعرف على جميع الميزات والإعدادات المتاحة." },
    },
  },
};