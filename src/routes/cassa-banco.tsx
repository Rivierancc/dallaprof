import { createFileRoute } from '@tanstack/react-router';
import { CashBank } from '@/components/cash-bank';
import { CashSlideUnlock } from '@/components/cash-slide-unlock';
import { PinPad } from '@/components/pin-pad';
import { cashStatus } from '@/lib/cash-bank.functions';
import { cashQueryOptions } from '@/lib/cash-bank-query';
import { menuQueryOptions } from '@/lib/menu';
import { venuePageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/cassa-banco')({
 loader: async ({ context }) => {
   const status = await cashStatus();
   if (status.unlocked && status.enabled) await Promise.all([context.queryClient.ensureQueryData(menuQueryOptions), context.queryClient.ensureQueryData(cashQueryOptions)]);
   return status;
 },
 head: ({ matches }) => ({ meta: [
   { title: venuePageTitle('Cassa Banco', matches) },
   { name: 'description', content: 'Cassa Banco di Riviera Menu Suite: catalogo touch e gestione dei conti aperti del locale.' },
   { property: 'og:title', content: venuePageTitle('Cassa Banco', matches) },
   { property: 'og:description', content: 'Catalogo touch e conti aperti, con accesso riservato al personale del locale.' },
   { property: 'og:type', content: 'website' }, { name:'twitter:card', content:'summary' }, { name:'robots', content:'noindex' },
 ] }),
 component: CashPage,
});
function CashPage() {
 const status = Route.useLoaderData();
 if (!status.unlocked && status.slideUnlock) return <CashSlideUnlock title="Cassa Banco" venueName={status.name} logoUrl={status.logoUrl} />;
 if (!status.unlocked) return <div className="cash-bank"><PinPad title="Cassa Banco" openCash /></div>;
 if (!status.enabled) return <main className="cash-bank flex min-h-screen items-center justify-center p-8"><p className="text-xl">Cassa Banco non abilitata per questo locale o licenza scaduta.</p></main>;
 return <CashBank name={status.name}/>;
}
