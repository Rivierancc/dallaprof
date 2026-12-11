import { Switch } from "@/components/ui/switch";

export function FiscalDrawerSwitch({ enabled, disabled = false, onChange }: { enabled: boolean; disabled?: boolean; onChange: (enabled: boolean) => void }) {
  return <label className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
    <span className="grid gap-1">
      <strong className="text-base">Apertura automatica cassetto</strong>
      <span className="text-sm text-muted-foreground">{enabled ? "Apre il cassetto dopo lo scontrino pagato in contanti." : "Non invia l’impulso automatico. Lo scontrino fiscale continua a essere emesso."}</span>
      <span className="text-sm text-muted-foreground">Scelta salvata subito su questo dispositivo. «Apri cassetto» in Cassa resta disponibile.</span>
    </span>
    <Switch aria-label="Apertura automatica cassetto" checked={enabled} disabled={disabled} onCheckedChange={onChange} />
  </label>;
}