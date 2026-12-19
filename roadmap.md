# Intervento totem
- [x] Accesso clienti Totem con solo cellulare: PIN tolto da accesso/iscrizione; prove automatiche di riconoscimento e privacy, schermate provate a 1280×1800 e 499×737 senza iscrizioni reali.
- [x] Back Office: «Valori nutrizionali & Etichette» per qualsiasi prodotto: ingredienti con grammi, peso dopo la cottura, valori per 100 g e per pezzo, elenco ingredienti con allergeni in maiuscolo, etichetta 40 × 30 mm (unica, oppure Ingredienti + Valori) da condividere, scaricare o stampare. Ricette salvate per locale.
- [ ] Etichette: prova sull’iPad reale del passaggio dell’immagine all’app della stampantina Orgsta T003 e della stampa sull’adesivo 40 × 30 mm; QR code sull’etichetta proposto ma non realizzato.
- [x] Scorte: schermata chiara come la Cassa a tutta larghezza con tessere ordinate; data di scadenza facoltativa su ogni voce con avviso giallo/rosso e filtro «In scadenza». Provato nel locale demo su tablet, telefono e computer. Le date non entrano ancora negli avvisi email/WhatsApp dello Scadenziario.
- [x] Cassa: «Carta» manda l’importo al SumUp Solo e aspetta l’esito, con «Annulla POS e passa a Contanti»; numerino arancione lampeggiante su Ordini aperti e tessere in attesa che pulsano. Prove automatiche superate; pagamento e annullo reali sul Solo da provare al banco.
- [ ] Totem: un solo pulsante «Vai a pagare in cassa» al posto di Contanti/Carta; in attesa della scelta della scritta.
- [x] Cassa: sequenza Nuovo cliente, Ordini aperti, Qui, Asporto; comandi del Back Office larghi e bassi, senza testo verticale. Verificati su tablet 816×745, telefono 390×844 e desktop: apertura Spesa e ritorno Cassa senza scritture, 38 test superati, manuale aggiornato.
- [x] Cassa: Qui, Asporto, Ordini aperti e Nuovo cliente sulla stessa riga; Fattura accanto a Cucina, Paga conto e Archivia, con quattro pulsanti uniformi nella colonna del conto. Verificati su conto esistente a 817×745, 390×844, 360×780 e 1280×1800: nessun testo tagliato o scorrimento orizzontale, pagamento e bozza fattura aperti senza incassi o salvataggi; 38 test superati, manuale aggiornato.
- [x] Conto Cassa: barra sempre visibile, freccia con prodotti ancora sotto, righe compatte e conteggio. Provato conto salvato con accesso personale a 816×745, 390×844 e 1280×900: freccia scorre e scompare in fondo, conto riaperto dalla prima riga, pagamento visibile e nessuno scorrimento orizzontale o errore; 38 test superati, nessun incasso o prodotto modificato.
- [x] Back Office: Quadratura cassetto, Prima Nota e Resoconto inizialmente nascosti sotto tre pulsanti indipendenti; manuale aggiornato, 4 test contabili superati e apertura/chiusura provata con dati simulati. La verifica completa con sessione personale resta bloccata dal PIN non disponibile.
- [x] Scadenziario prodotti nel Back Office: lotti, quantità, date, note e archivio; avvisi a −3/−2/−1 giorni e pericolo alla scadenza, indipendenti dall’apertura fiscale ma con accesso valido. 25 test superati, schema verificato e build OK.
- [ ] Scadenziario: prova di salvataggio e rilettura nel vero Back Office sbloccato; manca il codice Titolare nel browser di prova (il PIN staff non lo sostituisce).
- [x] WhatsApp scadenziario semi-automatico: messaggi precompilati separati per i due destinatari, contatti per locale nel Back Office e pulsanti nell’avviso Cassa; sostituisce l’invio WhatsApp automatico rifiutato.
- [x] Contatti scadenziario e orario 07:30 configurabile a qualsiasi minuto; Dalla Prof precompilata, altri locali senza destinatari.
- [x] Email scadenziario automatica solo per Dalla Prof da info@dallaprof.food verso dallaprof2024@gmail.com: controllo programmato ogni ora al minuto 30 (centra le 07:30 ora italiana in ora solare e legale), invio una volta al giorno senza duplicati anche ad app chiusa, pulsante di prova nel Back Office, manuale e test aggiornati.
- [x] Giorni di anticipo allerta configurabili per singolo prodotto nello scadenziario (predefinito 3, intervallo 1–365), sincronizzati su avvisi a video, WhatsApp ed email automatica; prodotti esistenti impostati a 3 giorni.
- [x] Installazione dedicata: otto postazioni con conferma dispositivo, icona e istruzioni secondo il browser; Copia link/WhatsApp/Apri in Super Admin. Verificati percorsi reali su computer e telefono, istruzioni iPad, 25 test e assenza di errori; nessuna modalità offline o blocco dei ruoli aggiunto.
- [ ] Installazione: verificare l’aggiunta reale alla Home dopo pubblicazione e il pannello nel Super Admin sbloccato; servono dispositivi reali e accesso Master (la sessione automatica non concede accesso Master).
- [x] Promemoria finale: discutere dopo il calendario per prenotazioni di tavoli e prodotti, senza realizzarlo in questo intervento.
- [x] Presentazione: collegamento «Manuale Cassa» in alto e nella scheda Manuale per i locali con Cassa abilitata, nelle sei lingue, verso le istruzioni Cassa e Back Office.
- [x] Icone per sezione: logo del locale su sfondi distinti nei segnalibri e sulla Home; 10 pagine e Iemme verificati nel browser senza errori, PNG 64/180/192/512 e manifest corretti, 6 test superati, manuale aggiornato. Il rinnovo dei collegamenti Home va verificato sul telefono reale dopo pubblicazione.
- [x] Annullo scontrino da Ordini chiusi: pulsante «Annulla scontrino» con finestra riepilogo, riferimenti fiscali RT (quando Epson è attiva), motivazione, doppia spunta e slide rosso; storico conservato con badge «Annullato / Stornato», storno automatico in Prima Nota e cassetto contanti. Cambio PIN diretto in Back Office → Accesso Cassa e aiuto recupero PIN sul tastierino. Verificato nel browser senza alterare incassi reali e 26 test superati; prova fisica sull’Epson FP-81II RT ancora da fare sul posto.
- [x] Ordini aperti e Nuovo cliente allineati alla colonna Nuovo conto, uguali e alti 78 px; bordi verificati nella cassa aperta a 817×745, 390×844 e 1280×1800, apertura conto e Nuovo cliente provati senza incassi. Corretti i quattro controlli obsoleti, tutti i 348 test passati; manuale aggiornato, build OK.
- [x] Cassa Banco: Ordini aperti blu e Nuovo conto verde, più grandi; Archivia grigio-blu pieno; Indietro grande e slide rosso condiviso per eliminazione in Cassa e Back Office, manuale aggiornato. Verificati nel conto reale i comandi, apertura/annullamento finestra, tocco e trascinamento incompleto su iPad e telefono senza eliminare dati; conferma completa coperta dai test.
- [x] Cassa chiusa: sfondo scuro statico, slide senza pillola né accesso PIN; grigio più evidente in Cassa Banco e Back Office, manuale aggiornato; apertura reale verificata nel browser a 817×745, 390×844 e 1280×1800 senza ordini creati o errori. Build OK; 7 controlli passati, 4 controlli accesso preesistenti bloccati dal mock requireCashAccess non aggiornato. Consumo elettrico non misurato sul dispositivo.
- [x] Presentazione: avviso sulle prove reso più amichevole («💡 Tutto pronto per le prove…») in tutte e 6 le lingue, verificato nel browser in italiano, inglese e arabo; manuale aggiornato.
- [x] Tablet: «Cameriere 1» automatico all’attivazione Ristorante o Fast Food + Ristorante senza tablet, rinominabile da Admin; attivato solo su Iemme, accesso e blocco Sala verificati senza errori; 18 test automatici e verifiche delle nuove modalità superati.
- [x] Modalità demo: ordini reali dal totem attivi di default per tutti i locali esistenti e futuri (resta la possibilità di tornare a «Solo simulazione» da Super Admin). Manuale aggiornato.
- [x] Cucina: anche «💶 Cassa» raccolto sotto l’ingranaggio «Impostazioni»; in alto resta solo «🥤 Bibite». Manuale aggiornato e prove automatiche superate.
- [x] Totem: corretto il contrasto al passaggio del mouse sui pulsanti con scritta gialla (categorie, strisce, offerte, consigliati e fedeltà); impostata la «◧ Colonna a sinistra» come disposizione predefinita per tutti i nuovi locali e attivata su Iemme System; manuale aggiornato.
- [x] Gestione menu: Cerca piatti, Admin, Manuale, Cucina, Totem, Testo grande, Traduci menu con IA, scelta «I piatti: Sotto alla categoria / In una pagina a sé» ed Esci raccolti sotto l’ingranaggio «Impostazioni»; testata pulita e manuale aggiornato.
- [x] Display: Totem rimosso, avvio automatico suoneria con ripiego al primo tocco se richiesto dal browser, auguri a destra in fascia separata da Pronto; manuale aggiornato, 4 prove automatiche superate e display verificato a 817×745, 1080×1920 e 390×844 senza errori. Chrome richiede il primo tocco quando blocca l’audio automatico.
- [x] Cucina: tutti i comandi sotto Impostazioni, tranne Bibite e Cassa; numerazione aperta dentro il menu senza sovrapposizioni, manuale aggiornato. 18 prove automatiche superate e menu isolato verificato su computer e telefono senza errori; pagina completa protetta dal PIN personale.
- [x] Cassa: tutti i comandi (Schermo, Cucina, Totem/Sala, Gestione, Testo, Stampanti, Fiscale, Cucina affiancata ed Esci) raccolti sotto «Impostazioni»; in barra resta solo l’ingranaggio. Miniatura Display spenta di default. Manuale aggiornato, 9 prove automatiche superate e menu isolato verificato nel browser su computer e telefono senza errori; Cassa completa sbloccata da verificare col PIN personale.
- [x] Presentazione: software e destinatario distinti, senza attribuire sviluppo o partnership; manuale aggiornato, Iemme System verificato su computer e telefono, collegamento al manuale funzionante e 11 prove superate.
- [x] Eliminazione locale da Super Admin: doppia conferma nome/password Master, cancellazione atomica con cascata solo del locale scelto, locale principale protetto e manuale aggiornato; prove automatiche e accesso protetto verificati.
- [ ] Eliminazione locale: prova completa nel vero Super Admin sbloccato su un locale temporaneo; manca la password Master nel browser e la connessione di prova non ha permesso di eseguire la cancellazione protetta.
- [x] Riviera Menu Suite: marchio aggiornato nei titoli, nell'app installabile e nel progetto, senza cambiare le insegne dei locali.
- [x] Presentazione pubblica per locale: descrizioni e link alle sezioni, condivisione da Admin e Super Admin, PIN non pubblicato; verificati Dalla Prof e Da Mario, menu e accesso Cassa con PIN, computer e telefono; manuale aggiornato.
- [ ] Presentazione: provare il pulsante condivisione nel vero Admin/Super Admin sbloccato; manca il PIN/password nel browser di prova. Copia verificata con test del pulsante.
- [x] Nuovi locali: menu iniziale facoltativo con 6 categorie, 21 piatti e ingredienti indipendenti; scelta accesa in Super Admin, limite demo a 21 con ordini simulati, manuale aggiornato. Creazioni complete, vuote e indipendenza dei prezzi provate nel database senza lasciare locali di prova; 13 prove automatiche superate, anteprima senza errori.
- [ ] Menu iniziale: creazione dal vero pannello Super Admin e rilettura sul Totem; serve l’accesso con password Master nel browser di prova.
- [x] Corretto il collegamento condiviso della sessione tra Cassa, Cucina e Totem durante gli aggiornamenti dell’anteprima, senza modificare PIN o ordini.
- [x] Testi selezionabili e copiabili nei pannelli del personale, anche a schermo intero; blocco mantenuto sul Totem e sugli schermi clienti. Manuale aggiornato.
- [x] Cassa → Fiscale: pulsante «Chiudi e torna alla cassa» in fondo alla finestra, provato nel browser (apertura, chiusura, 171 prove superate, build OK).
- [x] Cassa → Fiscale: configurazione separata Epson FP-81II RT per locale/dispositivo, controllo accesso personale, lettura stato e prova non fiscale confermata; blocco su documento aperto, nessun ritentativo automatico. Manuale aggiornato; 170 test superati, pannello isolato provato con risposte simulate a 817×745, 390×844 e 1080×1920; build OK.
- [ ] Epson FP-81II RT: verifica completa nella Cassa sbloccata e prova sul registratore reale; mancano indirizzo IP, accesso personale nel browser di prova e collegamento dalla rete del locale. Vendite, apertura/chiusura e riapertura fiscale non implementate, restano in Cassa Pro.
- [x] Cassa: apertura in primo piano e chiusura nascosta in Gestione, sessione locale non fiscale; 7 prove automatiche superate e controlli isolati verificati nel browser su 1080×1920 e 390×844, inclusa persistenza dopo ricarica. Prova completa nella Cassa protetta da completare con il PIN personale; collegamento fiscale non implementato.
- [x] Admin e sottocategorie con icone rotonde colorate 3D come Gestione menu; comandi invariati, 33 prove superate e navigazione verificata nel locale di prova su computer e telefono.
- [x] Lingue tedesco e arabo accendibili da Admin; barra lingue/orologio compatta su telefono; pulsante chiosco accanto al logo.
- [x] Cuoricino Lovable via da tutto il progetto: icona dei preferiti/schermata Home sostituita col logo aziendale e badge «Edit with Lovable» nascosto sul sito pubblicato. L'icona ora segue da sola il logo: indirizzo pubblico /api/public/icon che serve il logo corrente (verificato byte per byte), così cambiandolo da Admin l'icona si aggiorna entro pochi minuti senza chiedere in chat; manuale aggiornato.
- [x] Schermo diviso in Cassa: pulsantino «▦ Cucina» mostra il tabellone cucina accanto agli incassi (tabellone condiviso in kitchen-board.tsx, scelta ricordata sul dispositivo); manuale aggiornato, 78 prove automatiche superate, pagine senza errori. Prova della divisione nelle pagine sbloccate in attesa del PIN del personale.
- [x] Tutti i comandi del personale in fila in alto come pulsantini identici (Cucina, Cassa, Admin), numerazione ordini aperta dal pulsantino «🔢 Numeri»; manuale aggiornato, 78 prove automatiche superate e fila verificata nel browser a due formati schermo.
- [x] Pulsantino di scambio fra Cucina e Cassa: «💶 Cassa» in Cucina e «🍳 Cucina» in Cassa, manuale aggiornato e due prove automatiche superate.
- [x] Miniatura spostabile, ridimensionabile e trasparente su Cucina e Cassa; regolazioni separate sul dispositivo, manuale aggiornato e nove prove automatiche superate. Pagine senza errori; prova delle miniature nelle pagine sbloccate in attesa del PIN del personale.
- [x] Miniatura Display configurabile separatamente per Cassa e Cucina da Admin; schermo intero senza password sulle due pagine; manuale aggiornato e 19 prove automatiche superate. Display verificato su computer e tablet senza errori; verifica nelle pagine sbloccate da completare con il PIN del personale.
- [x] Numerazione in Cucina e Admin: reset a 01, scelta prossimo numero, avviso e conferma, protezione personale; sei prove automatiche superate, permessi verificati senza cambiare la numerazione reale.
- [x] Pulsante di attivazione suoneria sul Display e ripresa dell'audio prima delle note; verifica del tocco e dell'audio nel browser.
- [x] Spunta «consegnato» per ogni piatto in cucina, con conteggio «1/2 consegnati» e interruttore proprio in Admin; provata pagando un ordine in Cassa, segnando le consegne e ricaricando la pagina. Corretto anche il pannello Admin che mostrava «Acceso» anche quando la funzione era spenta (stesso difetto per linea tra i piatti e scritta in alto).
- [x] Spostate le sei sezioni da Menu ad Admin; verificati accesso con PIN, apertura di ogni sezione e ritorno a Menu, senza errori. Impostazioni e protezioni invariate.
- [x] Cambio PIN personale e codice locale uscita chiosco da Gestione menu; verificati rifiuto PIN attuale errato, nuovo accesso e uscita delle altre sessioni, salvataggio locale dopo ricarica; codici originali ripristinati dopo le prove.
- [x] Spostamento e ingrandimento del logo dentro la forma; ripristino, salvataggio, rilettura e visualizzazione in home verificati dal pannello con PIN, preservando logo e descrizione.
- [x] Dimensione e forma del logo (originale, tonda, ovale, cuore), descrizione ingrandibile e formattabile; salvataggio, rilettura e home verificati dal pannello con PIN su tre formati, mantenendo logo e testo esistenti.
- [x] Logo aziendale e descrizione nella home, configurabili da Gestione menu; caricamento, salvataggio, rilettura e rimozione verificati dal pannello con PIN.
- [x] Titoli personalizzabili per categoria nelle quattro lingue; salvataggio, rilettura e visualizzazione sul totem verificati dal pannello con PIN.
- [x] Correggere scelta qui/asporto e carrello consigliati (verificato cliccando: piatto in evidenza → scelta Mangia qui/Asporto → piatto aperto).
- [x] Aggiungere lingue cliente (barra più grande, IT/EN/FR/ES provati) e descrizioni modificabili.
- [x] Mantenere pagamento confermato dal personale; contanti/carta e conferma ordine.
- [x] Chiosco e pannello /admin ("Attiva modalità chiosco", uscita con 5 tocchi + PIN).
- [x] Verificare prove e pagine (home, piatti in evidenza, lingue, scelta qui/asporto provati su 4 formati schermo).
- [x] Piatti del pannello Menu subito sotto la categoria aperta, con scelta "pagina a sé"; apertura, chiusura e memoria della scelta verificate cliccando.
- [x] Temi delle ricorrenze (Natale, Halloween, San Valentino, Pasqua, mamma, papà, stagioni) con colori, decorazioni, auguri, acceso a mano o automatico.
- [x] Ordine categorie riunito in Gestione menu; eliminata la pagina separata (ora "pagina non trovata"), sezione apribile con frecce e Salva ordine verificata cliccando.
- [x] Limite extra, scelte obbligatorie (min/max), menu combinati e pagina suggeriti con offerte; provato sul totem.
- [x] Suoneria «parzialmente pronto» separata da quella «ordine pronto» (default: fischio) e fischio aggiunto all'elenco; provata con ordine reale: avviso al tabellone (fischio), Pronto (campanello), cambio e persistenza della scelta da Admin.
- [ ] Da provare sul posto: schermo intero sul tablet vero, stampa Epson, incasso reale al POS.
- [x] «Chiudi i piatti» esce solo dalla categoria: la lista «Categorie e piatti» resta aperta e la visuale non torna in cima; provato cliccando con la visuale in due posizioni diverse.
- [x] Ingrandimento del testo in Gestione menu e Admin con quattro livelli (Normale, Grande, Molto grande, Enorme) ricordati sul dispositivo; provato cliccando: grandezza base 18,96 → 23,70 → 28,44 → 34,13 px, scelta salva dopo la ricarica, totem rimasto alla grandezza di fabbrica.
- [x] Card dei menu sul totem: tolta la vocetta «o» davanti ai piatti, nome del menu in cima alla card e più grande, titoli allineati; badge «Top» spostato sotto il titolo e colore al passaggio del mouse reso leggibile; provato aprendo la sezione Menu in offerta.
- [x] Modalità ristorante (passo 1): il Super Admin sceglie la modalità del locale con tre pulsanti in licenza — Solo Fast Food, Solo Ristorante, Fast Food + Ristorante (mai «ibrido»); la scelta compare nell'elenco dei locali e tutti partono da Solo Fast Food.
- [x] Modalità ristorante (passo 2): sezione «🍽️ Ristorante: tavoli, coperto e tablet» in Admin, visibile solo nei locali ristorante; numero tavolo obbligatorio, coperto a persona con prezzo, piatti tutti insieme o per portate, campanella e messaggi, tablet con PIN di 4 cifre reimpostabile; tre prove automatiche superate.
- [x] Modalità ristorante (passo 3): schermata «/sala» per i camerieri con PIN del tablet, nome sempre visibile, cambio IT/EN, griglia tavoli, coperti, comande inviate in cucina; cucina con «Tavolo X · Y pers.» e piatto pronto; cassa con «Tavoli aperti», coperto nel conto e chiusura Contanti/Carta; 94 prove automatiche superate e servizio completo provato nel browser (login, comanda, pronto, portato, conto chiuso).
- [ ] Modalità ristorante (passo 4): campanella dalla cucina alla sala, messaggi veloci cucina↔cameriere e portate divise con «Porta tutto insieme»; poi varianti/ingredienti nella comanda del cameriere.
- [ ] Da pubblicare: modalità ristorante completa sul sito online (l'utente decide quando).
- [x] Ingrandimento del testo anche in Cucina e Cassa col pulsante «🔠» in alto (ogni tocco sale di un livello, poi riparte dal normale) e due livelli in più, Gigante e Massima; provato cliccando in cucina e in cassa: 18,96 → 23,70 → 28,44 → 34,13 → 41,72 → 49,30 px e ritorno, nessuna riga tagliata e nessuno scorrimento laterale; manuale aggiornato e 106 prove automatiche superate.
- [x] Descrizione azienda: due misure in più («Gigante» e «Colossale»), cursore fino a 8 e prova nel locale di prova con anteprima a schermo intero senza sovrapposizioni; manuale aggiornato.

- [x] Finestra del menù compatta, ingredienti/extra a 20 pixel e Conferma e avanti fisso: Classico con Pitagora provato a 1080×1920 senza scorrimento e a 390×844 con comandi visibili; scelta extra e passaggio al contorno verificati, manuale aggiornato.
- [x] Finestre brevi di caffè e panini singoli centrate; elenchi lunghi occupano lo spazio verso l’alto, menù a passaggi invariati. Provati caffè, Picasso e Classico con Pitagora sul totem e lista lunga su telefono; manuale aggiornato, 20 prove superate.
- [x] Traduzioni complete in 6 lingue (IT, EN, FR, ES, DE, AR) per il menu dimostrativo (6 categorie, 21 piatti, 51 ingredienti e lingue attive su Iemme System e nuovi locali) e selettore lingua nella pagina `/presentazione` con pulsante fluttuante tradotto.
- [x] Presentazione: spiegazione delle modalità separabili nelle sei lingue e pulsanti di prova Totem/Tablet dinamici secondo la modalità del locale.
- [x] Manuali: guide Fast Food e Ristorante separate, selettore e collegamenti dedicati, ricerca/stampa/download solo della guida scelta; 19 prove automatiche e verifica browser su Iemme System (computer, telefono, arabo RTL) superate.

## Cassa Banco — sviluppo per fasi
- [x] Ordini aperti a tutto schermo con ritorno alla cassa, dettaglio prodotti e menù distinti dai piatti singoli, con ingredienti e componenti disponibili; 8 test superati, apertura conto e ritorno verificati nella schermata isolata a 817×745, 390×844 e 1280×1800. La prova con conti salvati reali resta nel controllo con PIN sotto.
- [x] Dettaglio prodotti con aggiunte/sottrazioni e quantità, righe riapribili, tessere più grandi con ingredienti; nome e persone facoltativi con progressivo condiviso. Controlli provati con menu reale a 817×745, telefono e computer; prezzi e salvataggio coperti da test.
- [x] Prima fase: interfaccia chiara, categorie e prodotti a pagine, carrello modificabile, conti aperti persistenti con revisione, 32 colori e colore libero, accesso personale e attivazione Super Admin (anche autonoma), Dalla Prof abilitata. 36 test superati; schermata isolata con menu reale verificata su tre formati.
- [x] Incassi in contanti o carta: ogni pagamento registra lo scontrino di banco non fiscale, le righe pagate restano visibili barrate con «PAGATO», totale con incassato/da pagare e chiusura del conto saldato; importo calcolato nel database dai prezzi salvati, con test e manuale aggiornati.
- [ ] Cassa Banco: prova completa dell’incasso con PIN reale sul locale (salvataggio, pagamento, scontrino stampato, chiusura) e controllo nel vero Super Admin; bloccata dalla mancanza delle credenziali attuali nel browser di prova.
- [x] Conti persistenti con revisione per modifiche concorrenti, colori personalizzati delle tessere, dettagli prodotto con aggiunte/sottrazioni e quantità; provati con menu reale.
- [ ] Prodotti e listini delivery separati (Deliveroo, Just Eat) con commissione configurabile.
- [x] Pagamenti parziali, divisione conti (Alla romana e Alla genovese con quantità parziali), omaggi, sconti (1 € ogni 10 €, Gold/percentuale, importo fisso) e layout iPad con tasto unico «Paga conto» sempre visibile.
- [ ] Fiscalità: reparti verificati, scontrini per quota, annulli, chiusura e inattività; richiede documentazione e prove sulla Epson del locale.
- [ ] Fatture separate: XML validato e collegamento ai documenti; richiede conferma procedura contabile e canale di invio.

- [x] Deliveroo: 123 prodotti in 19 sottocategorie, interfaccia turchese e Pagamento Deliveroo separato, listino modificabile da Gestione menu. 52 controlli automatici superati, categorie/dettaglio/pulsante verificati in schermata isolata con listino reale a 817×745 e 390×844, senza errori.
- [x] Deliveroo: Bubble tea Pesca e Tropical blue confermati a 6,00 € e rimessi in vendita (migrazione 0062); listino verificato nel database.
- [x] Deliveroo: menù hamburger in vendita a 18,36 € (1 persona) e 36,72 € (2 persone), senza elenco di scelte nel listino: il cliente compone su Deliveroo (migrazione 0063).
- [ ] Deliveroo: incasso completo dalla Cassa Banco sbloccata e prova stampa reale; servono PIN del personale e stampante locale.
- [x] Cassa Banco: gli ordini del Totem compaiono negli Ordini aperti con scritta «Dal Totem · Ordine NN», cornice tratteggiata grigia e pagamento rimasto alla Cassa classica; Deliveroo e Just Eat spostati in fondo alla striscia categorie; categoria Burger ora marrone per non confondersi con l'arancione Just Eat. 5 test nuovi superati, build OK; schermata con PIN reale da verificare.
- [x] Cassa Banco: apertura, modifica, annullamento e incasso completo degli ordini del Totem direttamente in Cassa Banco (con invio automatico in Cucina al saldo, stesso numero d’ordine e prevenzione doppi conteggi in Cronologia venduti e Report riordino).
- [x] Cassa Banco: ordini aperti Totem filtrati alle ultime 12 ore, nuova Cronologia venduti con ricerca/date/ristampa e pagina separata Report riordino materie prime (/report-riordino) per pani/basi, carni e dolci.
- [x] Cassa Banco: sostituito il tasto «Salva» con «Invia in cucina (Paga dopo)» / «Aggiorna comanda cucina» e «Paga conto» (invio in Cucina al saldo solo se non già inviato), badge «In cucina · Da saldare» / «In cassa · Da inviare» negli Ordini aperti; 35 test automatici superati e build OK.
- [x] Cassa Banco: recuperato spazio in alto nella schermata prodotti e nelle finestre dei piatti; «Torna al banco» resta visibile durante lo scorrimento delle categorie Deliveroo e Just Eat. Manuale aggiornato; grafica effettiva verificata in modo isolato a 817×745, con 12 tessere visibili e pulsante ancora presente dopo lo scorrimento. La cassa sbloccata resta da provare col PIN reale.
- [x] Nome delivery e ritorno separati dallo scorrimento; demo aggiornata nelle sei lingue con Cassa Banco e Back Office dove abilitati; manuale aggiornato. Demo IT/EN e manuale verificati dal browser; disposizione categorie verificata isolatamente a 817 e 390 px. Verifica della cassa sbloccata bloccata dal PIN personale non disponibile.
- [x] Cassa Banco: slide «Apertura» attivo su Dalla Prof, «Chiudi cassa» accanto a «Back Office» nella rotella, finestra di chiusura ben leggibile.

- [x] Cassa Banco: Asporto sempre azzurro; Paga dopo, Paga conto e Archivia con icona uguali e affiancati nello spazio attuale. Manuale aggiornato, 30 test superati, verificati conto reale, tre pulsanti 81×78 px su iPad, finestra Archivia e pagina pagamento senza confermare operazioni.
- [x] Cassa Banco: rotella Back Office in alto a sinistra sopra la fascia dello scontrino fiscale; «Nuovo conto» diventa «Nuovo cliente» in verde chiaro; «Ordini aperti» e «Nuovo cliente» gemelli allineati a destra. Manuale aggiornato e barra provata senza testo tagliato. I tre controlli Cassa e quello Display sono stati riparati con assenso dell’utente; suite completa verde.

# Riviera Fattura
- [ ] Abilitazione per locale in Super Admin, spenta di default e invisibile in cassa quando spenta.
- [ ] Interfaccia autonoma Riviera Fattura con dati emittente, clienti, bozze, XML e copia di cortesia.
- [ ] Apertura della fattura dalla cassa con le righe del conto, senza emissione RT automatica o duplicazione incassi.
- [ ] Controlli permessi, calcoli e flusso reale; aggiornamento manuale.

# Unificazione Cassa
- [x] Collegamenti diretti Back Office e Cassa in Scorte, Gestione menu, Manuale, Riviera Fattura e Presentazione, rispettando le abilitazioni del locale.
- [x] Cassa Banco sostituisce la vecchia schermata su /cassa; /cassa-banco reindirizza mantenendo locale, parametri e ancoraggio, verificato su Dalla Prof e Iemme.
- [x] Navigazione, presentazione e manuale aggiornati; apertura reale e Ordini aperti provati senza incassi, 43 test superati, build OK. Chiarito che apertura tavoli e vista liberi/occupati restano in Sala.

- [x] Nome unico «Cassa»: aggiornati testi, collegamenti, titoli, icone installabili, presentazione nelle sei lingue, messaggi e manuali; funzioni e vecchi indirizzi invariati.

# Pulsanti Back Office
- [x] Pulsanti uniformi e allineati su computer e telefono; Quadratura cassetto, Prima Nota e Resoconto in schermate dedicate con ritorno. Verificati i sei percorsi con accesso personale, senza errori; 7 test superati.

# Guida verifica fatture
- [ ] Nuvoletta dettagliata, collegamento al portale ufficiale con SPID e copia estremi; nessun invio o esito automatico, controlli esistenti invariati.
- [ ] Manuale aggiornato e verifica su computer e telefono.

# Stampanti: predefinito e collegamenti
- [x] Registratore fiscale predefinito solo per Dalla Prof: 192.168.1.253, HTTPS e modalità fiscale attiva; impostazioni salvate preservate.
- [x] Collegamento alla pagina IP su tutte le stampanti fiscali, Banco/Totem, Cucina e aggiuntive, anche nell’avviso di recupero fiscale; segue IP e protocollo modificati.
- [x] Manuale aggiornato; 35 test superati, Back Office sbloccato verificato su tablet e telefono, pagina IP aperta in nuova scheda con risposta simulata senza stampe reali; build OK. La fiducia del certificato sull’iPad reale resta da confermare sul posto.

# Cassa senza PIN
- [x] Entrata rapida con scorrimento ripristinata: PIN una sola volta per dispositivo, poi riconosciuto; «Richiedi PIN del personale» la spegne. Prove automatiche e a schermo superate.

# Scontrino di emergenza
- [x] Pulsante proprio nel Back Office con i comandi del tastierino Epson RT (dal manuale ufficiale) e stampa su foglio A4; manuale aggiornato.
- [x] Cassa: tasto «Importo libero» nella colonna categorie (tastiera, descrizione, IVA ricordata, salvataggio come articolo) con scelta a ogni salvataggio se mostrare l’articolo anche sul Totem. Provato a schermo su Iemme tranne il salvataggio come articolo (locale demo al limite di piatti) e la stampa fiscale per reparto.
- [x] «Importo libero» rifatto: tastiera al posto dei piatti con conto visibile, toni neutri senza verde, IVA 5% tolta dalla Cassa; provato a schermo su tablet, telefono e schermo largo (salvataggio nel menu non provato fino in fondo: locale demo al limite di piatti).
- [x] Tolta la pagina doppione «Cassa Banco» dall'elenco delle pagine; i vecchi segnalibri /cassa-banco aprono ancora la Cassa.
- [x] Cassa: griglia con almeno sei posti per pagina, misure azzerate ignorate e ricollegamento dopo Importo libero/Ordini aperti/pagamento. 28 test superati; Cassa sbloccata di Iemme verificata su tablet, telefono, rotazione, ritorno dall’importo libero e altezza ridotta durante ricerca, senza modificare conti o incassi. Anteprima senza errori.
- [x] Cassa: nessuna finestra dopo emissione fiscale automatica riuscita; ricevuta manuale e avvisi conservati. 33 test superati; a schermo verificati saldo, quota parziale, errore RT e modalità non fiscale con risposte simulate. Prima prova non isolata: incasso di 12,50 € nel locale demo Iemme.
- [x] Cassa: cassetto contanti aperto con lo scontrino in contanti (non con carta) e comando «Apri cassetto» sotto la rotella; provato a schermo con stampante simulata, non sul cassetto reale.
- [x] Scontrino fiscale: dicitura JUST EAT e DELIVEROO al posto di CARTA DI CREDITO (sempre pagamento elettronico); verificato con i test, non sul registratore reale.
- [x] Cassa: «Chiudi cassa» spostato all'estrema destra della barra sotto la rotella, staccato dagli altri comandi.
- [x] Quadratura cassetto: fondo, spese e prelievi spostati lì, movimenti modificabili, tastierino a schermo al posto della tastiera del tablet anche per sconti, commissioni, persone e prenotazioni. Provato a schermo su Iemme: movimento aggiunto, corretto ed eliminato; tastierino su persone, prenotazione e commissione. Sconti in pagamento e quantità «Crea il tuo» non provati a schermo.
- [x] Importo libero: descrizione in una finestra ancorata in alto (la tastiera del tablet non la copre) e vendita a peso con peso e prezzo al kg; provato a schermo nel locale demo, non su iPad reale.
- [x] Cassa: riferimento del conto e descrizione dell'importo libero con scelte rapide e tastiera disegnata a schermo (la tastiera dell'iPad non si apre più); provato a schermo nel locale demo, non su iPad reale.
- [x] Tastiera a schermo su tutti i campi di testo delle pagine del personale (al tocco), note dei piatti in Cassa senza frasi rapide; provato a schermo con tocco simulato in Cassa e Scorte, non su iPad reale.

