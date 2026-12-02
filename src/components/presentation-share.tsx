import { useEffect, useState } from "react";
import { Copy, ExternalLink, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { browserSlug } from "@/lib/venue";
import { presentationUrl } from "@/lib/presentation";

export function PresentationShare({ slug }: { slug?: string }) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { setUrl(presentationUrl(window.location.origin, slug ?? browserSlug())); }, [slug]);
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("Copia non disponibile");
      await navigator.clipboard.writeText(url);
      setMessage("Link copiato: puoi incollarlo nel tuo messaggio.");
    } catch { setMessage("Seleziona l’indirizzo e copialo dal campo qui sopra."); }
  };
  return <Dialog onOpenChange={() => setMessage("")}>
    <DialogTrigger asChild><Button size="sm" variant="secondary"><Share2 className="size-4" />Presentazione</Button></DialogTrigger>
    <DialogContent className="max-w-xl">
      <DialogHeader><DialogTitle>Condividi la presentazione del locale</DialogTitle><DialogDescription>Un solo link con tutte le sezioni di Riviera Menu Suite. Le pagine del personale richiedono ancora il loro PIN: comunicalo separatamente solo a chi autorizzi.</DialogDescription></DialogHeader>
      <label className="grid gap-2">Link del locale<input aria-label="Link presentazione locale" readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="w-full min-w-0 select-text rounded-md border border-input bg-background p-3 text-foreground" /></label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!url} onClick={() => void copy()}><Copy className="size-4" />Copia link</Button>
        <Button asChild variant="secondary"><a href={url || undefined} target="_blank" rel="noreferrer"><ExternalLink className="size-4" />Apri presentazione</a></Button>
      </div>
      {message && <p role="status" className="text-muted-foreground">{message}</p>}
    </DialogContent>
  </Dialog>;
}