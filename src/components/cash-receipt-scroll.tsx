import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as ScrollArea from '@radix-ui/react-scroll-area';
import { ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Keep the receipt's scroll cue independent of the fixed payment footer. */
export function CashReceiptScroll({ children, accountId }: { children: ReactNode; accountId: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [below, setBelow] = useState(0);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const element = viewport.current;
    if (element) element.scrollTop = 0;
  }, [accountId]);

  useEffect(() => {
    const element = viewport.current;
    const list = content.current;
    if (!element || !list) return;
    const measure = () => {
      const bottom = element.getBoundingClientRect().bottom;
      const remaining = element.scrollHeight - element.clientHeight - element.scrollTop;
      setOverflow(element.scrollHeight > element.clientHeight + 2);
      setBelow(remaining > 2 ? Array.from(list.querySelectorAll('.cash-line')).filter(row => row.getBoundingClientRect().bottom > bottom + 2).length : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(list);
    element.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, [children]);

  const next = () => {
    const element = viewport.current;
    if (!element) return;
    element.scrollBy({ top: Math.max(48, element.clientHeight * 0.8), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  return <div className="cash-receipt-scroll">
    <ScrollArea.Root type="always" className="cash-lines">
      <ScrollArea.Viewport ref={viewport} className="cash-lines-viewport" tabIndex={0} aria-label="Prodotti del conto">
        <div ref={content} className="cash-lines-content">{children}</div>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar orientation="vertical" className="cash-lines-scrollbar">
        <ScrollArea.Thumb className="cash-lines-thumb" />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
    {overflow && <div className="cash-scroll-cue">
      {below > 0 && <Button variant="ghost" className="cash-scroll-next" onClick={next}>
        <span>{below === 1 ? 'Ancora 1 prodotto sotto' : `Ancora ${below} prodotti sotto`}</span><ArrowDown size={20} />
      </Button>}
    </div>}
  </div>;
}