# Scorte e allergeni
- [x] Dalla Prof: refusi corretti (Salsa rosa, Topping amaretto), toast collegati al Pancarrè, voci Cheesecake e Cuore caldo aggiunte; ricerca in Scorte senza accenti. Allergeni dei due dolci da confermare sull'etichetta.
- [x] Scalo automatico delle scorte alla vendita: Pancarrè a fette (2 toast normali, 3 Plus) e pannello «Scalo automatico» in Scorte per ogni piatto. Provato nel locale demo: 10 → 4 con 3 porzioni, 8 dopo la modifica, 10 dopo l'annullo; pannello provato a schermo. Da inserire le fette in magazzino a Dalla Prof.
- [x] Scorte «A peso» per tutti gli ingredienti: carico a sacchi, soglia in kg e grammi scalati per piatto in un cassetto; Patatine fritte di Dalla Prof impostate (260/200/100 g, sacco 2,5 kg). Provato nel locale demo a schermo (10 kg, +1 sacco = 12,5 kg) e con una vendita annullata (12,5 → 11,75 → 12,5 kg). Da inserire i sacchi in magazzino a Dalla Prof; le patatine aggiunte come extra non scalano.
- [x] Patatine come extra: campo «➕ Aggiunto come extra» nel cassetto di ogni voce (100 g per le Patatine fritte di Dalla Prof), toast tolti dall'elenco dei piatti; «Fuori frigo» tolto dalle due acque minerali.

