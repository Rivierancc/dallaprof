// Invio email diretto tramite Resend (solo lato server, copia Cloudflare).
// La chiave sta nel segreto RESEND_API_KEY del Worker: mai nel codice o in chat.
// Dominio mittente verificato su Resend: dallaprof.food.
export const EMAIL_FROM = "Dalla Prof <info@dallaprof.food>";
export const EMAIL_REPLY_TO = "info@dallaprof.food";

type Mail = { to: string; subject: string; html: string; text?: string };

/**
 * Invia le email con l'API Resend (batch da max 100) e restituisce quante
 * ne sono state accettate. Lancia un errore se la chiave manca o Resend
 * rifiuta l'invio: chi chiama decide se l'errore deve fermare il flusso.
 */
export async function sendEmails(mails: Mail[]): Promise<number> {
  if (mails.length === 0) return 0;
  const rk = process.env["RESEND_API_KEY"]?.trim();
  if (!rk) throw new Error("Servizio email non configurato (RESEND_API_KEY mancante)");
  let sent = 0;
  for (let i = 0; i < mails.length; i += 100) {
    const batch = mails.slice(i, i + 100).map((m) => ({
      from: EMAIL_FROM,
      to: [m.to],
      reply_to: EMAIL_REPLY_TO,
      subject: m.subject,
      html: m.html,
      ...(m.text ? { text: m.text } : {}),
    }));
    let r: Response;
    try {
      r = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rk}`,
        },
        body: JSON.stringify(batch),
      });
    } catch (e) {
      console.error("Resend: errore di rete", e instanceof Error ? e.message : e);
      throw new Error("Invio email non riuscito: servizio Resend non raggiungibile");
    }
    if (!r.ok) {
      const b = await r.text().catch(() => "");
      console.error(`Resend [${r.status}]: ${b.slice(0, 500)}`);
      throw new Error(`Invio email non riuscito (${r.status})`);
    }
    sent += batch.length;
  }
  return sent;
}

/**
 * Variante per ordini e flussi che non devono mai bloccarsi per un'email:
 * non lancia mai, registra l'errore e restituisce l'esito.
 */
export async function sendEmailsBestEffort(
  mails: Mail[],
): Promise<{ sent: number; failed: number }> {
  try {
    const sent = await sendEmails(mails);
    return { sent, failed: mails.length - sent };
  } catch (e) {
    console.error(
      "Email non inviata (flusso principale non bloccato):",
      e instanceof Error ? e.message : e,
    );
    return { sent: 0, failed: mails.length };
  }
}

export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
