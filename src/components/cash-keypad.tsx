import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Delete } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { keypadAmount, keypadPress, type KeypadKey } from '@/lib/cash-open-item';

/** Tasto fisico → tasto del tastierino (per chi ha una tastiera collegata). */
export function keypadKeyFor(key: string, decimals = true): KeypadKey | null {
  if (/^[0-9]$/.test(key)) return key as KeypadKey;
  if (decimals && (key === ',' || key === '.')) return ',';
  if (key === 'Backspace') return 'back';
  return null;
}

/** Tastierino a schermo: sostituisce la tastiera del tablet, che copre metà pagina. */
export function CashKeypad({ onPress, decimals = true, className }: { onPress: (key: KeypadKey) => void; decimals?: boolean; className?: string }) {
  const digit = (key: KeypadKey) => <Button key={key} type="button" variant="outline" className="cash-key" onClick={() => onPress(key)}>{key}</Button>;
  return <div className={cn('cash-keypad', className)} role="group" aria-label="Tastierino">
    {(['7', '8', '9'] as const).map(digit)}
    <Button type="button" variant="outline" className="cash-key cash-key-tool" aria-label="Cancella ultima cifra" onClick={() => onPress('back')}><Delete size={24} /></Button>
    {(['4', '5', '6'] as const).map(digit)}
    <Button type="button" variant="outline" className="cash-key cash-key-tool cash-key-tall" aria-label="Azzera" onClick={() => onPress('clear')}>C</Button>
    {(['1', '2', '3'] as const).map(digit)}
    <Button type="button" variant="outline" className="cash-key cash-key-wide" onClick={() => onPress('0')}>0</Button>
    {digit('00')}
    <Button type="button" variant="outline" className="cash-key" disabled={!decimals} onClick={() => onPress(',')}>,</Button>
  </div>;
}

const shown = (value: number, decimals: boolean) => decimals ? value.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(Math.round(value));

/** Campo numerico della Cassa: un tocco apre il tastierino a schermo, mai la tastiera del tablet. */
export function CashKeypadField({ label, value, onChange, decimals = true, min = 0, max = 9999.99, unit, placeholder = '—', className, id, onClear }: {
  label: string; value: number | null; onChange: (value: number) => void; decimals?: boolean; min?: number; max?: number; unit?: string; placeholder?: string; className?: string; id?: string; onClear?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [host, setHost] = useState<Element | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { if (open) panel.current?.focus({ preventScroll: true }); }, [open]);
  const start = () => { setText(''); setHost(trigger.current?.closest('.cash-bank') ?? document.body); setOpen(true); };
  const press = (key: KeypadKey) => setText(cur => keypadPress(cur, key));
  const confirm = () => {
    if (text) onChange(Math.min(max, Math.max(min, decimals ? keypadAmount(text) : Math.round(keypadAmount(text)))));
    setOpen(false);
  };
  return <>
    <button ref={trigger} id={id} type="button" aria-label={label} aria-haspopup="dialog" className={cn('cash-keyfield', className)} onClick={start}>
      {value === null ? <span className="text-muted-foreground">{placeholder}</span> : shown(value, decimals)}
    </button>
    {open && host && createPortal(
      <div className="cash-modal-backdrop cash-keydialog-backdrop" role="dialog" aria-modal="true" aria-label={label} onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) setOpen(false); }}>
        <section ref={panel} tabIndex={-1} className="cash-keydialog bg-card" onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Escape') { setOpen(false); return; }
          if (e.key === 'Enter') { e.preventDefault(); confirm(); return; }
          const key = keypadKeyFor(e.key, decimals);
          if (key) press(key);
        }}>
          <h2 className="text-base font-bold">{label}</h2>
          <output className="cash-open-display" aria-label="Valore" aria-live="polite">
            {unit && <span>{unit}</span>}
            <strong className={text ? '' : 'text-muted-foreground'}>{text || (value === null ? '0' : shown(value, decimals))}</strong>
          </output>
          <CashKeypad onPress={press} decimals={decimals} className="cash-keydialog-keys" />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-12 font-bold" onClick={() => setOpen(false)}>Annulla</Button>
            <Button type="button" className="h-12 font-bold" onClick={confirm}>Conferma</Button>
            {onClear && value !== null && <Button type="button" variant="ghost" className="col-span-2 h-10" onClick={() => { onClear(); setOpen(false); }}>Togli il valore</Button>}
          </div>
        </section>
      </div>, host)}
  </>;
}