# Terminale POS nel Back Office
- [x] Riunite SumUp e Air in Terminale POS tra Stampanti & Fiscale e Scontrino di emergenza, rimossi i vecchi accessi; manuale aggiornato, 12 test superati e apertura verificata nel vero Back Office Iemme senza modificare impostazioni o incassi.

# SumUp Solo: abbinamento e controllo
- [x] Campo codice temporaneo e abbinamento protetto nel Back Office; controllo ultimo stato senza addebiti o stampe, manuale aggiornato.
- [x] Nove test automatici superati, anteprima senza errori; accesso e apertura della sezione verificati nel Back Office Iemme senza modifiche.
- [ ] Prova a schermo del codice e del controllo con account SumUp configurato: serve l’accesso titolare del locale; Iemme non ha un account collegato.
- [ ] Abbinamento e controllo sul Solo reale: serve il codice generato sul dispositivo e accesso del titolare.

# Totem: pulsante unico
- [x] Nel carrello del Totem un solo pulsante «Conferma l'ordine e vai a pagare in cassa» in sei lingue; contanti o carta si scelgono in Cassa e il talloncino non riporta più il metodo.

# myPOS BCC
- [x] Metodo in Cassa con conferma della transazione tramite slide completo, mai un semplice tocco.
- [x] Incassi e storni separati in Resoconto, Quadratura e Prima Nota; etichette nello storico e fiscale elettronico senza apertura cassetto.
- [x] Test e verifica a schermo su computer e telefono senza addebiti reali, manuale aggiornato. Stampa e pagamento reali da verificare nel locale.

