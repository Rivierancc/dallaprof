import { useState, type CSSProperties } from 'react';
import { Palette, RotateCcw, X } from 'lucide-react';
import { CASH_PALETTE } from '@/lib/cash-bank';

type ColorSwatchPickerProps = {
  /** Colore salvato ('' = automatico / eredita categoria). */
  value: string;
  /** Colore effettivo mostrato quando value è vuoto. */
  fallbackColor: string;
  /** Etichetta del pulsante di ripristino (es. "Colore categoria" o "Automatico"). */
  resetLabel: string;
  /** Titolo della finestra scelta colore. */
  title: string;
  /** Testo compatto del pulsante (opzionale). */
  buttonLabel?: string;
  disabled?: boolean;
  /** Chiamato immediatamente quando l'utente sceglie o ripristina un colore. */
  onPick: (color: string) => void | Promise<unknown>;
};

export function ColorSwatchPicker({
  value,
  fallbackColor,
  resetLabel,
  title,
  buttonLabel,
  disabled,
  onPick,
}: ColorSwatchPickerProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const effective = value || fallbackColor;

  const pick = async (next: string) => {
    setSaving(true);
    try {
      await onPick(next);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled || saving}
        onClick={() => setOpen(true)}
        title={title}
        aria-label={title}
        className="tap inline-flex items-center gap-2 rounded-xl border bg-secondary px-3 py-2 text-base font-bold text-secondary-foreground transition-colors hover:bg-secondary/80 disabled:opacity-50"
      >
        <span
          aria-hidden="true"
          className="h-5 w-5 shrink-0 rounded-full border-2 border-background shadow-sm"
          style={{ backgroundColor: effective }}
        />
        {buttonLabel ? <span>{buttonLabel}</span> : <Palette size={18} />}
      </button>

      {open && (
        <div className="cash-modal-backdrop" onClick={() => !saving && setOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="cash-modal bg-card text-card-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold">{title}</h2>
              <button
                type="button"
                aria-label="Chiudi colori"
                disabled={saving}
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted"
              >
                <X size={20} />
              </button>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Tocca un colore per applicarlo subito{value ? ' (personalizzato)' : ` (${resetLabel.toLowerCase()})`}.
            </p>

            <div className="cash-palette mt-4">
              {CASH_PALETTE.map((color, i) => (
                <button
                  key={color}
                  type="button"
                  disabled={saving}
                  aria-label={`Colore ${i + 1}`}
                  aria-pressed={value.toLowerCase() === color.toLowerCase()}
                  title={color}
                  style={{ '--swatch': color } as CSSProperties}
                  className="cash-swatch rounded-lg border"
                  onClick={() => void pick(color)}
                />
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <span>Altro colore</span>
                <input
                  type="color"
                  aria-label="Colore libero"
                  disabled={saving}
                  value={effective.startsWith('#') ? effective : '#218b62'}
                  onChange={(e) => void pick(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent p-0.5"
                />
              </label>

              <button
                type="button"
                disabled={saving || value === ''}
                onClick={() => void pick('')}
                className="inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-40"
              >
                <RotateCcw size={15} />
                {resetLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}