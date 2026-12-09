import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { printerPageUrl } from "@/lib/printer-page";

export function PrinterPageLink({ config, name }: { config: { ip: string; https: boolean }; name: string }) {
  const href = printerPageUrl(config);
  if (!href) return <Button size="sm" variant="outline" disabled><ExternalLink size={15} />Apri pagina stampante</Button>;
  return (
    <Button size="sm" variant="outline" asChild>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Apri pagina stampante: ${name}`} title="Apri la pagina IP per verificare il collegamento o accettare il certificato">
        <ExternalLink size={15} />Apri pagina stampante
      </a>
    </Button>
  );
}