# Tastiera stile smartphone
- [x] Maiuscola iniziale disattivabile, ritorno al minuscolo, doppio tocco per bloccare; 18 prove superate, verifica nella Cassa su computer e tablet senza salvataggi, manuale aggiornato.

## Tastiera: sensibilità al tocco
- [x] Tocco immediato senza doppie lettere, riscontro visivo e cancellazione continua: 27 prove superate; Cassa verificata su computer e tablet 817×745, con tocco simulato e micro-spostamento, senza salvare. Build OK; sensibilità sul tablet fisico da provare dopo pubblicazione.

## Riviera Fattura: guida all'invio
- [x] Guida in 4 passi (scarica, apri il sito, Trasmissione, trascina e invia) al posto della nuvoletta; manuale aggiornato; prove automatiche superate. Aspetto a schermo non verificato: l'unica fattura preparata è di Dalla Prof e richiede il PIN del locale.

## Correzione trasmittente fattura
- [x] XML e nome file con codice fiscale del trasmittente, test e manuale; prove superate.
- [x] Trasmittente corretto della RF-3/2026 scartata verificato sul documento salvato; numero RF-3/2026 e data 11/12/2026 conservati.

## Numerazione annuale Riviera Fattura
- [x] Ripartenza da 1 negli anni successivi; nuove casse senza numero iniziale e blocco prima della prima fattura. Dalla Prof conserva anno iniziale 2026 e numero 3; gli altri locali restano non configurati.
- [x] 12 controlli SQL sulla funzione effettiva e 21 prove su fatture e guida superati; manuale aggiornato, build OK. Campo con tastierino non verificato sul tablet fisico.

