import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowBigUp, Delete } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { shortcutCompletes, TEXT_KEY_ROWS, textKeyPress } from '@/lib/cash-text-keys';

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Campo di testo della Cassa: un tocco apre tasti rapidi e una tastiera disegnata a schermo. Non contiene alcun campo nativo, così la tastiera del tablet non si apre mai. */
export function CashTextField({ label, title, value, onChange, placeholder, maxLength = 60, className = 'cash-detail-input', shortcuts = [] }: {
  label: string; title: string; value: string; onChange: (value: string) => void; placeholder: string; maxLength?: number; className?: string; shortcuts?: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [caps, setCaps] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { if (open) panel.current?.focus({ preventScroll: true }); }, [open]);
  const start = () => { setText(value); setCaps(false); setHost(trigger.current?.closest('.cash-bank') ?? document.body); setOpen(true); };
  const finish = (result: string) => { onChange(clean(result).slice(0, maxLength)); setOpen(false); };
  const press = (key: string, upper = caps) => setText(cur => textKeyPress(cur, key, maxLength, upper));
  const key = (ch: string) => <Button key={ch} type="button" variant="outline" className="cash-textkey" onClick={() => press(ch)}>{ch.toLocaleUpperCase('it')}</Button>;
  return <>
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="dialog" className={cn('cash-textfield', className)} onClick={start}>
      {value ? <span>{value}</span> : <span className="text-muted-foreground">{placeholder}</span>}
    </button>
    {open && host && createPortal(
      <div className="cash-modal-backdrop cash-keydialog-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) setOpen(false); }}>
        <section ref={panel} tabIndex={-1} className="cash-keydialog cash-textdialog bg-card" onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Escape') setOpen(false);
          else if (e.key === 'Enter') { e.preventDefault(); finish(text); }
          else if (e.key === 'Backspace') press('back');
          else if (!e.ctrlKey && !e.metaKey && !e.altKey && [...e.key].length === 1) { e.preventDefault(); press(e.key, false); }
        }}>
          <header className="cash-textdialog-top">
            <h2 className="min-w-0 truncate text-base font-bold">{title}</h2>
            <Button type="button" variant="outline" className="h-11 font-bold" onClick={() => setOpen(false)}>Annulla</Button>
            <Button type="button" className="h-11 px-6 font-bold" onClick={() => finish(text)}>Fatto</Button>
          </header>
          <output className="cash-textdialog-display" aria-label="Testo" aria-live="polite">
            {text ? <strong>{text}</strong> : <span className="text-muted-foreground">{placeholder}</span>}<i aria-hidden="true" />
          </output>
          {shortcuts.length > 0 && <div className="cash-textdialog-shortcuts" role="group" aria-label="Scelte rapide">
            {shortcuts.map(s => <Button key={s} type="button" variant="secondary" className="h-11 font-bold" onClick={() => { if (shortcutCompletes(s)) finish(s); else setText(s.slice(0, maxLength)); }}>{s.trim()}</Button>)}
          </div>}
          <div className="cash-textkeys" role="group" aria-label="Tastiera">
            {TEXT_KEY_ROWS.map((row, i) => <div key={row} className="cash-textkeys-row">
              {i === 3 && <Button type="button" variant={caps ? 'default' : 'outline'} aria-pressed={caps} aria-label="Maiuscole" className="cash-textkey cash-textkey-tool" onClick={() => setCaps(v => !v)}><ArrowBigUp size={22} /></Button>}
              {[...row].map(key)}
              {i === 3 && <Button type="button" variant="outline" aria-label="Cancella ultima lettera" className="cash-textkey cash-textkey-tool" onClick={() => press('back')}><Delete size={22} /></Button>}
            </div>)}
            <div className="cash-textkeys-row">
              <Button type="button" variant="outline" aria-label="Svuota" className="cash-textkey cash-textkey-tool" onClick={() => press('clear')}>C</Button>
              <Button type="button" variant="outline" className="cash-textkey cash-textkey-space" onClick={() => press('space')}>Spazio</Button>
            </div>
          </div>
        </section>
      </div>, host)}
  </>;
}
