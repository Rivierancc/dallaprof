import { useState } from 'react';
import { cn } from '@/lib/utils';
import { CashTextDialog } from '@/components/cash-text-dialog';

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Campo di testo della Cassa: un tocco apre tasti rapidi e una tastiera disegnata a schermo. Non contiene alcun campo nativo, così la tastiera del tablet non si apre mai. */
export function CashTextField({ label, title, value, onChange, placeholder, maxLength = 60, className = 'cash-detail-input', shortcuts = [] }: {
  label: string; title: string; value: string; onChange: (value: string) => void; placeholder: string; maxLength?: number; className?: string; shortcuts?: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-label={label} aria-haspopup="dialog" className={cn('cash-textfield', className)} onClick={() => setOpen(true)}>
      {value ? <span>{value}</span> : <span className="text-muted-foreground">{placeholder}</span>}
    </button>
    {open && <CashTextDialog title={title} initial={value} placeholder={placeholder} maxLength={maxLength} shortcuts={shortcuts}
      onClose={() => setOpen(false)} onDone={text => { onChange(clean(text).slice(0, maxLength)); setOpen(false); }} />}
  </>;
}
