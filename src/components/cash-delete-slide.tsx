import { useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CashDeleteSlide({
  disabled,
  purpose = 'delete',
  busy = false,
  onConfirm,
  label = 'Elimina definitivamente',
  busyLabel = 'Eliminazione in corso…',
  readyLabel = 'Pronto: rilascia per confermare',
}: {
  disabled: boolean;
  purpose?: 'delete' | 'confirm';
  busy?: boolean;
  onConfirm: () => void;
  label?: string;
  busyLabel?: string;
  readyLabel?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; start: number; distance: number } | null>(null);
  const value = useRef(0);
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const update = (next: number) => { value.current = next; setProgress(next); };
  const confirm = () => {
    if (disabled || confirmed) return;
    setConfirmed(true);
    onConfirm();
  };
  return <div ref={track} className={`cash-delete-slide${purpose === 'confirm' ? ' cash-confirm-slide' : ''}`} data-busy={busy || disabled || confirmed} style={{ '--slide-progress': progress } as CSSProperties}>
    <span className="cash-delete-slide-label">{busy || confirmed ? busyLabel : label}</span>
    {purpose === 'confirm' ? <Check className="cash-delete-slide-destination" size={22} aria-hidden="true" /> : <Trash2 className="cash-delete-slide-destination" size={22} aria-hidden="true" />}
    <Button
      variant={purpose === 'confirm' ? 'default' : 'destructive'}
      role="slider"
      aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}
      aria-valuetext={progress >= 0.95 ? readyLabel : `Trascina verso destra: ${label}`}
      disabled={disabled || confirmed}
      className="cash-delete-slide-handle"
      onPointerDown={event => {
        if (event.button !== 0) return;
        const width = track.current?.clientWidth ?? 0;
        if (width <= event.currentTarget.offsetWidth + 12) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointer: event.pointerId, start: event.clientX, distance: width - event.currentTarget.offsetWidth - 12 };
        update(0);
      }}
      onPointerMove={event => {
        if (drag.current?.pointer !== event.pointerId) return;
        update(Math.max(0, Math.min(1, (event.clientX - drag.current.start) / drag.current.distance)));
      }}
      onPointerUp={event => {
        if (drag.current?.pointer !== event.pointerId) return;
        drag.current = null;
        if (value.current >= 0.95) confirm(); else update(0);
      }}
      onPointerCancel={() => { drag.current = null; update(0); }}
      onLostPointerCapture={() => { if (drag.current) { drag.current = null; update(0); } }}
      onKeyDown={event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          update(Math.max(0, Math.min(1, value.current + (event.key === 'ArrowRight' ? 0.1 : -0.1))));
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (value.current >= 0.95) confirm();
        } else if (event.key === 'Escape' || event.key === 'Home') { event.preventDefault(); update(0); }
      }}
    ><ArrowRight size={26} /></Button>
  </div>;
}