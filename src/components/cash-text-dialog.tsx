import { useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowBigUp, CornerDownLeft, Delete } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashTextKey } from '@/components/cash-text-key';
import { shortcutCompletes, SYMBOL_KEY_ROWS, TEXT_KEY_ROWS, textKeyPress, textSentenceStart } from '@/lib/cash-text-keys';

/**
 * Finestra con la tastiera disegnata a schermo. È un dialogo Radix portato sul body, così sta sopra anche
 * a un'altra finestra aperta senza chiuderla e senza restare tagliata dentro di essa. Non contiene campi nativi.
 */
export function CashTextDialog({ title, initial, placeholder = '', maxLength, shortcuts = [], auto = true, multiline = false, footer, onDone, onClose }: {
  title: string; initial: string; placeholder?: string; maxLength: number; shortcuts?: readonly string[]; auto?: boolean; multiline?: boolean;
  footer?: ReactNode; onDone: (text: string) => void; onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const currentText = useRef(initial);
  const [shift, setShift] = useState<'off' | 'once' | 'locked'>(() => auto && textSentenceStart(initial) ? 'once' : 'off');
  const lastShiftTap = useRef(0);
  const caps = shift !== 'off';
  const [symbols, setSymbols] = useState(false);
  const press = (key: string, upper = caps) => {
    const previous = currentText.current;
    const next = textKeyPress(previous, key, maxLength, upper, false);
    currentText.current = next;
    setText(next);
    lastShiftTap.current = 0;
    if (shift !== 'locked' && next !== previous) {
      if (/\p{L}/u.test(key) && [...key].length === 1) setShift('off');
      else if (auto && textSentenceStart(next)) setShift('once');
    }
  };
  const toggleShift = () => {
    const now = Date.now();
    setShift(shift === 'locked' ? 'off' : now - lastShiftTap.current < 400 ? 'locked' : caps ? 'off' : 'once');
    lastShiftTap.current = now;
  };
  const rows = symbols ? SYMBOL_KEY_ROWS : TEXT_KEY_ROWS;
  const key = (ch: string) => <CashTextKey key={ch} variant="outline" className="cash-textkey" onPress={() => press(ch)}>{caps ? ch.toLocaleUpperCase('it') : ch}</CashTextKey>;
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className="cash-screenkeys-overlay" />
    <Dialog.Content aria-label={title} aria-describedby={undefined} className="cash-screenkeys cash-keydialog cash-textdialog"
      onOpenAutoFocus={e => { e.preventDefault(); (e.currentTarget as HTMLElement).focus({ preventScroll: true }); }}
      onCloseAutoFocus={e => e.preventDefault()}
      onKeyDown={e => {
        if (e.key === 'Escape') return;
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); if (multiline) press('enter'); else onDone(text); }
        else if (e.key === 'Backspace') press('back');
        else if (!e.ctrlKey && !e.metaKey && !e.altKey && [...e.key].length === 1) { e.preventDefault(); press(e.key, false); }
      }}>
      <header className="cash-textdialog-top">
        <Dialog.Title className="min-w-0 truncate text-base font-bold">{title}</Dialog.Title>
        <Button type="button" variant="outline" className="h-11 font-bold" onClick={onClose}>Annulla</Button>
        <Button type="button" className="h-11 px-6 font-bold" onClick={() => onDone(text)}>Fatto</Button>
      </header>
      <output className={`cash-textdialog-display${multiline ? ' cash-textdialog-multiline' : ''}`} aria-label="Testo" aria-live="polite">
        {text ? <strong>{text}</strong> : <span className="text-muted-foreground">{placeholder}</span>}<i aria-hidden="true" />
      </output>
      {shortcuts.length > 0 && <div className="cash-textdialog-shortcuts" role="group" aria-label="Scelte rapide">
        {shortcuts.map(s => <Button key={s} type="button" variant="secondary" className="h-11 font-bold" onClick={() => { if (shortcutCompletes(s)) onDone(s); else { currentText.current = s.slice(0, maxLength); setText(currentText.current); } }}>{s.trim()}</Button>)}
      </div>}
      <div className="cash-textkeys" role="group" aria-label="Tastiera">
        {rows.map((row, i) => <div key={row} className="cash-textkeys-row">
          {i === 3 && <CashTextKey type="button" variant={caps ? 'default' : 'outline'} aria-pressed={caps} aria-label="Maiuscole" title={shift === 'locked' ? 'Maiuscole bloccate: tocca per disattivare' : 'Maiuscola: doppio tocco per bloccare'} className="cash-textkey cash-textkey-tool" onPress={toggleShift}><ArrowBigUp size={22} />{shift === 'locked' && <span aria-hidden="true">•</span>}</CashTextKey>}
          {[...row].map(key)}
          {i === 3 && <CashTextKey type="button" variant="outline" repeat aria-label="Cancella ultima lettera" className="cash-textkey cash-textkey-tool" onPress={() => press('back')}><Delete size={22} /></CashTextKey>}
        </div>)}
        <div className="cash-textkeys-row">
          <CashTextKey type="button" variant="outline" aria-label="Svuota" className="cash-textkey cash-textkey-tool" onPress={() => press('clear')}>C</CashTextKey>
          <CashTextKey type="button" variant={symbols ? 'default' : 'outline'} aria-pressed={symbols} aria-label="Simboli" className="cash-textkey cash-textkey-tool" onPress={() => setSymbols(v => !v)}>{symbols ? 'ABC' : '@#€'}</CashTextKey>
          <CashTextKey type="button" variant="outline" className="cash-textkey cash-textkey-space" onPress={() => press('space')}>Spazio</CashTextKey>
          {multiline && <CashTextKey type="button" variant="outline" aria-label="A capo" className="cash-textkey cash-textkey-tool" onPress={() => press('enter')}><CornerDownLeft size={20} /></CashTextKey>}
        </div>
      </div>
      {footer}
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
