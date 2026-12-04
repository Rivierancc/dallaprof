import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ChevronsRight, KeyRound, Lock, LockOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PinPad } from '@/components/pin-pad';
import { Button } from '@/components/ui/button';
import { unlockCashSlide } from '@/lib/cash-bank.functions';
import { gateFlags } from '@/lib/gate';

const KNOB_SIZE = 64;
const TRACK_PADDING = 6;
const UNLOCK_THRESHOLD = 0.82;

export function CashSlideUnlock({ title = 'Cassa Banco', venueName }: { title?: string; venueName?: string }) {
  const router = useRouter();
  const unlock = useServerFn(unlockCashSlide);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; maxX: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [usePin, setUsePin] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    setFull(localStorage.getItem('staff-fullscreen') === '1');
  }, []);

  if (usePin) {
    return (
      <div className="cash-bank">
        <PinPad title={title} />
      </div>
    );
  }

  const toggleFull = () =>
    setFull((f) => {
      localStorage.setItem('staff-fullscreen', f ? '0' : '1');
      return !f;
    });

  const completeUnlock = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setProgress(1);
    const wantFull = full && document.fullscreenEnabled && !document.fullscreenElement;
    if (wantFull) void document.documentElement.requestFullscreen().catch(() => {});
    try {
      const res = await unlock({ data: gateFlags() });
      if (res.ok) {
        await router.invalidate();
      } else {
        setProgress(0);
        setError(res.error || 'Impossibile aprire la cassa.');
        if (wantFull && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      }
    } catch {
      setProgress(0);
      setError('Errore di connessione: riprova.');
      if (wantFull && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const maxTravel = () => {
    const width = trackRef.current?.clientWidth ?? 320;
    return Math.max(1, width - KNOB_SIZE - TRACK_PADDING * 2);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, maxX: maxTravel() };
    setDragging(true);
    setError('');
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId || busy) return;
    const dx = Math.max(0, Math.min(d.maxX, e.clientX - d.startX));
    setProgress(dx / d.maxX);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    const dx = Math.max(0, Math.min(d.maxX, e.clientX - d.startX));
    if (dx / d.maxX >= UNLOCK_THRESHOLD) void completeUnlock();
    else setProgress(0);
  };

  const travelPx = Math.round(progress * maxTravel());

  return (
    <main className="cash-bank flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl border bg-card text-muted-foreground shadow-sm">
          {busy ? <LockOpen size={30} className="text-primary" /> : <Lock size={30} />}
        </span>
        {(venueName || title) && (
          <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
            {venueName ? `${venueName} · ${title}` : title}
          </p>
        )}
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          {busy ? 'Apertura cassa…' : 'Cassa chiusa'}
        </h1>
        <p className="text-base text-muted-foreground">Trascina «Apertura» da sinistra verso destra per iniziare</p>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Apertura Cassa Banco: trascina da sinistra verso destra"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
            e.preventDefault();
            void completeUnlock();
          }
        }}
        className="relative flex h-[76px] w-full max-w-md touch-none select-none items-center overflow-hidden rounded-full border-2 border-border bg-card shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div
          className="pointer-events-none absolute inset-y-0 left-0 bg-primary/15"
          style={{
            width: `${Math.max(0, travelPx + KNOB_SIZE / 2 + TRACK_PADDING)}px`,
            transition: dragging ? 'none' : 'width 200ms ease-out',
          }}
        />

        <span
          className="pointer-events-none relative z-10 w-full pl-10 text-center text-xl font-extrabold uppercase tracking-[0.18em] text-foreground"
          style={{ opacity: busy ? 1 : Math.max(0.2, 1 - progress * 0.9) }}
        >
          {busy ? 'Apertura…' : 'Apertura'}
        </span>

        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="absolute left-[6px] top-[6px] z-20 flex size-16 cursor-grab items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md active:cursor-grabbing"
          style={{
            transform: `translate3d(${travelPx}px, 0, 0)`,
            transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {busy ? <LockOpen size={28} /> : <ChevronsRight size={30} />}
        </div>
      </div>

      {error && <p className="text-center text-base font-bold text-destructive">{error}</p>}

      <label className="flex cursor-pointer items-center gap-3 text-base text-muted-foreground">
        <input type="checkbox" checked={full} onChange={toggleFull} className="size-5 accent-primary" />
        ⛶ Schermo intero all'accesso (su questo dispositivo)
      </label>

      <Button variant="ghost" className="text-muted-foreground" onClick={() => setUsePin(true)}>
        <KeyRound size={16} />Accedi con PIN
      </Button>
    </main>
  );
}