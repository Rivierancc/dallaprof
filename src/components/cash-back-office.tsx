import { useEffect, useState } from 'react';
import { stockLow } from '@/lib/stock-use';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Bike,
  BookOpen,
  Building2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  History,
  KeyRound,
  LifeBuoy,
  Lock,
  Package,
  ChefHat,  Palette,
  Presentation,
  Printer,
  Tag,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BackOfficeAccess } from '@/components/back-office-access';
import { BackOfficeBook } from '@/components/back-office-book';
import { BackOfficeColors } from '@/components/back-office-colors';
import { BackOfficeRecipes } from '@/components/back-office-recipes';
import { BackOfficeEmergency } from '@/components/back-office-emergency';
import { BackOfficeDelivery } from '@/components/back-office-delivery';
import { BackOfficePrinters } from '@/components/back-office-printers';
import { BackOfficeSumupAir } from '@/components/back-office-sumup-air';
import { SumupSettings } from '@/components/sumup-settings';
import { FoldPresentation } from '@/components/fold';
import { CashCloseModal } from '@/components/cash-close-modal';
import { CashSoldHistory } from '@/components/cash-sold-history';
import { CashReorderReport } from '@/components/cash-reorder-report';
import { loadPrinter, printCashReceipt, resolvePrinters, type CashReceipt } from '@/lib/epson';
import { FISCAL_CONFIG_EVENT, fiscalConfigKey, isFiscalModeActive, readFiscalConfig } from '@/lib/epson-fiscal';
import { companyQuery } from '@/components/company-identity';
import { bannerQueryOptions } from '@/components/display-banner';
import { menuQueryOptions } from '@/lib/menu';
import { BackOfficeExpiries } from '@/components/back-office-expiries';
import { BackOfficeNutrition } from '@/components/back-office-nutrition';

type TabKey = 'quadratura' | 'prima-nota' | 'resoconto' | 'venduti' | 'riordino' | 'scadenze' | 'etichette' | 'scorte' | 'menu' | 'ricette' | 'colori' | 'delivery' | 'stampanti' | 'pos' | 'emergenza' | 'accesso';

const TABS: { key: TabKey; label: string; icon: typeof Wallet }[] = [
  { key: 'quadratura', label: 'Quadratura cassetto', icon: Wallet },
  { key: 'prima-nota', label: 'Prima Nota', icon: FileText },
  { key: 'resoconto', label: 'Resoconto', icon: Banknote },
  { key: 'venduti', label: 'Ordini chiusi', icon: History },
  { key: 'riordino', label: 'Riordino materie prime', icon: ClipboardList },
  { key: 'scorte', label: 'Scorte & Giacenze', icon: Package },
  { key: 'scadenze', label: 'Scadenziario prodotti', icon: AlertTriangle },
  { key: 'etichette', label: 'Valori nutrizionali & Etichette', icon: Tag },
  { key: 'menu', label: 'Gestione Menu', icon: UtensilsCrossed },
  { key: 'ricette', label: 'Ricette e dosi', icon: ChefHat },
  { key: 'colori', label: 'Colori tessere', icon: Palette },
  { key: 'delivery', label: 'Canali Delivery', icon: Bike },
  { key: 'stampanti', label: 'Stampanti & Fiscale', icon: Printer },
  { key: 'pos', label: 'Terminale POS', icon: CreditCard },
  { key: 'emergenza', label: 'Scontrino di emergenza', icon: LifeBuoy },
  { key: 'accesso', label: 'Accesso Cassa', icon: KeyRound },
];

