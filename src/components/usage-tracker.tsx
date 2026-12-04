import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { surfaceFromPath, type UsageSurface } from "@/lib/usage-metrics";
import { recordUsagePing } from "@/lib/usage-metrics.functions";

const FLUSH_INTERVAL_MS = 30_000;

/**
 * Conta silenziosamente tocchi a schermo e aperture/chiusure delle schermate per locale.
 * Invia i soli contatori numerici a intervalli regolari, senza dati sensibili né impatti sulla reattività.
 */
export function UsageTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const surface = surfaceFromPath(pathname);
  const sendPing = useServerFn(recordUsagePing);

  const sendRef = useRef(sendPing);
  sendRef.current = sendPing;

  const bucketRef = useRef<{ surface: UsageSurface | null; touches: number; appOpens: number; appCloses: number }>({
    surface: null,
    touches: 0,
    appOpens: 0,
    appCloses: 0,
  });

  const flush = (extraCloses = 0) => {
    const b = bucketRef.current;
    if (!b.surface) return;
    const touches = b.touches;
    const appOpens = b.appOpens;
    const appCloses = b.appCloses + extraCloses;
    if (touches + appOpens + appCloses === 0) return;
    const targetSurface = b.surface;
    b.touches = 0;
    b.appOpens = 0;
    b.appCloses = 0;
    void sendRef.current({ data: { surface: targetSurface, touches, appOpens, appCloses } }).catch(() => {});
  };

  useEffect(() => {
    const prevSurface = bucketRef.current.surface;
    if (prevSurface && prevSurface !== surface) {
      flush(1);
    }
    bucketRef.current.surface = surface;
    if (surface) {
      bucketRef.current.appOpens += 1;
    }
  }, [surface]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const onPointerDown = () => {
      if (bucketRef.current.surface) {
        bucketRef.current.touches += 1;
      }
    };

    const onVisibilityChange = () => {
      if (!bucketRef.current.surface) return;
      if (document.visibilityState === "hidden") {
        flush(1);
      } else if (document.visibilityState === "visible") {
        bucketRef.current.appOpens += 1;
      }
    };

    const onPageHide = () => {
      if (bucketRef.current.surface) flush(1);
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    const timer = window.setInterval(() => flush(0), FLUSH_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      flush(1);
    };
  }, []);

  return null;
}