import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { CashTextDialog } from '@/components/cash-text-dialog';
import { screenKeyboardPath, screenKeyKind, screenKeyMax, screenKeyValue, type ScreenKeyKind } from '@/lib/screen-keyboard';
import { stripSlug } from '@/lib/venue';

type Field = HTMLInputElement | HTMLTextAreaElement;
type Editing = { el: Field; kind: ScreenKeyKind; title: string; max: number };

const NATIVE = 'nativeKeyboard';
const fieldOf = (target: EventTarget | null): Field | null =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target : null;
const kindOf = (el: Field) => screenKeyKind({ tagName: el.tagName, type: el instanceof HTMLInputElement ? el.type : '', readOnly: el.readOnly, disabled: el.disabled, nativeKeyboard: el.dataset[NATIVE] !== undefined });
const titleOf = (el: Field) => (el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.placeholder || el.title || 'Testo').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Testo';

/** Scrive in un campo controllato da React come farebbe una tastiera vera, poi avvisa chi salva all'uscita dal campo. */
function writeField(el: Field, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
}

/**
 * Sulle pagine del personale, un campo di testo toccato con il dito apre la tastiera disegnata a schermo
 * al posto di quella del tablet. Mouse e tastiera fisica continuano a usare il campo normalmente.
 */
export function ScreenKeyboard() {
  const enabled = screenKeyboardPath(stripSlug(useLocation().pathname).path);
  const [editing, setEditing] = useState<Editing | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let touchedAt = 0;
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') { touchedAt = 0; return; }
      touchedAt = Date.now();
      const el = fieldOf(e.target);
      // inputmode=none va messo prima del focus: così la tastiera del tablet non fa nemmeno in tempo a salire.
      if (el && kindOf(el)) el.setAttribute('inputmode', 'none');
    };
    const focus = (e: FocusEvent) => {
      const el = fieldOf(e.target);
      if (!el || Date.now() - touchedAt > 1500) return;
      const kind = kindOf(el);
      if (!kind) return;
      el.blur();
      setEditing({ el, kind, title: titleOf(el), max: screenKeyMax(kind, el.maxLength) });
    };
    const blur = (e: FocusEvent) => {
      const el = fieldOf(e.target);
      if (el && el.dataset[NATIVE] !== undefined) delete el.dataset[NATIVE];
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('focusin', focus, true);
    document.addEventListener('focusout', blur, true);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('focusin', focus, true);
      document.removeEventListener('focusout', blur, true);
    };
  }, [enabled]);
  if (!editing) return null;
  const { el, kind, title, max } = editing;
  const useTablet = () => {
    // Chiusura sincrona: il campo va messo a fuoco dentro lo stesso tocco, altrimenti iOS non alza la tastiera.
    // Se il fuoco non riesce, il segno resta e basta toccare di nuovo il campo.
    flushSync(() => setEditing(null));
    el.dataset[NATIVE] = '1';
    el.removeAttribute('inputmode');
    el.focus();
  };
  return <CashTextDialog key={title} title={title} initial={el.value} placeholder={el.placeholder} maxLength={max}
    auto={kind === 'text' || kind === 'multiline'} multiline={kind === 'multiline'}
    onClose={() => setEditing(null)}
    onDone={text => { if (el.isConnected) writeField(el, screenKeyValue(kind, text).slice(0, max)); setEditing(null); }}
    footer={<Button type="button" variant="ghost" className="cash-screenkeys-native" onClick={useTablet}>Usa la tastiera del tablet</Button>} />;
}
