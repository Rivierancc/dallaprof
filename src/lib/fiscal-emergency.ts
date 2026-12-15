// Scheda di emergenza per usare il registratore Epson RT dal suo tastierino quando la Cassa non è disponibile.
// Le sequenze vengono dal Manuale utente Epson delle stampanti fiscali RT (stato REG, tasti, Appendice D
// «Utilizzo in emergenza») e dalla sequenza di chiusura già usata nel locale. I tasti sono scritti fra [ ].
export type EmergencySection = { id: string; title: string; intro?: string; steps: string[]; notes?: string[] };

export const EMERGENCY_TITLE = "Scontrino di emergenza";
export const EMERGENCY_SUBTITLE = "Come usare il tastierino del registratore Epson RT quando la Cassa non funziona";

export const EMERGENCY_SECTIONS: EmergencySection[] = [
  {
    id: "prima",
    title: "Prima di iniziare",
    steps: [
      "Sul display deve esserci scritto STATO REGISTRAZIONE. Se c’è altro, premi [CHIAVE] finché compare.",
      "Controlla che ci sia carta e che il coperchio sia chiuso bene.",
      "Non usare il tastierino mentre il tablet sta inviando uno scontrino: aspetta che abbia finito.",
    ],
  },
  {
    id: "scontrino",
    title: "1 · Fare uno scontrino a mano",
    steps: [
      "Scrivi l’importo senza virgola: [1] [2] [5] [0] vuol dire 12,50 €.",
      "Premi [REP.1]: la stampante stampa la riga.",
      "Ripeti importo e [REP.1] per ogni altro prodotto.",
      "Se vuoi vedere il totale prima di chiudere, premi [SUB TOTALE].",
      "Pagamento in contanti: premi [CONTANTE]. Per avere il resto, scrivi prima i soldi ricevuti (sempre senza virgola) e poi premi [CONTANTE].",
      "Pagamento con carta: questo tastierino non ha un tasto per la carta, quindi da qui non si può chiudere uno scontrino come pagamento elettronico. Non premere [CONTANTE] per un incasso con carta: uscirebbe come pagato in contanti.",
    ],
    notes: [
      "L’aliquota IVA è quella programmata dal tecnico sul Reparto 1.",
      "Incasso con carta mentre la Cassa non funziona: segna importo e ora su un foglio e chiedi al tecnico del registratore o al commercialista come regolarizzarlo. Il tecnico può anche programmare un tasto per la carta.",
      "Scontrino della Cassa rimasto a metà (sul display c’è ancora l’ultimo prodotto): non chiuderlo con [CONTANTE]. Annullalo come al punto 2 e riemettilo dalla Cassa, in Venduto, quando la stampante è tornata su STATO REGISTRAZIONE.",
    ],
  },
  {
    id: "correzioni",
    title: "2 · Correggere un errore",
    steps: [
      "Cifra sbagliata non ancora battuta sul reparto: premi [CL CLEAR] e riscrivila.",
      "Ultima riga già stampata ma scontrino ancora aperto: premi [VOID] (Annullo). Sullo scontrino esce «CORREZIONE».",
      "Tutto lo scontrino ancora aperto: premi [ALL VOID] (Annullo totale). Esce uno scontrino a zero con la scritta «ANNULLO».",
    ],
    notes: ["Uno scontrino già chiuso non si corregge da qui: serve il documento di annullo, da fare dalla Cassa o con il tecnico."],
  },
  {
    id: "lettura",
    title: "3 · Controllare gli incassi (senza chiudere)",
    steps: [
      "Scrivi [1] [1] [1] [1] e premi [CHIAVE]: sul display compare X.",
      "Scrivi [0] [1] e premi [CONTANTE]: esce il resoconto della giornata. Non azzera nulla.",
      "Premi [CHIAVE] per tornare a STATO REGISTRAZIONE.",
    ],
    notes: [
      "Solo sul display: scrivi [1] [0] [2] e premi [↑G] per leggere il totale del giorno.",
      "Ristampa dell’ultimo scontrino: scrivi [1] e premi [↑G].",
    ],
  },
  {
    id: "chiusura",
    title: "4 · Chiusura fiscale di fine giornata",
    intro: "Si fa una volta sola al giorno e non si può annullare: invia gli incassi all’Agenzia delle Entrate.",
    steps: [
      "Scrivi [2] [2] [2] [2] e premi [CHIAVE]: sul display compare Z.",
      "Scrivi [0] [1] e premi [CONTANTE].",
      "Aspetta la fine della stampa, senza spegnere.",
      "Premi [CHIAVE] per tornare a STATO REGISTRAZIONE.",
    ],
  },
  {
    id: "inattivita",
    title: "5 · Dopo giorni di chiusura («Periodo inattivo»)",
    intro: "Se il display dice PERIODO INATTIVO – ESEGUIRE CHIUSURA la stampante non fa scontrini finché non fai una chiusura a zero.",
    steps: [
      "Fai la chiusura fiscale del punto 4.",
      "Se non la accetta, scrivi [1] [9] [7] [3] e premi [↑G], poi ripeti il punto 4.",
      "Quando torna STATO REGISTRAZIONE puoi fare scontrini.",
    ],
  },
  {
    id: "display",
    title: "6 · Cosa dice il display",
    steps: [
      "STATO REGISTRAZIONE: tutto regolare, pronta a fare scontrini. È normale anche dopo la chiusura.",
      "VALORE ERRATO o TASTO ERRATO: hai premuto una sequenza non valida. Premi [CL CLEAR], poi [CHIAVE] finché torna STATO REGISTRAZIONE.",
      "Carta finita: cambia il rotolo, chiudi il coperchio e premi [CL CLEAR] per riprendere.",
      "X oppure Z con «SCELTA FUNZIONE»: sei entrato in un menù. Premi [CHIAVE] per uscire.",
    ],
  },
  {
    id: "dopo",
    title: "7 · Quando la Cassa torna a funzionare",
    steps: [
      "Gli scontrini fatti a mano non compaiono nella Cassa né nei resoconti: segnali a parte (importo e contanti o carta).",
      "Non rifare dalla Cassa lo scontrino fiscale degli stessi incassi: sarebbe emesso due volte.",
    ],
  },
];

export const EMERGENCY_FOOTER =
  "Sequenze tratte dal Manuale utente Epson delle stampanti fiscali RT (FP-81 II RT). I tasti sono quelli del tastierino del locale (↑G, Chiave, Storno, All Void, CL Clear, X, Sconto %, Void, Rep.1, Sub Totale, Contante): con un tastierino diverso i nomi possono cambiare. In caso di dubbio chiama il tecnico del registratore.";

/** Divide un testo in parti normali e tasti (scritti fra parentesi quadre). */
export function emergencyParts(text: string): { key: boolean; text: string }[] {
  return text.split(/\[([^\]]+)\]/).map((part, i) => ({ key: i % 2 === 1, text: part })).filter(p => p.text !== "");
}
