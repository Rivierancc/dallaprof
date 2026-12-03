import { useMemo, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Palette, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ColorSwatchPicker } from '@/components/color-swatch-picker';
import { defaultCategoryColor } from '@/lib/cash-bank';
import { saveCashCategoryColor, saveCashColor } from '@/lib/cash-bank.functions';
import { cashQueryOptions } from '@/lib/cash-bank-query';
import { euro, type Category, type Product } from '@/lib/menu';

export function BackOfficeColors({
  categories,
  products,
  onNotice,
}: {
  categories: Category[];
  products: Product[];
  onNotice: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const saveProdColor = useServerFn(saveCashColor);
  const saveCatColor = useServerFn(saveCashCategoryColor);
  const [selectedCat, setSelectedCat] = useState<string>(categories[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeCat = categories.find((c) => c.id === selectedCat) ?? categories[0] ?? null;

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) return products.filter((p) => p.name.toLowerCase().includes(q));
    if (!activeCat) return [];
    return products.filter((p) => p.category_id === activeCat.id);
  }, [products, activeCat, search]);

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['menu'] }),
      qc.invalidateQueries({ queryKey: cashQueryOptions.queryKey }),
    ]);
  };

  const updateCategoryColor = async (cat: Category, color: string) => {
    setBusyId(cat.id);
    try {
      await saveCatColor({ data: { categoryId: cat.id, color } });
      await refreshAll();
      onNotice(color ? `Colore di «${cat.name}» aggiornato.` : `«${cat.name}» ripristinata al colore automatico.`);
    } catch {
      onNotice('Impossibile salvare il colore della categoria.');
    } finally {
      setBusyId(null);
    }
  };

  const updateProductColor = async (prod: Product, color: string) => {
    setBusyId(prod.id);
    try {
      await saveProdColor({ data: { productId: prod.id, color } });
      await refreshAll();
      onNotice(color ? `Colore di «${prod.name}» salvato.` : `«${prod.name}» ora segue il colore della categoria.`);
    } catch {
      onNotice('Impossibile salvare il colore del piatto.');
    } finally {
      setBusyId(null);
    }
  };

  if (!categories.length) {
    return (
      <section className="cash-bo-card bg-card">
        <h2 className="text-xl font-bold">Colori delle tessere</h2>
        <p className="mt-2 text-sm text-muted-foreground">Nessuna categoria presente nel menu.</p>
      </section>
    );
  }

  const activeCatColor = activeCat ? defaultCategoryColor(activeCat.id, categories) : '#218b62';
  const customCount = products.filter((p) => p.cash_color).length;

  return (
    <div className="space-y-5">
      <section className="cash-bo-card bg-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Palette size={20} className="text-primary" />
              Colori delle tessere
            </h2>
            <p className="text-sm text-muted-foreground">
              Ogni piatto eredita il colore della sua categoria. Tocca una categoria o un singolo piatto per cambiare subito la cornice.
            </p>
          </div>
          <label className="cash-search">
            <Search size={18} />
            <input
              aria-label="Cerca piatto per colore"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca un piatto…"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2 border-t pt-4">
          {categories.map((cat) => {
            const col = defaultCategoryColor(cat.id, categories);
            const isSelected = !search.trim() && activeCat?.id === cat.id;
            return (
              <Button
                key={cat.id}
                type="button"
                variant={isSelected ? 'default' : 'outline'}
                onClick={() => { setSelectedCat(cat.id); setSearch(''); }}
                className="gap-2"
              >
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 rounded-full border border-background"
                  style={{ backgroundColor: col }}
                />
                <span>{cat.name}</span>
              </Button>
            );
          })}
        </div>
      </section>

      {activeCat && !search.trim() && (
        <section
          className="cash-bo-card bg-card flex flex-wrap items-center justify-between gap-4 border-l-4"
          style={{ borderLeftColor: activeCatColor }}
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Colore della categoria</p>
            <h3 className="text-lg font-bold">{activeCat.name}</h3>
            <p className="text-sm text-muted-foreground">
              {activeCat.cash_color
                ? 'Colore personalizzato attivo per tutti i piatti senza colore proprio.'
                : 'Usa il colore automatico predefinito.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ColorSwatchPicker
              value={activeCat.cash_color}
              fallbackColor={activeCatColor}
              resetLabel="Colore automatico"
              title={`Colore categoria · ${activeCat.name}`}
              buttonLabel="Cambia colore categoria"
              disabled={busyId === activeCat.id}
              onPick={(color) => updateCategoryColor(activeCat, color)}
            />
          </div>
        </section>
      )}

      <section className="cash-bo-card bg-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold">
            {search.trim() ? `Risultati per «${search.trim()}»` : `Piatti in ${activeCat?.name ?? ''}`} ({visibleProducts.length})
          </h3>
          {customCount > 0 && (
            <span className="text-xs font-semibold text-muted-foreground">
              {customCount} {customCount === 1 ? 'piatto con colore personalizzato' : 'piatti con colore personalizzato'}
            </span>
          )}
        </div>

        {visibleProducts.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nessun piatto da mostrare.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((prod) => {
              const catCol = defaultCategoryColor(prod.category_id, categories);
              const effective = prod.cash_color || catCol;
              const isCustom = Boolean(prod.cash_color);
              return (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-3 rounded-xl border-2 bg-background p-3 shadow-xs"
                  style={{ borderColor: effective } as CSSProperties}
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{prod.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {euro(prod.price)} · {isCustom ? 'Colore personalizzato' : 'Colore categoria'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {isCustom && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={busyId === prod.id}
                        title="Ripristina colore categoria"
                        aria-label={`Ripristina colore categoria per ${prod.name}`}
                        onClick={() => void updateProductColor(prod, '')}
                      >
                        <RotateCcw size={16} />
                      </Button>
                    )}
                    <ColorSwatchPicker
                      value={prod.cash_color}
                      fallbackColor={catCol}
                      resetLabel="Usa colore categoria"
                      title={`Colore tessera · ${prod.name}`}
                      disabled={busyId === prod.id}
                      onPick={(color) => updateProductColor(prod, color)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}