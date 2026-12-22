// La suite è uno strumento privato di lavoro: nessuna pagina deve finire
// negli indici dei motori di ricerca. L'header vale anche per risposte
// senza HTML (errori, API e documenti generati dal server).
export const SEARCH_ROBOTS_DIRECTIVE = "noindex, nofollow, noarchive";

export function withSearchPrivacyHeaders(response: Response): Response {
  // Le risposte 101 (upgrade di protocollo) non possono essere ricostruite
  // con il costruttore Response e non sono pagine indicizzabili.
  if (response.status === 101) return response;

  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", SEARCH_ROBOTS_DIRECTIVE);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
