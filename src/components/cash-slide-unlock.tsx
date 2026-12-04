import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ChevronsRight, Lock, LockOpen, Store } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { unlockCashSlide } from '@/lib/cash-bank.functions';
import { gateFlags } from '@/lib/gate';

const KNOB_SIZE = 70;
const TRACK_PADDING = 7;
const UNLOCK_THRESHOLD = 0.82;
const IDLE_TO_SCREENSAVER_MS = 12_000;
const FLOAT_SPEED_X = 44;
const FLOAT_SPEED_Y = 32;
const FLOAT_MARGIN = 20;

export function closedTillVenueLabel(venueName?: string, fallback = 'Cassa Banco'): string {
  const clean = (venueName ?? '').trim();
  if (!clean) return fallback;
  const lower = clean.toLowerCase();
  if (lower === 'dalla prof' || lower.startsWith('dalla prof ')) {
    return 'Cassa Dalla prof... dove si Mangia.';
  }
  return `Cassa ${clean}`;
}

export function CashSlideUnlock({
  title = 'Cassa Banco',
  venueName,
  logoUrl,
}: {
  title?: string;
  venueName?: string;
  logoUrl?: string;
}) {
  const router = useRouter();
  const unlock = useServerFn(unlockCashSlide);
  const stageRef = useRef<HTMLElement>(null);
  const floaterRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; maxX: number } | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const [screensaver, setScreensaver] = useState(true);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const headerLabel = closedTillVenueLabel(venueName, title);

  const resetIdleTimer = () => {
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      setScreensaver(true);
    }, IDLE_TO_SCREENSAVER_MS);
  };

  useEffect(() => {
    if (screensaver || dragging || busy) {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }
    resetIdleTimer();
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [screensaver, dragging, busy]);

  useEffect(() => {
    if (!screensaver) return;
    const stage = stageRef.current;
    const floater = floaterRef.current;
    if (!stage || !floater) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      floater.style.transform = 'translate3d(-50%, -50%, 0)';
      return;
    }
    let ox = 0;
    let oy = 0;
    let vx = FLOAT_SPEED_X;
    let vy = FLOAT_SPEED_Y;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const maxOx = Math.max(0, (stage.clientWidth - floater.offsetWidth) / 2 - FLOAT_MARGIN);
      const maxOy = Math.max(0, (stage.clientHeight - floater.offsetHeight) / 2 - FLOAT_MARGIN);
      ox += vx * dt;
      oy += vy * dt;
      if (ox >= maxOx) { ox = maxOx; vx = -Math.abs(vx); }
      else if (ox <= -maxOx) { ox = -maxOx; vx = Math.abs(vx); }
      if (oy >= maxOy) { oy = maxOy; vy = -Math.abs(vy); }
      else if (oy <= -maxOy) { oy = -maxOy; vy = Math.abs(vy); }
      floater.style.transform = `translate3d(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px), 0)`;
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(raf);
      floater.style.transform = '';
    };
  }, [screensaver]);

  const completeUnlock = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setProgress(1);
    try {
      const res = await unlock({ data: gateFlags() });
      if (res.ok) {
        await router.invalidate();
      } else {
        setProgress(0);
        setError(res.error || 'Impossibile aprire la cassa.');
      }
    } catch {
      setProgress(0);
      setError('Errore di connessione: riprova.');
    } finally {
      setBusy(false);
    }
  };

  const maxTravel = () => {
    const width = trackRef.current?.clientWidth ?? 320;
    return Math.max(1, width - KNOB_SIZE - TRACK_PADDING * 2 - 4);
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
  const targetScale = 1 + progress * 0.08;
  const nearTarget = progress >= 0.65 || busy;

  if (screensaver) {
    return (
      <main
        key="screensaver"
        ref={stageRef}
        role="button"
        tabIndex={0}
        aria-label="Cassa chiusa — tocca lo schermo per mostrare lo scorrimento di apertura"
        onClick={() => setScreensaver(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setScreensaver(false);
          }
        }}
        className="cash-bank cash-slide-stage cash-slide-screensaver min-h-screen w-full overflow-hidden"
      >
        <div ref={floaterRef} className="cash-slide-floater flex flex-col items-center gap-3 px-4 text-center">
          <span className="cash-slide-lock-badge text-muted-foreground">
            <Lock size={30} />
          </span>
          <h1 className="whitespace-nowrap text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Cassa chiusa
          </h1>
          <p className="text-sm font-semibold text-muted-foreground">{headerLabel}</p>
          <p className="text-xs text-muted-foreground/75">Tocca lo schermo per aprire</p>
        </div>
      </main>
    );
  }

  return (
    <main
      key="awake"
      ref={stageRef}
      onPointerDown={resetIdleTimer}
      onKeyDown={resetIdleTimer}
      className="cash-bank cash-slide-stage flex min-h-screen w-full flex-col items-center justify-center gap-8 overflow-hidden p-6"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="cash-slide-lock-badge text-muted-foreground">
          {busy ? <LockOpen size={32} className="text-primary" /> : <Lock size={32} />}
        </span>
        <p className="text-base font-bold tracking-wide text-muted-foreground">{headerLabel}</p>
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
        className="cash-slide-track-3d focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div
          className="cash-slide-trail-3d"
          style={{
            width: `${Math.max(0, travelPx + KNOB_SIZE / 2 + TRACK_PADDING)}px`,
            transition: dragging ? 'none' : 'width 200ms ease-out',
          }}
        />

        <span
          className="pointer-events-none relative z-10 w-full px-20 text-center text-xl font-extrabold uppercase tracking-[0.18em] text-foreground"
          style={{ opacity: busy ? 1 : Math.max(0.2, 1 - progress * 0.9) }}
        >
          {busy ? 'Apertura…' : 'Apertura'}
        </span>

        <div
          aria-hidden="true"
          className={`cash-slide-target-3d ${nearTarget ? 'cash-slide-target-active' : ''}`}
          style={{
            transform: `scale(${targetScale.toFixed(3)})`,
            transition: dragging ? 'box-shadow 120ms ease-out' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease-out',
          }}
        >
          {logoUrl ? (
            <img src={logoUrl} alt="" draggable={false} className="cash-slide-logo-img" />
          ) : (
            <Store size={28} className="text-muted-foreground" />
          )}
        </div>

        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="cash-slide-knob-3d"
          style={{
            transform: `translate3d(${travelPx}px, 0, 0) scale(${dragging ? 1.04 : 1})`,
            transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {busy ? <LockOpen size={28} /> : <ChevronsRight size={32} />}
        </div>
      </div>

      {error && <p className="text-center text-base font-bold text-destructive">{error}</p>}
    </main>
  );
}