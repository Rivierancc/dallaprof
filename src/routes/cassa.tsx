import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect } from 'react';
import { CashBank } from '@/components/cash-bank';
import { CashSlideUnlock } from '@/components/cash-slide-unlock';
import { PinPad } from '@/components/pin-pad';
import { cashStatus, rememberCashDevice } from '@/lib/cash-bank.functions';
import { gateFlags } from '@/lib/gate';
import { cashQueryOptions } from '@/lib/cash-bank-query';
import { menuQueryOptions } from '@/lib/menu';
import { venuePageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/cassa')({
 loader: async ({ context }) => {
   const status = await cashStatus();
   if (status.unlocked && status.enabled) await Promise.all([context.queryClient.ensureQueryData(menuQueryOptions), context.queryClient.ensureQueryData(cashQueryOptions)]);
   return status;
 },
 head: ({ matches }) => ({ meta: [
   { title: venuePageTitle('Cassa', matches) },
   { name: 'description', content: 'Cassa di Riviera Menu Suite: catalogo touch e gestione dei conti aperti del locale.' },
   { property: 'og:title', content: venuePageTitle('Cassa', matches) },
   { property: 'og:description', content: 'Catalogo touch e conti aperti, con accesso riservato al personale del locale.' },
   { property: 'og:type', content: 'website' }, { name:'twitter:card', content:'summary' }, { name:'robots', content:'noindex, nofollow, noarchive' },
 ] }),
 component: CashPage,
});
function CashPage() {
 const status = Route.useLoaderData();
 const remember = useServerFn(rememberCashDevice);
 const mustRemember = status.unlocked && status.enabled && !status.deviceRemembered;
 // Dopo il primo accesso con PIN il dispositivo viene ricordato: da lì in poi basta lo scorrimento.
 useEffect(() => { if (mustRemember) void remember({ data: gateFlags() }).catch(() => undefined); }, [mustRemember, remember]);
 if (!status.unlocked && status.slideUnlock) return <CashSlideUnlock title="Cassa" venueName={status.name} logoUrl={status.logoUrl} />;
 if (!status.unlocked) return <div className="cash-bank"><PinPad title="Cassa" openCash /></div>;
 if (!status.enabled) return <main className="cash-bank flex min-h-screen items-center justify-center p-8"><p className="text-xl">Cassa non abilitata per questo locale o licenza scaduta.</p></main>;
 return <CashBank name={status.name}/>;
}