## Aggiunte in cucina e unione conti
- [x] Mini-comanda agganciata al conto quando la comanda è già evasa: riquadro «Aggiunta», invio delle sole voci nuove, conto e scontrino unici; invio automatico al pagamento.
- [x] «Unisci a…»: voci non pagate e residuo passano a un altro conto, incassi fermi sul conto di partenza.
- [x] 12 prove automatiche e prova completa nella Cassa demo Iemme (comanda, evasione, aggiunta, unione, incasso in contanti da 19,00 €, cucina). Stampa della mini-comanda sulla stampante reale non provata.
- [ ] Unione fra tavoli della Sala e da conto del banco a tavolo: non realizzata, da decidere con il titolare.

## Numerazione clienti e persone in Cassa
- [x] Nuovo conto con 1 persona di partenza.
- [x] I numeri «Cliente N» dei conti eliminati per ultimi tornano disponibili (controllo eseguito sul locale demo); Dalla Prof riportata a Cliente 6, confermato dal titolare.

## Scorte: bevande, caffetteria e consegne
- [x] Dalla Prof: 22 bibite, 4 Bubble tea e 6 voci di Caffetteria in Scorte, a pezzi, con 1 pezzo scalato a ogni vendita in Cassa. Giacenze a zero: le inserisce il titolare.
- [x] Scalo anche dalle vendite Deliveroo e Just Eat (bibite, bubble tea, toast, patatine, hamburger), regolabile dal cassetto di ogni voce; provato sul locale demo con un ordine di prova (10 → 4 → 10) e a schermo.
- [x] Voci solo magazzino fuori dai «Crea il tuo»; manuale aggiornato; 36 prove superate.
- [ ] Da confermare col titolare: cialde per ogni bevanda di caffetteria, vino a bottiglia, «Patate Fritte» Just Eat a 200 g; Prosecco, Spritz e Analcolico non contati.

