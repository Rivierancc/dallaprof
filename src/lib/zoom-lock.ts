/** Blocco dello zoom sulle schermate clienti (Totem, Display, Vetrina): resta solo lo scorrimento. */

type ZoomKey = { ctrlKey: boolean; metaKey: boolean; key: string };

/** Ctrl/Cmd con +, -, = oppure 0: le scorciatoie di ingrandimento del browser. */
export function isZoomKey(event: ZoomKey) {
  return (event.ctrlKey || event.metaKey) && ["+", "-", "=", "_", "0"].includes(event.key);
}

/** Ferma pizzico a due dita, Ctrl + rotella e scorciatoie di zoom; restituisce la funzione che toglie il blocco. */
export function lockZoom(target: Document = document) {
  const wheel = (event: WheelEvent) => { if (event.ctrlKey || event.metaKey) event.preventDefault(); };
  const key = (event: KeyboardEvent) => { if (isZoomKey(event)) event.preventDefault(); };
  const touch = (event: TouchEvent) => { if (event.touches.length > 1) event.preventDefault(); };
  const gesture = (event: Event) => event.preventDefault();
  const active = { passive: false } as const;
  target.addEventListener("wheel", wheel, active);
  target.addEventListener("keydown", key);
  target.addEventListener("touchstart", touch, active);
  target.addEventListener("touchmove", touch, active);
  target.addEventListener("gesturestart", gesture);
  target.addEventListener("gesturechange", gesture);
  return () => {
    target.removeEventListener("wheel", wheel);
    target.removeEventListener("keydown", key);
    target.removeEventListener("touchstart", touch);
    target.removeEventListener("touchmove", touch);
    target.removeEventListener("gesturestart", gesture);
    target.removeEventListener("gesturechange", gesture);
  };
}
