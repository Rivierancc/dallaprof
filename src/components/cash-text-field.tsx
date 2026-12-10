import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Campo di testo della Cassa: un tocco apre una finestra ancorata in alto, così la tastiera del tablet non copre né il testo né «Fatto». */
export function CashTextField({ label, title, value, onChange, placeholder, maxLength = 60, className }: {
  label: string; title: string; value: string; onChange: (value: string) => void; placeholder: string; maxLength?: number; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [host, setHost] = useState<Element | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // L'utente ha appena chiesto di scrivere: qui il cursore va nel campo, che resta in cima allo schermo.
  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }); }, [open]);
  const start = () => { setText(value); setHost(trigger.current?.closest('.cash-bank') ?? document.body); setOpen(true); };
  const confirm = () => { onChange(text.replace(/\s+/g, ' ').trim()); setOpen(false); };
  return <>
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="dialog" className={cn('cash-detail-input cash-textfield', className)} onClick={start}>
      {value ? <span>{value}</span> : <span className="text-muted-foreground">{placeholder}</span>}
    </button>
    {open && host && createPortal(
      <div className="cash-modal-backdrop cash-modal-top cash-keydialog-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) setOpen(false); }}>
        <section className="cash-keydialog cash-textdialog bg-card" onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Escape') setOpen(false);
          else if (e.key === 'Enter') { e.preventDefault(); confirm(); }
        }}>
          <header className="cash-textdialog-top">
            <h2 className="min-w-0 truncate text-base font-bold">{title}</h2>
            <Button type="button" variant="outline" className="h-11 font-bold" onClick={() => setOpen(false)}>Annulla</Button>
            <Button type="button" className="h-11 px-6 font-bold" onClick={confirm}>Fatto</Button>
          </header>
          <div className="cash-textdialog-row">
            <input ref={input} className="cash-detail-input" aria-label={title} placeholder={placeholder} maxLength={maxLength} enterKeyHint="done" autoComplete="off" value={text} onChange={e => setText(e.target.value)} />
            {text && <Button type="button" variant="ghost" className="h-11" onClick={() => { setText(''); input.current?.focus(); }}>Svuota</Button>}
          </div>
        </section>
      </div>, host)}
  </>;
}
