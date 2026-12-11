import { useEffect, useRef, useState } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';

/** Pointer-down entry, with a click fallback for keyboard/assistive activation. */
export function CashTextKey({ onPress, repeat = false, ...props }: Omit<ButtonProps, 'onClick'> & { onPress: () => void; repeat?: boolean }) {
  const action = useRef(onPress);
  action.current = onPress;
  const pointer = useRef<number | null>(null);
  const pointerClick = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [held, setHeld] = useState(false);
  const clear = () => { if (timer.current !== null) clearTimeout(timer.current); timer.current = null; };
  const stop = () => { clear(); pointer.current = null; setHeld(false); };
  useEffect(() => {
    const blur = () => stop();
    window.addEventListener('blur', blur);
    return () => { clear(); window.removeEventListener('blur', blur); };
  }, []);
  return <Button {...props} type="button" data-held={held || undefined}
    onPointerDown={e => {
      if (e.button !== 0 || pointer.current !== null) return;
      e.preventDefault();
      pointerClick.current = true;
      pointer.current = e.pointerId;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setHeld(true);
      action.current();
      if (repeat) {
        const tick = () => { action.current(); timer.current = setTimeout(tick, 70); };
        timer.current = setTimeout(tick, 400);
      }
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
    onContextMenu={e => e.preventDefault()}
    onClick={e => {
      if (pointerClick.current && e.detail !== 0) { pointerClick.current = false; return; }
      pointerClick.current = false;
      action.current();
    }} />;
}