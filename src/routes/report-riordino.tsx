import { createFileRoute } from '@tanstack/react-router';
import { CashReorderReport } from '@/components/cash-reorder-report';
import { PinPad } from '@/components/pin-pad';
import { cashStatus } from '@/lib/cash-bank.functions';
import { venuePageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/report-riordino')({
  loader: async () => cashStatus(),
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle('Report riordino', matches) },
      { name: 'description', content: 'Report riordino materie prime di Riviera Menu Suite: pane, carni, senza glutine e dolci venduti.' },
      { property: 'og:title', content: venuePageTitle('Report riordino', matches) },
      { property: 'og:description', content: 'Conteggio dei pezzi venduti per il riordino di pane, carni e dolci, riservato al personale.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
      { name: 'robots', content: 'noindex, nofollow, noarchive' },
    ],
  }),
  component: ReportRiordinoPage,
});

function ReportRiordinoPage() {
  const status = Route.useLoaderData();
  if (!status.unlocked) return <div className="cash-bank"><PinPad title="Report riordino" /></div>;
  if (!status.enabled) return <main className="cash-bank flex min-h-screen items-center justify-center p-8"><p className="text-xl">Cassa non abilitata per questo locale o licenza scaduta.</p></main>;
  return <CashReorderReport name={status.name} />;
}