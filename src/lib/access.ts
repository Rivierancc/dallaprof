export const DEFAULT_EXIT_PIN = "1234";
export const EXIT_PIN_KEY = "kiosk_exit_pin";

export function validatePinChange(current: string, next: string, confirmation: string) {
  if (!/^\d{4,12}$/.test(current)) throw new Error("Inserisci il codice attuale (da 4 a 12 cifre)");
  if (!/^\d{4,12}$/.test(next)) throw new Error("Il nuovo codice deve avere da 4 a 12 cifre");
  if (next !== confirmation) throw new Error("I nuovi codici non coincidono");
  if (current === next) throw new Error("Scegli un codice diverso da quello attuale");
}

export const validStaffVersion = (session: { unlocked?: boolean; cashOnly?: boolean; version?: string }, version: string) =>
  session.unlocked === true && (session.version ?? "initial") === version;

/** Un dispositivo è riconosciuto solo se ha già inserito il PIN attualmente in vigore. */
export const validTrustedCashDevice = (session: { trusted?: boolean; version?: string }, version: string) =>
  session.trusted === true && (session.version ?? "initial") === version;

/** Il ricordo del tablet cucina segue la stessa regola: cambio PIN = nuovo PIN richiesto. */
export const validTrustedKitchenDevice = validTrustedCashDevice;

/**
 * Il tablet ricordato apre soltanto la Cucina. Non è una sessione personale
 * completa e quindi non deve sbloccare Cassa, Admin o altre pagine staff.
 */
export const kitchenAccessDecision = ({ fullAccess, deviceRemembered }: { fullAccess: boolean; deviceRemembered: boolean }) => ({
  unlocked: fullAccess || deviceRemembered,
  fullAccess,
  deviceRemembered,
});

/** L'apertura con scorrimento vale solo se accesa per il locale e solo sui dispositivi riconosciuti. */
export const canOpenCashBySlide = (slideEnabled: boolean, deviceTrusted: boolean) => slideEnabled && deviceTrusted;