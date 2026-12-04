import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Banknote, ChefHat, CreditCard, Monitor, Users, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cashIsInKitchen, cashIsTotemTab, cashLineNotes, type CashTab } from '@/lib/cash-bank';
import { formatOrderNumber } from '@/lib/order-number';
import { euro, type Product } from '@/lib/menu';
import { isCashMenu } from '@/lib/cash-menu-detail';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { productChannel } from '@/lib/deliveroo';
import type { OpenTab } from '@/lib/sala.functions';

export function CashOpenTabs({
  tabs,
  products,
  onClose,
  onSelect,
  salaTabs = [],
  onCloseSalaTab,
  salaNotice = '',
  fiscalBanner = null,
  busy = false,
}: {
  tabs: CashTab[];
  products: Product[];
  onClose: () => void;
  onSelect: (tab: CashTab) => void;
  salaTabs?: OpenTab[];
  onCloseSalaTab?: (tab: OpenTab, method: 'cash' | 'card') => Promise<void>;
  salaNotice?: string;
  fiscalBanner?: ReactNode;
  busy?: boolean;
}) {
  const [confirmSala, setConfirmSala] = useState<{ id: string; method: 'cash' | 'card' } | null>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalCount = tabs.length + salaTabs.length;

  return <div className="cash-bank cash-open-tabs bg-background text-foreground">
    <header className="cash-open-header border-b bg-card">
      <Button variant="outline" className="cash-command" onClick={onClose}><ArrowLeft size={20}/>Torna alla cassa</Button>
      <h1 className="text-2xl font-bold">Ordini aperti <span className="text-muted-foreground">({totalCount})</span></h1>
    </header>
    <main className="cash-open-body">
      {salaNotice && <p role="status" className="mb-4 rounded-xl border bg-card px-4 py-3 text-sm font-semibold">{salaNotice}</p>}
      {fiscalBanner}
      {salaTabs.length > 0 && (
        <section className="mb-6 space-y-3" aria-label="Tavoli aperti dalla Sala">
          <h2 className="text-lg font-bold">Tavoli aperti dalla Sala ({salaTabs.length})</h2>
          <div className="cash-open-grid">
            {salaTabs.map(t => {
              const tableLabel = /^\d+$/.test(t.label) ? `Tavolo ${t.label}` : t.label;
              const asking = confirmSala?.id === t.id ? confirmSala.method : null;
              return (
                <article key={t.id} className="cash-open-card cash-open-card-shop">
                  <div className="cash-open-reference border-b">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="cash-kitchen-tag cash-kitchen-sent"><Utensils size={14}/>Sala · Da incassare</span>
                        {t.covers > 0 && <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Users size={13}/>{t.covers} coperti</span>}
                      </div>
                      <h3 className="text-xl font-bold">{tableLabel}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{t.waiter ? `${t.waiter} · ` : ''}Aperto alle {new Date(t.opened_at).toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <strong className="cash-open-amount">{euro(t.total)}</strong>
                  </div>
                  <ul className="cash-open-items">
                    {t.orders.flatMap(o => o.items).map((item, idx) => (
                      <li key={idx} className="cash-open-item">
                        <div className="cash-open-item-title"><strong>{item.qty} × {item.name}</strong><span>{euro(item.price * item.qty)}</span></div>
                      </li>
                    ))}
                    {t.covers > 0 && t.cover_price > 0 && (
                      <li className="cash-open-item">
                        <div className="cash-open-item-title"><strong>Coperto × {t.covers}</strong><span>{euro(t.covers * t.cover_price)}</span></div>
                      </li>
                    )}
                  </ul>
                  {onCloseSalaTab && (
                    asking ? (
                      <div className="flex flex-wrap gap-2 pt-2">
                        <Button disabled={busy} className="flex-1" onClick={async () => { setConfirmSala(null); await onCloseSalaTab(t, asking); }}>
                          Conferma {asking === 'cash' ? 'Contanti' : 'Carta'}
                        </Button>
                        <Button variant="outline" disabled={busy} onClick={() => setConfirmSala(null)}>Annulla</Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <Button variant="outline" disabled={busy} onClick={() => setConfirmSala({ id: t.id, method: 'cash' })}><Banknote size={17}/>Contanti</Button>
                        <Button disabled={busy} onClick={() => setConfirmSala({ id: t.id, method: 'card' })}><CreditCard size={17}/>Carta</Button>
                      </div>
                    )
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
      {!totalCount && <p className="py-16 text-center text-muted-foreground">Nessun conto aperto</p>}
      {tabs.length > 0 && salaTabs.length > 0 && <h2 className="mb-3 text-lg font-bold">Ordini al banco e Totem ({tabs.length})</h2>}
      <div className="cash-open-grid">
        {tabs.map(tab => {
          const channels = tab.items.map(l => productChannel(products.find(p => p.id === l.productId)?.category_id ?? ''));
          const tabCh = cashIsTotemTab(tab) ? 'totem' : channels.includes('justeat') ? 'justeat' : channels.includes('deliveroo') ? 'deliveroo' : 'shop';
          const cardClass = tabCh === 'justeat' ? 'cash-open-card cash-open-card-justeat' : tabCh === 'deliveroo' ? 'cash-open-card cash-open-card-deliveroo' : tabCh === 'totem' ? 'cash-open-card cash-open-card-totem' : 'cash-open-card cash-open-card-shop';
          return <article key={tab.id} className={cardClass}>
          <div className="cash-open-reference border-b">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {tabCh === 'totem' && <span className="cash-totem-tag"><Monitor size={15}/>Dal Totem · Ordine {formatOrderNumber(tab.customer_number)}</span>}
                {tabCh === 'deliveroo' && <span className="cash-delivery-tag"><DeliverooIcon size={15}/>Deliveroo</span>}
                {tabCh === 'justeat' && <span className="cash-justeat-tag"><JustEatIcon size={15}/>Just Eat</span>}
                {cashIsInKitchen(tab)
                  ? <span className="cash-kitchen-tag cash-kitchen-sent"><ChefHat size={14}/>In cucina{tab.kitchen_order_number != null ? ` #${formatOrderNumber(tab.kitchen_order_number)}` : ''} · Da saldare</span>
                  : <span className="cash-kitchen-tag cash-kitchen-pending">In cassa · Da inviare</span>}
              </div>
              <h2 className="text-xl font-bold">{tab.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{tab.people ? `${tab.people} persone · ` : ''}{tabCh !== 'shop' || tab.dine_option === 'asporto' ? 'Asporto' : 'Qui'} · {new Date(tab.updated_at).toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })}</p>
              {tabCh === 'justeat' && ((tab.discount_type && tab.discount_type !== 'none' && Number(tab.discount_value ?? 0) > 0) || Number(tab.fee ?? 0) > 0) && (
                <p className="mt-1 text-xs font-semibold text-muted-foreground">
                  {tab.discount_type === 'percent' && Number(tab.discount_value ?? 0) > 0 ? `Sconto ${tab.discount_value}% · ` : tab.discount_type === 'amount' && Number(tab.discount_value ?? 0) > 0 ? `Sconto ${euro(Number(tab.discount_value))} · ` : ''}
                  {Number(tab.fee ?? 0) > 0 ? `Commissione ${euro(Number(tab.fee))}` : ''}
                </p>
              )}
            </div><strong className="cash-open-amount">{euro(tab.total)}</strong>
          </div>
          <ul className="cash-open-items">
            {tab.items.map(line => {
              const product = products.find(p => p.id === line.productId);
              const menu = product && isCashMenu(line, product);
              const ingredients = product?.ingredients.filter(n => !line.removed?.includes(n)) ?? [];
              const components = menu ? product.combo_items.flatMap(id => {
                const included = products.find(p => p.id === id);
                return included ? [included] : [];
              }) : [];
              return <li key={line.id} className={menu ? 'cash-open-item cash-open-menu' : 'cash-open-item'}>
                {menu && <span className="cash-menu-label"><Utensils size={16}/>MENÙ</span>}
                <div className="cash-open-item-title"><strong>{line.qty} × {line.name}</strong><span>{euro(line.price * line.qty)}</span></div>
                {ingredients.length > 0 && <p className="text-sm text-muted-foreground">Ingredienti: {ingredients.join(', ')}</p>}
                {!ingredients.length && product?.description && <p className="text-sm text-muted-foreground">{product.description}</p>}
                {components.map(included => <p key={included.id} className="text-sm"><strong>{included.name}</strong>{included.ingredients.length > 0 ? ` — ${included.ingredients.join(', ')}` : ''}</p>)}
                {Object.entries(line.picks ?? {}).map(([group, selections]) => selections.length > 0 && <p key={group} className="text-sm"><strong>{group}:</strong> {selections.join(', ')}</p>)}
                {cashLineNotes({ ...line, picks: {} }).length > 0 && <p className="text-sm font-semibold">{cashLineNotes({ ...line, picks: {} }).join(' · ')}</p>}
                {line.note && <p className="text-sm text-muted-foreground">Nota: {line.note}</p>}
              </li>;
            })}
          </ul>
          <Button variant="outline" className="cash-open-select" onClick={() => onSelect(tab)}>Apri conto <ArrowRight size={18}/></Button>
        </article>;
        })}
      </div>
    </main>
  </div>;
}