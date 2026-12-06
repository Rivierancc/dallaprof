import { useState } from "react";
import { Copy, ExternalLink, MessageCircle, MonitorSmartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { availableDeviceRoles, DEVICE_ROLES, installationPath, type DeviceRole } from "@/lib/device-install";
import { iconHrefFor } from "@/lib/section-icons";

export function DeviceInstallShare({ venue }: { venue: { slug: string; name: string; mode: string; cash_mode: string; invoice_mode: string } }) {
  const [open, setOpen] = useState(false);
  const urlFor = (role: DeviceRole) => new URL(installationPath(venue.slug, role), window.location.origin).href;
  return <div className="w-full">
    <Button variant="outline" size="sm" onClick={() => setOpen(!open)} aria-expanded={open}><MonitorSmartphone /> Configura nuovi dispositivi</Button>
    {open && <section className="mt-4 border-t pt-4" aria-label={`Dispositivi di ${venue.name}`}>
      <h2 className="text-2xl font-bold">Installa la postazione giusta</h2>
      <p className="my-3 text-base text-muted-foreground">Invia il collegamento al dispositivo indicato. Non serve una fotocamera. Il PIN va comunicato separatamente.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {availableDeviceRoles(venue).map(role => {
          const meta = DEVICE_ROLES[role];
          return <article key={role} className="rounded-lg border p-4">
            <div className="flex items-center gap-3"><img className="h-14 w-14 rounded-lg" src={iconHrefFor(`/${venue.slug}${meta.path}`)} alt="" /><h3 className="text-xl font-bold">{meta.title}</h3></div>
            <p className="my-3 text-base text-muted-foreground">Da aprire su {meta.device}.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(urlFor(role)); toast.success(`Link ${meta.name} copiato`); } catch { toast.error("Copia non disponibile: usa WhatsApp oppure apri la pagina e condividila dal browser."); } }}><Copy /> Copia link</Button>
              <Button variant="outline" size="sm" onClick={() => {
                const text = `Installa ${meta.name} · ${venue.name}. Apri questo link su ${meta.device}, non su un’altra postazione. Controlla il nome del locale e conferma il dispositivo prima di aggiungere l’icona. Il PIN viene comunicato separatamente.\n${urlFor(role)}`;
                window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
              }} aria-label={`Invia link ${meta.name} su WhatsApp`}><MessageCircle /> WhatsApp</Button>
              <Button asChild variant="outline" size="sm"><a href={installationPath(venue.slug, role)} target="_blank" rel="noreferrer" aria-label={`Apri installazione ${meta.name}`}><ExternalLink /> Apri</a></Button>
            </div>
          </article>;
        })}
      </div>
    </section>}
  </div>;
}