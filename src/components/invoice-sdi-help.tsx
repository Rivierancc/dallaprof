import { useState, type ReactNode } from "react";
import { Copy, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { invoiceFileName, type InvoiceDocument } from "@/lib/invoices";

const PORTAL = "https://ivaservizi.agenziaentrate.gov.it/portale/";

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-display text-2xl leading-none text-primary-foreground">{n}</span>
      <div className="min-w-0">
        <h4 className="text-lg font-bold leading-tight">{title}</h4>
        <div className="mt-1 grid gap-2 text-base">{children}</div>
      </div>
    </li>
  );
}

/** Guida in quattro passi per inviare a mano l'XML sul portale dell'Agenzia: l'app non invia né legge esiti. */
export function InvoiceSdiHelp({ doc, onDownload }: { doc: InvoiceDocument; onDownload: () => void }) {
  const [copyMessage, setCopyMessage] = useState("");
  const fileName = invoiceFileName(doc);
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
      setCopyMessage("Dati copiati.");
    } catch {
      setCopyMessage("Copia non riuscita su questo dispositivo: leggi i dati qui sotto.");
    }
  };
  return (
    <section className="invoice-no-print mb-6 min-w-0 rounded-md border bg-card p-5" aria-labelledby="invoice-send-title">
      <h3 id="invoice-send-title" className="font-display text-3xl leading-tight">Come inviare la fattura all’Agenzia delle Entrate</h3>
      <p className="mt-1 text-base text-muted-foreground">La fattura non parte da sola: la invii tu dal sito dell’Agenzia. Bastano 4 passi.</p>
      <ol className="mt-5 grid gap-5">
        <Step n={1} title="Scarica il file della fattura">
          <div><Button onClick={onDownload}><Download size={18} />Scarica XML</Button></div>
          <p>Il file si chiama <strong className="break-all">{fileName}</strong> e finisce nella cartella <strong>Download</strong> (su iPad: app <strong>File</strong> → Download).</p>
        </Step>
        <Step n={2} title="Apri il sito dell’Agenzia ed entra">
          <div>
            <Button asChild variant="outline" className="h-auto min-h-10 whitespace-normal">
              <a href={PORTAL} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} className="shrink-0" />Apri Fatture e Corrispettivi</a>
            </Button>
          </div>
          <p>Entra con <strong>SPID</strong> o <strong>CIE</strong>. Se te lo chiede, scegli la tua <strong>Partita IVA</strong>.</p>
        </Step>
        <Step n={3} title="Vai su «Trasmissione»">
          <p>Entra nel riquadro <strong>«Fatturazione elettronica e Conservazione»</strong> e scegli <strong>«Trasmissione»</strong>.</p>
        </Step>
        <Step n={4} title="Trascina il file e invia">
          <p>Premi <strong>«Invia il file»</strong>, trascina nel riquadro il file scaricato al passo 1 e conferma l’invio.</p>
          <p className="text-muted-foreground">Su tablet o telefono non si trascina: tocca il riquadro e scegli il file dalla cartella Download.</p>
        </Step>
      </ol>
      <p className="mt-5 rounded-md border border-primary/40 bg-primary/10 p-3 text-base"><strong>Fatto?</strong> Torna qui e segnalo più sotto, in «Esito dal portale SdI», così ricordi che è stata inviata.</p>
      <details className="mt-4 border-t pt-4">
        <summary className="cursor-pointer text-lg font-bold">Dopo qualche giorno: controlla la ricevuta</summary>
        <div className="mt-3 grid gap-3 text-base">
          <p>Sullo stesso sito apri <strong>«Consultazione»</strong> → <strong>«Monitoraggio delle ricevute dei file trasmessi»</strong> → <strong>«Fatture emesse»</strong> e cerca la fattura.</p>
          <ul className="grid gap-2">
            <li><strong>Consegna:</strong> tutto a posto.</li>
            <li><strong>Mancata consegna:</strong> la fattura è valida; avvisa il cliente che la trova nella sua area riservata dell’Agenzia.</li>
            <li><strong>Scarto:</strong> la fattura non risulta emessa. Va corretta e inviata di nuovo: senti il commercialista.</li>
          </ul>
          <p className="text-muted-foreground">Ti servono i dati della fattura per riconoscerla? Eccoli:</p>
          <pre className="whitespace-pre-wrap break-words rounded-md border bg-muted p-3 font-sans text-sm">{details}</pre>
          <div><Button variant="outline" onClick={() => void copy()}><Copy size={18} />Copia dati fattura</Button></div>
          {copyMessage && <p role="status" className="text-sm">{copyMessage}</p>}
        </div>
      </details>
      <p className="mt-4 text-sm text-muted-foreground">Le scritte del sito possono cambiare leggermente. SPID e password si inseriscono solo sul sito dell’Agenzia, mai qui.</p>
    </section>
  );
}
