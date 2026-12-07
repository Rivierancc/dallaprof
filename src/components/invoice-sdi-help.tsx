import { useState } from "react";
import { Copy, ExternalLink, HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { type InvoiceDocument } from "@/lib/invoices";

export function InvoiceSdiHelp({ doc }: { doc: InvoiceDocument }) {
  const [open, setOpen] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const details = [
    `Fattura RF-${doc.number}/${doc.year}`,
    `Data fattura: ${doc.payload.date}`,
    `Emittente: ${doc.payload.seller.name} · P. IVA ${doc.payload.seller.vat}`,
    `Cliente: ${doc.payload.buyer.name}`,
    doc.payload.buyer.vat ? `P. IVA cliente: ${doc.payload.buyer.vat}` : `Codice fiscale cliente: ${doc.payload.buyer.taxCode}`,
    ...(doc.sdi_receipt ? [`Riferimento ricevuta annotato: ${doc.sdi_receipt}`] : []),
  ].join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(details);
      setCopyMessage("Estremi copiati. Sul portale usa il dato richiesto dal singolo campo, non tutto il testo insieme.");
    } catch {
      setCopyMessage("Copia non disponibile su questo dispositivo: puoi selezionare gli estremi qui sotto e copiarli manualmente.");
      setOpen(true);
    }
  };
  return (
    <div className="invoice-no-print mb-6 min-w-0 border-y py-4">
      <div className="flex flex-wrap items-center gap-3">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-auto min-h-11 whitespace-normal text-left">
              <HelpCircle size={18} className="shrink-0" />
              Verifica su Agenzia Entrate
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(36rem,calc(100vw-2rem))] max-h-[min(44rem,75dvh)] overflow-y-auto p-5" aria-label="Guida alla verifica della fattura">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="font-display text-2xl">Come controllare l’esito</h3>
              <Button variant="ghost" size="icon" aria-label="Chiudi spiegazioni" onClick={() => setOpen(false)}><X size={18} /></Button>
            </div>
            <p className="mb-4 text-sm">Il pulsante qui sotto apre il sito ufficiale in una nuova scheda. Riviera Fattura resta aperta: non invia la fattura e non riceve automaticamente l’esito.</p>
            <ol className="list-decimal space-y-3 pl-5 text-sm">
              <li><strong>Accedi con SPID.</strong> Tocca «Apri Fatture e Corrispettivi», scegli SPID e il tuo gestore, poi conferma l’accesso come di consueto. Inserisci le credenziali solo sul sito ufficiale o su quello del gestore SPID, mai in Riviera Fattura. Se hai già una sessione attiva, l’accesso potrebbe non essere richiesto.</li>
              <li><strong>Scegli per chi operare.</strong> Se il portale lo chiede, seleziona l’utenza di lavoro e la Partita IVA dell’attività che ha emesso questa fattura. Devi avere i permessi per operare per quell’attività.</li>
              <li><strong>Apri le ricevute.</strong> Cerca «Consultazione» e «Monitoraggio delle ricevute dei file trasmessi», quindi la voce relativa alle fatture elettroniche tramite SdI. Le diciture possono variare: non scegliere il monitoraggio dei corrispettivi.</li>
              <li><strong>Cerca l’invio.</strong> Imposta il periodo della data di trasmissione, che può essere diversa dalla data della fattura. Se disponibile, usa l’Identificativo SdI della ricevuta. «Copia estremi fattura» ti aiuta a confrontare numero, data e cliente; non compila la ricerca automaticamente.</li>
              <li><strong>Apri il dettaglio e la notifica.</strong> Controlla che il documento sia quello giusto e scarica la ricevuta. Se è «In elaborazione», riprova più tardi. Se non lo trovi, verifica periodo, Partita IVA e che l’XML sia stato realmente inviato: prepararlo nell’app non basta.</li>
              <li><strong>Leggi l’esito.</strong> «Ricevuta di consegna»: SdI ha superato i controlli e recapitato la fattura. «Mancata consegna / impossibilità di recapito»: non è uno scarto; la fattura è messa a disposizione nell’area riservata del destinatario e occorre informarlo. «Ricevuta di scarto»: la fattura non è stata emessa; conserva la motivazione e concorda correzione e nuovo invio con il commercialista. Il superamento dei controlli SdI non certifica la correttezza fiscale di ogni dato.</li>
              <li><strong>Torna in Riviera Fattura.</strong> Nella sezione «Esito dal portale SdI» puoi annotare manualmente l’invio oppure lo scarto e il riferimento della ricevuta. «Invio dichiarato» non significa «Accettata»: l’app non verifica né aggiorna lo stato da sola.</li>
            </ol>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild className="h-auto min-h-11 whitespace-normal">
                <a href="https://ivaservizi.agenziaentrate.gov.it/portale/" target="_blank" rel="noopener noreferrer"><ExternalLink size={18} className="shrink-0" />Apri Fatture e Corrispettivi</a>
              </Button>
              <Button variant="outline" onClick={() => void copy()}><Copy size={18} />Copia estremi fattura</Button>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Se non si apre una scheda, controlla se il browser blocca le nuove finestre. Chiudi la scheda dell’Agenzia per tornare qui.</p>
            <pre className="mt-4 whitespace-pre-wrap break-words rounded-md border bg-muted p-3 font-sans text-sm">{details}</pre>
            {copyMessage && <p role="status" className="mt-3 text-sm">{copyMessage}</p>}
          </PopoverContent>
        </Popover>
        <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => void copy()}><Copy size={18} />Copia estremi fattura</Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Apri le spiegazioni, poi accedi con il tuo SPID sul portale ufficiale per leggere la ricevuta.</p>
      {copyMessage && !open && <p role="status" className="mt-3 text-sm">{copyMessage}</p>}
    </div>
  );
}