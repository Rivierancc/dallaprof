import { createFileRoute } from '@tanstack/react-router';
import { CashBackOffice } from '@/components/cash-back-office';
import { PinPad } from '@/components/pin-pad';
import { cashStatus } from '@/lib/cash-bank.functions';
import { venuePageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/back-office')({
  validateSearch: (search: Record<string, unknown>): { expiries?: boolean } => (search['expiries'] === true || search['expiries'] === 'true' ? { expiries: true } : {}),
  loader: async () => cashStatus(),
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle('Back Office', matches) },
      { name: 'description', content: 'Back Office Cassa: resoconto incassi, Prima Nota Cassa, ordini chiusi, riordino, scorte, menu e canali delivery.' },
      { property: 'og:title', content: venuePageTitle('Back Office', matches) },
      { property: 'og:description', content: 'Gestione incassi, spese in contanti, prelievi, ordini chiusi, riordino e canali delivery riservati al personale.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
      { name: 'robots', content: 'noindex, nofollow, noarchive' },
    ],
  }),
  component: BackOfficePage,
});

function BackOfficePage() {
  const status = Route.useLoaderData();
  const { expiries } = Route.useSearch();
  if (!status.manager) return <div className="cash-bank"><PinPad title="Back Office" mode="manager" /></div>;
  if (!status.enabled) return <main className="cash-bank flex min-h-screen items-center justify-center p-8"><p className="text-xl">Cassa non abilitata per questo locale o licenza scaduta.</p></main>;
  return <CashBackOffice key={expiries ? 'scadenze' : 'incassi'} name={status.name} invoicesEnabled={status.invoicesEnabled} showExpiries={Boolean(expiries)} />;
}