export function CashBackOffice({ name, invoicesEnabled = false, showExpiries = false }: { name: string; invoicesEnabled?: boolean; showExpiries?: boolean }) {
  const [tab, setTab] = useState<TabKey | null>(showExpiries ? 'scadenze' : null);
  const [notice, setNotice] = useState('');
  const [closeModal, setCloseModal] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const { data: menu } = useQuery(menuQueryOptions);
  const { data: company } = useQuery(companyQuery);
  const { data: banner } = useQuery(bannerQueryOptions);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      const cfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
      setDemoMode(!isFiscalModeActive(cfg));
    };
    sync();
    window.addEventListener(FISCAL_CONFIG_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(FISCAL_CONFIG_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const reprint = async (receipt: CashReceipt) => {
    try {
      const shared = resolvePrinters(banner as Record<string, unknown> | undefined, loadPrinter()).totem;
      await printCashReceipt(shared.ip ? shared : loadPrinter(), receipt, { title: name || 'Cassa', logoUrl: company?.logo });
      setNotice('Ricevuta inviata alla stampante.');
    } catch {
      setNotice('Stampante non raggiungibile: controlla l’indirizzo in Stampanti & Fiscale.');
    }
  };

  const lowStockCount = (menu?.ingredients ?? []).filter(stockLow).length;

  return (
    <div className="cash-bank bg-background text-foreground">
      <header className="cash-header cash-bo-header border-b bg-card print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <span className="cash-brand-icon"><Building2 size={24} /></span>
          <div className="min-w-0">
            <h1 className="cash-brand-name">{name || 'Back Office'}</h1>
            <p className="text-sm text-muted-foreground">Back Office · Incassi, Prima Nota e gestione locale</p>
          </div>
        </div>
        <div className="cash-bo-header-actions">
          <Button
            variant="destructive"
            className="cash-bo-command"
            onClick={() => setCloseModal(true)}
          >
            <Lock size={18} /><span>Chiudi cassa</span>
          </Button>
          <Button asChild variant="outline" className="cash-bo-command">
            <Link to="/cassa"><ArrowLeft size={18} />Torna alla Cassa</Link>
          </Button>
        </div>
      </header>
      {demoMode && (
        <div role="status" className="cash-demo-banner print:hidden">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-destructive" />
            Modalità Demo (non fiscale): le operazioni non emettono scontrino fiscale.
          </span>
          <Button size="sm" variant="outline" onClick={() => setTab('stampanti')}>
            Vai a Stampanti &amp; Fiscale
          </Button>
        </div>
      )}

      <div className="cash-bo-layout">
        {tab === null && <nav aria-label="Sezioni Back Office" className="cash-bo-nav print:hidden">
          <p className="cash-section-label">BACK OFFICE</p>
          {TABS.map(item => {
            const Icon = item.icon;
            return (
              <Button
                key={item.key}
                variant="outline"
                aria-pressed={tab === item.key}
                className="cash-bo-tile"
                onClick={() => { setTab(item.key); setNotice(''); }}
              >
                <Icon size={20} className="shrink-0" />
                <span>{item.label}</span>
              </Button>
            );
          })}
          <p className="cash-section-label mt-4">DOCUMENTI E GUIDE</p>
          {invoicesEnabled && (
            <Button asChild variant="outline" className="cash-bo-tile">
              <Link to="/fatture"><FileText size={20} className="shrink-0" /><span>Riviera Fattura</span></Link>
            </Button>
          )}
          <Button asChild variant="outline" className="cash-bo-tile">
            <Link to="/ddt"><ClipboardList size={20} className="shrink-0" /><span>DDT · Documenti di trasporto</span></Link>
          </Button>
          <Button asChild variant="outline" className="cash-bo-tile">
            <Link to="/manuale" hash="cassa-banco"><BookOpen size={20} className="shrink-0" /><span>Istruzioni</span></Link>
          </Button>
          <Button asChild variant="outline" className="cash-bo-tile">
            <Link to="/presentazione"><Presentation size={20} className="shrink-0" /><span>Presentazione</span></Link>
          </Button>
        </nav>}

        {tab !== null && <main className="cash-bo-content">
          <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
            <Button variant="outline" className="cash-bo-command w-auto" onClick={() => { setTab(null); setNotice(''); }}>
              <ArrowLeft size={18} />Back Office
            </Button>
            <h2 className="min-w-0 text-xl font-bold">{TABS.find(item => item.key === tab)?.label}</h2>
          </div>
          {notice && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm font-semibold">
              <span>{notice}</span>
              <Button size="sm" variant="ghost" onClick={() => setNotice('')}>OK</Button>
            </div>
          )}

          {(tab === 'quadratura' || tab === 'prima-nota' || tab === 'resoconto') && <BackOfficeBook key={tab} section={tab} />}
          {tab === 'scadenze' && <BackOfficeExpiries />}
          {tab === 'etichette' && <BackOfficeNutrition />}

          {tab === 'venduti' && (
            <CashSoldHistory embedded onClose={() => setTab(null)} onReprint={reprint} />
          )}

          {tab === 'riordino' && <CashReorderReport embedded name={name} />}

          {tab === 'scorte' && (
            <section className="cash-bo-card bg-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold">Scorte, Giacenze e Allergeni</h2>
                  <p className="text-sm text-muted-foreground">
                    Controlla la disponibilità degli ingredienti, le soglie minime di riordino, gli allergeni e i prodotti surgelati.
                  </p>
                </div>
                <Button asChild className="cash-bo-command">
                  <Link to="/scorte"><Package size={18} />Apri Scorte e Giacenze<ExternalLink size={16} /></Link>
                </Button>
              </div>
              <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
                <div className="rounded-lg border bg-background p-4">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Ingredienti in archivio</span>
                  <strong className="mt-1 block text-2xl font-extrabold">{menu?.ingredients.length ?? 0}</strong>
                </div>
                <div className="rounded-lg border bg-background p-4">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Da riordinare / in esaurimento</span>
                  <strong className={`mt-1 block text-2xl font-extrabold ${lowStockCount > 0 ? 'text-destructive' : 'text-primary'}`}>{lowStockCount}</strong>
                </div>
              </div>
            </section>
          )}

          {tab === 'menu' && (
            <section className="cash-bo-card bg-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold">Gestione Menu del Locale</h2>
                  <p className="text-sm text-muted-foreground">
                    Aggiungi o modifica categorie, piatti, prezzi, ingredienti e foto. Ogni modifica si aggiorna automaticamente su Cassa, Totem e Tablet della sala.
                  </p>
                </div>
                <Button asChild className="cash-bo-command">
                  <Link to="/menu"><UtensilsCrossed size={18} />Apri Gestione Menu<ExternalLink size={16} /></Link>
                </Button>
              </div>
              <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
                <div className="rounded-lg border bg-background p-4">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Categorie attive</span>
                  <strong className="mt-1 block text-2xl font-extrabold">{menu?.categories.length ?? 0}</strong>
                </div>
                <div className="rounded-lg border bg-background p-4">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Piatti e prodotti</span>
                  <strong className="mt-1 block text-2xl font-extrabold">{menu?.products.length ?? 0}</strong>
                </div>
              </div>
            </section>
          )}

          {tab === 'ricette' && <BackOfficeRecipes onNotice={setNotice} />}

            {tab === 'delivery' && <BackOfficeDelivery />}

          {tab === 'colori' && (
            <BackOfficeColors
              categories={menu?.categories ?? []}
              products={menu?.products ?? []}
              onNotice={setNotice}
            />
          )}

          {tab === 'stampanti' && <BackOfficePrinters menu={menu} />}

          {tab === 'pos' && (
            <div className="space-y-6">
              <FoldPresentation.Provider value="content"><SumupSettings /></FoldPresentation.Provider>
              <BackOfficeSumupAir />
            </div>
          )}

          {tab === 'emergenza' && <BackOfficeEmergency name={name} />}

          {tab === 'accesso' && <BackOfficeAccess />}
        </main>}
      </div>
      {closeModal && <CashCloseModal onClose={() => setCloseModal(false)} />}
    </div>
  );
}
