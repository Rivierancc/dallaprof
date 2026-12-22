import { createFileRoute, type ErrorComponentProps } from '@tanstack/react-router';
import { ddtStatus } from '@/lib/ddt.functions';
import { ddtContactsQuery, ddtDocumentsQuery } from '@/lib/ddt-query';
import { DdtWorkspace } from '@/components/ddt-workspace';
import { PinPad } from '@/components/pin-pad';
export const Route = createFileRoute('/ddt')({
  loader: async ({ context }) => {
    const status = await ddtStatus();
    if (status.unlocked) await Promise.all([context.queryClient.ensureQueryData(ddtDocumentsQuery), context.queryClient.ensureQueryData(ddtContactsQuery)]);
    return status;
  },
  head: () => ({ meta: [{ title: 'DDT — Riviera Menu Suite' }, { name: 'description', content: 'Documenti di trasporto per consegne: anagrafica condivisa, archivio e PDF A4.' }, { property: 'og:title', content: 'DDT — Riviera Menu Suite' }, { property: 'og:description', content: 'Documenti di trasporto riservati al Titolare del locale.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow, noarchive' }] }),
  errorComponent: ({ error, reset }: ErrorComponentProps) => <main className="cash-bank p-8"><p role="alert">{error instanceof Error ? error.message : 'Impossibile caricare i DDT.'}</p><button onClick={() => { window.location.reload(); reset(); }}>Riprova</button></main>,
  notFoundComponent: () => <main className="cash-bank p-8">Documento non trovato.</main>,
  component: DdtPage,
});
function DdtPage() {
  const status = Route.useLoaderData();
  if (!status.enabled) return <main className="cash-bank p-8">Sezione non disponibile per questa attività.</main>;
  if (!status.unlocked) return <div className="cash-bank"><PinPad mode="manager" title="Documenti di trasporto" /></div>;
  return <DdtWorkspace name={status.name} invoicesEnabled={status.invoicesEnabled} cashLink={status.cashLink} />;
}
