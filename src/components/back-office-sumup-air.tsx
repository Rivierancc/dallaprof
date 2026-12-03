import { useEffect, useState } from 'react';
import { CreditCard, ExternalLink, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  buildSumupAirLaunchUrl,
  DEFAULT_SUMUP_AIR_APP_ID,
  DEFAULT_SUMUP_AIR_CONFIG,
  isSumupAirReady,
  loadSumupAirConfig,
  saveSumupAirConfig,
  type SumupAirConfig,
} from '@/lib/sumup-air';

export function BackOfficeSumupAir() {
  const [cfg, setCfg] = useState<SumupAirConfig>(DEFAULT_SUMUP_AIR_CONFIG);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setCfg(loadSumupAirConfig());
  }, []);

  const ready = isSumupAirReady(cfg);

  const handleSave = () => {
    const saved = saveSumupAirConfig(cfg);
    setCfg(saved);
    if (saved.enabled && !saved.affiliateKey) {
      setNotice('Salvato, ma manca la Chiave Affiliato SumUp: inseriscila per attivare l’avvio automatico.');
    } else if (saved.enabled) {
      setNotice('POS SumUp Air automatico attivo su questo iPad.');
    } else {
      setNotice('Configurazione POS salvata (avvio automatico disattivato).');
    }
  };

  const handleTest = () => {
    if (!cfg.affiliateKey.trim()) {
      setNotice('Inserisci prima la Chiave Affiliato SumUp per provare il collegamento.');
      return;
    }
    saveSumupAirConfig(cfg);
    const url = buildSumupAirLaunchUrl({
      amount: 1.0,
      title: 'Prova collegamento POS',
      foreignTxId: `test-${Date.now()}`,
      affiliateKey: cfg.affiliateKey,
      appId: cfg.appId,
      returnUrlBase: window.location.href,
    });
    window.location.href = url;
  };

  return (
    <section className="cash-bo-card bg-card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <CreditCard size={20} />POS SumUp Air (iPad)
          </h2>
          <p className="text-sm text-muted-foreground">
            Quando tocchi «Carta» nella Cassa Banco, apre subito l’app SumUp sull’iPad con l’importo esatto e sveglia il lettore Air via Bluetooth. Al termine torna automaticamente in cassa con l’esito.
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${ready ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
          {ready ? 'Automatico attivo' : 'Modalità manuale'}
        </span>
      </div>

      <div className="rounded-xl border bg-background p-4 space-y-4">
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={e => { setCfg({ ...cfg, enabled: e.target.checked }); setNotice(''); }}
            className="size-4 shrink-0"
          />
          <span>Avvia automaticamente il POS SumUp Air su questo iPad al tocco di «Carta»</span>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold">
            Chiave Affiliato SumUp (Affiliate Key)
            <input
              aria-label="Chiave Affiliato SumUp"
              value={cfg.affiliateKey}
              onChange={e => { setCfg({ ...cfg, affiliateKey: e.target.value }); setNotice(''); }}
              placeholder="Es. sup_afk_... oppure 7ca84f17-..."
              autoComplete="off"
              className="rounded-lg border bg-card px-3 py-2 font-mono text-sm font-normal"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Identificativo App (App ID)
            <input
              aria-label="App ID SumUp"
              value={cfg.appId}
              onChange={e => { setCfg({ ...cfg, appId: e.target.value }); setNotice(''); }}
              placeholder={DEFAULT_SUMUP_AIR_APP_ID}
              autoComplete="off"
              className="rounded-lg border bg-card px-3 py-2 font-mono text-sm font-normal"
            />
          </label>
        </div>

        <p className="text-xs text-muted-foreground">
          La Chiave Affiliato si crea gratuitamente dal tuo account SumUp (sezione Sviluppatori → Chiavi affiliato) associandola all’App ID <strong>{DEFAULT_SUMUP_AIR_APP_ID}</strong> per Safari su iPad. Questa impostazione vale solo per questo dispositivo.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={handleSave}>
            <Save size={16} />Salva configurazione POS
          </Button>
          <Button variant="outline" disabled={!cfg.affiliateKey.trim()} onClick={handleTest}>
            <ExternalLink size={16} />Prova apertura app SumUp (1,00 €)
          </Button>
          {notice && <p role="status" className="text-sm font-semibold">{notice}</p>}
        </div>
      </div>
    </section>
  );
}