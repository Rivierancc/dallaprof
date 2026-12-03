import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, ChefHat, Monitor, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cashIsInKitchen, cashIsTotemTab, cashLineNotes, type CashTab } from '@/lib/cash-bank';
import { euro, type Product } from '@/lib/menu';
import { isCashMenu } from '@/lib/cash-menu-detail';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { productChannel } from '@/lib/deliveroo';

export function CashOpenTabs({ tabs, products, onClose, onSelect }: {
  tabs: CashTab[]; products: Product[]; onClose: () => void; onSelect: (tab: CashTab) => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return <div className="cash-bank cash-open-tabs bg-background text-foreground">
    <header className="cash-open-header border-b bg-card">
      <Button variant="outline" className="cash-command" onClick={onClose}><ArrowLeft size={20}/>Torna alla cassa</Button>
      <h1 className="text-2xl font-bold">Ordini aperti <span className="text-muted-foreground">({tabs.length})</span></h1>
    </header>
    <main className="cash-open-body">
      {!tabs.length && <p className="py-16 text-center text-muted-foreground">Nessun conto aperto</p>}
      <div className="cash-open-grid">
        {tabs.map(tab => {
          const channels = tab.items.map(l => productChannel(products.find(p => p.id === l.productId)?.category_id ?? ''));
          const tabCh = cashIsTotemTab(tab) ? 'totem' : channels.includes('justeat') ? 'justeat' : channels.includes('deliveroo') ? 'deliveroo' : 'shop';
          const cardClass = tabCh === 'justeat' ? 'cash-open-card cash-open-card-justeat' : tabCh === 'deliveroo' ? 'cash-open-card cash-open-card-deliveroo' : tabCh === 'totem' ? 'cash-open-card cash-open-card-totem' : 'cash-open-card cash-open-card-shop';
          return <article key={tab.id} className={cardClass}>
          <div className="cash-open-reference border-b">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {tabCh === 'totem' && <span className="cash-totem-tag"><Monitor size={15}/>Dal Totem · Ordine {String(tab.customer_number).padStart(2, '0')}</span>}
                {tabCh === 'deliveroo' && <span className="cash-delivery-tag"><DeliverooIcon size={15}/>Deliveroo</span>}
                {tabCh === 'justeat' && <span className="cash-justeat-tag"><JustEatIcon size={15}/>Just Eat</span>}
                {cashIsInKitchen(tab)
                  ? <span className="cash-kitchen-tag cash-kitchen-sent"><ChefHat size={14}/>In cucina{tab.kitchen_order_number != null ? ` #${String(tab.kitchen_order_number).padStart(2, '0')}` : ''} · Da saldare</span>
                  : <span className="cash-kitchen-tag cash-kitchen-pending">In cassa · Da inviare</span>}
              </div>
              <h2 className="text-xl font-bold">{tab.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{tab.people ? `${tab.people} persone · ` : ''}{tabCh !== 'shop' || tab.dine_option === 'asporto' ? 'Asporto' : 'Al banco'} · {new Date(tab.updated_at).toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })}</p>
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