## Scorte: categorie a cassetto
- [x] Ogni categoria si chiude e si riapre (ricordato sul dispositivo), con «Chiudi tutte» / «Apri tutte» e avviso ⚠️ sulle categorie chiuse.
- [x] Bevande, Bubble tea e Caffetteria in fondo all'elenco.
- [x] Spostamento di una voce in un'altra categoria dalla sua tessera, con conferma a schermo.

## Scorte: ingredienti mancanti
- [x] Toccando un ingrediente «non ancora in archivio» si sceglie subito la categoria (esistente, Altro o nuova); la categoria si apre e viene portata a schermo.

## Cassa: prezzi delivery prima dello scontrino
- [x] Prezzo di ogni piatto Deliveroo / Just Eat modificabile dal conto, con ritorno al listino.
- [x] Voce «Aggiustamento» in più o in meno con importo da digitare, fuori dalla cucina e come SCONTO sul fiscale se in meno.

## Messaggi del registratore fiscale
- [x] Rimossi i rimandi a Cassa Pro dagli avvisi e dai pannelli fiscali; controlli su stato incerto e documenti aperti invariati, istruzioni aggiornate. 37 prove automatiche superate. Nessun comando inviato alla Epson reale.

## Articoli creati dalla Cassa
- [x] Scelta della categoria senza preselezione; destinazione «Articoli da Cassa» quando non specificata, coperta da test.
- [x] Yogurt spostato in «Yogurt soft - crema caffè e Beshake»; cambio categoria senza duplicare verificato a schermo nel demo.
- [x] Istruzioni aggiornate; 19 test passati. Scelta e spostamento provati a schermo; creazione completa non provata nel demo per limite articoli, nessun incasso o scontrino creato.

