/**
 * Ricaricamento automatico della sola pagina Vetrina.
 *
 * Il tabellone in locale non ha comandi collegati allo schermo: senza questo
 * controllo resterebbe sulla versione caricata all'accensione finché qualcuno
 * non lo riavvia. La pagina confronta periodicamente i file (JS/CSS con nome
 * contenente l'impronta della build) della versione online con quelli già
 * caricati: se cambiano, è stata pubblicata una versione nuova e la pagina si
 * ricarica una sola volta. In più, una volta a notte, si ricarica comunque
 * (solo se la rete risponde) per non restare mai troppo indietro.
 *
 * Protezione anti-loop: l'impronta per cui è già stato tentato un
 * ricaricamento viene ricordata nella sessione; se dopo il ricaricamento la
 * pagina vede ancora la stessa impronta diversa (cache ostinata), non
 * ricarica di nuovo. Se la rete è assente il controllo fallisce in silenzio
 * e la Vetrina continua a ruotare con la versione già caricata.
 */

export const VETRINA_VERSION_CHECK_MS = 15 * 60_000;
export const VETRINA_NIGHTLY_HOUR = 4;
export const VETRINA_NIGHTLY_MINUTE = 30;

const ATTEMPTED_KEY = "vetrina-auto-reload-attempted";
const NIGHTLY_KEY = "vetrina-auto-reload-nightly";

/** Impronta della build dai nomi dei file JS/CSS presenti nell'HTML. */
export function vetrinaAssetFingerprint(html: string): string {
  const found = new Set<string>();
  const re = /(?:src|href)\s*=\s*["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    // Solo il nome del file: dominio e percorso possono cambiare tra copie.
    const name = (match[1] ?? "").split("?")[0]?.split("/").pop() ?? "";
    if (name) found.add(name);
  }
  return Array.from(found).sort().join("|");
}

export function shouldReloadForVersion(
  loadedFingerprint: string,
  onlineFingerprint: string,
  attemptedFingerprint: string | null,
): boolean {
  if (!loadedFingerprint || !onlineFingerprint) return false;
  if (loadedFingerprint === onlineFingerprint) return false;
  // Già ricaricato per questa stessa versione: non entrare in loop.
  if (attemptedFingerprint === onlineFingerprint) return false;
  return true;
}

/** Chiave del giorno locale per il ricaricamento notturno (una volta al giorno). */
export function vetrinaNightlyKey(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isVetrinaNightlyDue(now: Date, lastNightlyKey: string | null): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const due = VETRINA_NIGHTLY_HOUR * 60 + VETRINA_NIGHTLY_MINUTE;
  // Finestra di 15 minuti: se il tabellone era spento o senza rete alle 4:30,
  // riprova entro le 4:45, poi rimanda alla notte successiva.
  if (minutes < due || minutes >= due + 15) return false;
  return lastNightlyKey !== vetrinaNightlyKey(now);
}

function storageGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function storageSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Storage non disponibile: il controllo versione resta, senza memoria.
  }
}

/**
 * Avvia il controllo automatico. Restituisce la funzione per fermarlo.
 * Pensato per Chrome vecchi: solo fetch, setInterval e storage, con ogni
 * errore ignorato (rete assente = nessuna azione, rotazione invariata).
 */
export function startVetrinaAutoReload(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  const loadedFingerprint = vetrinaAssetFingerprint(document.documentElement.outerHTML);
  let stopped = false;
  let checking = false;

  const fetchOnlineFingerprint = async (): Promise<string> => {
    const url = `${window.location.pathname}${window.location.search ? "&" : "?"}vetrina-check=${Date.now()}`;
    const res = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    if (!res.ok) return "";
    return vetrinaAssetFingerprint(await res.text());
  };

  const check = async () => {
    if (stopped || checking) return;
    checking = true;
    try {
      const now = new Date();
      const nightlyDue = isVetrinaNightlyDue(now, storageGet(window.localStorage, NIGHTLY_KEY));
      const onlineFingerprint = await fetchOnlineFingerprint();
      if (stopped || !onlineFingerprint) return; // rete assente o risposta vuota: non toccare nulla
      if (
        shouldReloadForVersion(
          loadedFingerprint,
          onlineFingerprint,
          storageGet(window.sessionStorage, ATTEMPTED_KEY),
        )
      ) {
        storageSet(window.sessionStorage, ATTEMPTED_KEY, onlineFingerprint);
        window.location.reload();
        return;
      }
      if (nightlyDue) {
        storageSet(window.localStorage, NIGHTLY_KEY, vetrinaNightlyKey(now));
        window.location.reload();
      }
    } catch {
      // Senza rete la Vetrina continua con la versione già caricata.
    } finally {
      checking = false;
    }
  };

  const versionTimer = window.setInterval(() => void check(), VETRINA_VERSION_CHECK_MS);
  // Controllo notturno ogni minuto, così la finestra delle 4:30 non si perde
  // anche se il controllo versione è sfasato rispetto all'orologio.
  const nightlyTimer = window.setInterval(() => {
    if (isVetrinaNightlyDue(new Date(), storageGet(window.localStorage, NIGHTLY_KEY))) {
      void check();
    }
  }, 60_000);

  return () => {
    stopped = true;
    window.clearInterval(versionTimer);
    window.clearInterval(nightlyTimer);
  };
}
