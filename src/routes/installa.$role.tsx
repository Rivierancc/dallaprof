import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Download, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DEVICE_ROLES, deviceRole, deviceTarget, installEnvironment } from "@/lib/device-install";
import { licenseQueryOptions } from "@/lib/license";
import { iconHrefFor } from "@/lib/section-icons";
import { pageSlug } from "@/lib/venue-iso";
import { venuePageTitle } from "@/lib/page-title";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export const Route = createFileRoute("/installa/$role")({
  head: ({ params, matches }) => {
    const role = deviceRole(params.role);
    const name = role ? DEVICE_ROLES[role].name : "Postazione";
    const title = venuePageTitle(`Installa ${name}`, matches);
    const description = `Aggiungi l’icona dedicata ${name} sul dispositivo del tuo locale.`;
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow, noarchive" }] };
  },
  component: InstallDevice,
});

function InstallDevice() {
  const { role: rawRole } = Route.useParams();
  const role = deviceRole(rawRole);
  const { data: license } = useSuspenseQuery(licenseQueryOptions);
  const [confirmed, setConfirmed] = useState(false);
  const [environment, setEnvironment] = useState<ReturnType<typeof installEnvironment>>("desktop");
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [message, setMessage] = useState("");
  const slug = pageSlug();
  const target = deviceTarget(`${slug ? `/${slug}` : ""}/installa/${rawRole}`);
  useEffect(() => {
    setEnvironment(installEnvironment(navigator.userAgent, navigator.maxTouchPoints));
    if (role && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone)) {
      window.location.replace(target);
      return;
    }
    const capture = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const done = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", done); };
  }, [role, target]);
  useEffect(() => { setConfirmed(false); setMessage(""); }, [rawRole]);
  if (!role) return <main className="device-install"><div className="device-install-inner"><h1>Postazione non riconosciuta</h1><p>Chiedi al fornitore il collegamento corretto.</p></div></main>;
  const meta = DEVICE_ROLES[role];
  const venueName = license.business_name || "Locale";
  const blocked = license.state === "expired" || (role === "cassa" && license.cash_mode === "off") || (role === "fatture" && license.invoice_mode === "off");
  return <main className={`device-install device-${meta.section}`}>
    <div className="device-install-inner">
      <p className="device-install-brand">Riviera Menu Suite</p>
      <img className="device-install-icon" src={iconHrefFor(target, 180)} alt={`Icona ${meta.name} di ${venueName}`} />
      <p className="device-install-venue">{venueName}</p>
      <h1>{meta.title}</h1>
      <p className="device-install-intro">Stai per aggiungere <strong>{meta.name} · {venueName}</strong> su questo apparecchio.</p>
      {blocked ? <p role="alert">Questa postazione non è abilitata. Contatta il fornitore.</p> : <>
        <label className="device-install-confirm"><Checkbox checked={confirmed} onCheckedChange={v => setConfirmed(v === true)} /><span>Confermo: questo apparecchio è {meta.device}.</span></label>
        {confirmed && <section className="device-install-steps" aria-label="Installazione">
          {installed ? <p className="device-install-status"><Check /> Icona aggiunta: {meta.name} · {venueName}</p> : prompt ? <Button className="device-install-action" onClick={async () => {
            try { await prompt.prompt(); const result = await prompt.userChoice; setPrompt(null); setMessage(result.outcome === "accepted" ? "Installazione richiesta. Apri l’icona quando compare sul dispositivo." : "Installazione annullata. Puoi riprovare dal menu del browser."); }
            catch { setMessage("Usa il menu del browser per aggiungere l’icona."); setPrompt(null); }
          }}><Download /> Installa {meta.name} su questo dispositivo</Button> : <>
            <h2><Smartphone /> Aggiungi l’icona {meta.name}</h2>
            {environment === "apple" ? <ol><li><Share /> In Safari tocca Condividi (il quadrato con la freccia).</li><li>Scegli «Aggiungi alla schermata Home»; se presente, attiva «Apri come app web».</li><li>Controlla «{meta.name} · {venueName}» e premi Aggiungi.</li></ol> : environment === "embedded" ? <p>Apri questa pagina in Safari, Chrome o Edge dal menu dell’app che stai usando, poi aggiungi l’icona.</p> : environment === "android" ? <ol><li>Apri il menu del browser (⋮).</li><li>Scegli «Installa app» oppure «Aggiungi alla schermata Home».</li><li>Controlla «{meta.name} · {venueName}» e conferma.</li></ol> : <ol><li>In Chrome o Edge apri il menu e cerca «Installa» oppure «Installa questa pagina come app».</li><li>Su Mac, in Safari usa File → Aggiungi al Dock, se disponibile.</li><li>Se il browser non offre l’installazione, usa Chrome o Edge oppure salva un preferito.</li></ol>}
          </>}
          {message && <p role="status">{message}</p>}
          <Button asChild variant="outline" className="device-install-open"><a href={target}>Apri {meta.name} <ArrowRight /></a></Button>
          <p className="device-install-note">L’icona apre questa postazione. PIN e autorizzazioni restano invariati. Puoi aggiungere altre postazioni separatamente sullo stesso apparecchio.</p>
          <p className="device-install-note">La barra degli indirizzi scompare quando il browser supporta l’apertura come app. Un semplice preferito resta nel browser. Serve una connessione internet.</p>
        </section>}
      </>}
    </div>
  </main>;
}