## Gestione menu chiara
- [x] Veste chiara delle Scorte applicata a Gestione menu; apertura di Categorie e piatti verificata su computer 1280×1800 e tablet 817×745, con testi scuri e schede chiare, senza modificare i dati.

## Cassetto e grafica Categorie e piatti
- [x] Piatti chiusi realmente quadrati con foto, nome e prezzo distribuiti in verticale; verificati a 1280, 817 e 390 px, apertura/chiusura mantenuta e nessuno scorrimento orizzontale.
- [x] Interruttore apertura automatica nel Back Office, senza modificare emissione fiscale o apertura manuale.
- [x] Categorie a cassetti e piatti a tessere chiare a larghezza piena, senza effetti 3D.
- [x] 36 test passati; apertura e chiusura categorie/piatti provate su computer e tablet; interruttore salvato dopo ricarica nel demo. Istruzioni aggiornate; nessuna stampa su Epson reale.

## Tessere delle categorie
- [x] Categorie quadrate affiancate verificate a 1280, 817 e 390 px; apertura e chiusura dei piatti mantenute, nessuno scorrimento orizzontale.

## Categorie compatte con foto
- [x] Quattro categorie quadrate per fila verificate a 817 e 1280 px (due a 390 px); apertura mantenuta. Foto verificate con dati temporanei nel browser demo, senza modificare categorie reali.

## Listini delivery in Gestione menu
- [x] Accessi diretti Menu Deliveroo e Menu Just Eat; apertura, ritorno e palette chiara verificati a 1280 e 817 px. Tessere quadrate e modifica/annullo provati con dati temporanei nel browser, senza salvataggi reali.

## Cancellazioni protette in Categorie e piatti
- [x] Conferme con slide per tutte le categorie e tutti i piatti; tocco, trascinamento parziale e annullo verificati nel demo su computer, tablet e telefono senza eliminare dati. Completamento coperto da 10 test superati, manuale aggiornato.

## DDT per consegne
- [x] Sezione dedicata accanto a Riviera Fattura e passaggio diretto tra documenti.
- [x] Anagrafica clienti ed emittente condivisa con le fatture; PDF A4, bozze e numerazione annuale protetta.
- [x] 35 test superati, accesso protetto verificato, download reale PDF A4 e schermata provati con dati temporanei su Mac, tablet e telefono; numerazione, annullamento e cambio anno verificati con operazioni annullate alla fine. Istruzioni aggiornate.
- [ ] Prova di salvataggio e rilettura nel vero DDT sbloccato dal Titolare e stampa su Mac: richiede il codice Titolare e la stampante dell’utente.

## DDT: numero visibile, modificabile ed eliminazione
- [x] Numero progressivo mostrato in compilazione, campo per sceglierlo, «Cambia numero» sui confermati.
- [x] Eliminazione con slide in compilazione e dalle tessere dell’archivio.

- [x] Scelte condivise per categoria in Gestione menu, eredità sul Totem e in Cassa e scelta wurstel degli Hot dog predisposta senza duplicazioni. Pannello provato con dati isolati su computer/tablet/telefono; Totem reale, controlli di prezzo e accesso verificati; 675 prove superate e manuale aggiornato.
- [ ] Scelte categorie: prova del salvataggio dalla Gestione menu reale con PIN personale; il browser di prova non dispone del PIN.

## Limite suggerimenti Totem
- [x] Impostazione in Gestione menu, limite totale di pezzi suggeriti anche nel carrello, ritorno automatico dopo le scelte; prove Totem con risposte simulate (1 e 2, quantità, opzioni, prezzi), pannello isolato a 1280 e 390 px (salvataggi 2 e 7). Salvataggio reale dalla Gestione menu protetta da provare con il PIN del personale.

## Benvenuto del Totem
- [x] Striscia in alto tradotta nella lingua scelta (Dalla Prof già tradotta), «Sei registrato?» discreto nel benvenuto e nel carrello, «Mangia qui» accanto alle lingue; provato sul Totem a 1080 e 440 px. Da provare con il PIN: la traduzione automatica al «Salva scritta» in Admin.

## Quadratura con saldo continuo
- [x] Riporto automatico, saldo alla fine del periodo e movimenti del periodo distinti; aggregazione senza limiti di righe.
- [x] Prove contabili in sola lettura (riporto, prelievi, storni, oltre 2000 righe, niente duplicati), test del servizio e schermo Oggi/Ieri/Mese con dati simulati a 1280 e 885 px; istruzioni aggiornate.

- [ ] Quadratura: rilettura della schermata con dati reali dopo accesso del Titolare; il browser di prova non dispone del PIN.

## Ingredienti Crea il tuo
- [x] Bevande e articoli di solo magazzino esclusi dagli elenchi salati/dolci e dai conteggi, senza modificare Scorte; 11 prove automatiche superate e compilazione OK.
- [x] Escluso il gruppo Pane in tutte le categorie e nei controlli Totem/Cassa, senza modificare scorte o ricette.
- [x] Ricerca per nome/gruppo nelle impostazioni e nei prezzi: 36 prove automatiche superate; Totem verificato su Burger, Toast, Schiacciate, Crêpe salate, Piadine, Hot dog e Pan Porchetta.

## Errore apertura locale
- [x] Distinguere collegamento non disponibile da locale inesistente e consentire una nuova ricerca dopo il fallimento.
- [x] Lovable Cloud tornato disponibile, locale principale verificato; Totem aperto e ricaricato nel browser senza errore.
