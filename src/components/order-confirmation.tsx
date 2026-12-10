import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useCustomer } from "@/lib/customer-context";
import { companyQuery } from "@/components/company-identity";
import { bannerQueryOptions } from "@/components/display-banner";
import { Button } from "@/components/ui/button";
import { getCustomerOrder } from "@/lib/menu.functions";
import { formatOrderNumber } from "@/lib/order-number";
import { AFTER_PRINT_DELAY, CONFIRMATION_DELAY, copy, isPaidOrder } from "@/lib/customer";
import { licenseQueryOptions } from "@/lib/license";
import { customerMenuQueryOptions, type CartItem } from "@/lib/menu";
import { printTotemTicket, resolvePrinters } from "@/lib/epson";

export function OrderConfirmation({ id }: { id: string }) {
  const { language, reset } = useCustomer();
  const t = copy[language];
  const navigate = useNavigate();
  const valid = /^[0-9a-f-]{36}$/i.test(id);
  const { data: banner } = useQuery(bannerQueryOptions);
  const { data: menu } = useQuery(customerMenuQueryOptions);
  const { data: company, isPending: companyLoading } = useQuery(companyQuery);
  const { data: license } = useQuery(licenseQueryOptions);
  const { data: order, isLoading, error } = useQuery({
    queryKey: ["customer-order", id], queryFn: () => getCustomerOrder({ data: { id } }), enabled: valid, refetchInterval: 2_000,
  });
  const totemPrinter = resolvePrinters(banner as Record<string, unknown> | undefined).totem;
  const [printState, setPrintState] = useState<"idle" | "printing" | "done" | "error">("idle");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const attemptedRef = useRef<string | null>(null);
  const paid = !!order && isPaidOrder(order);

  const sendTotemPrint = useCallback(async () => {
    if (!order || !totemPrinter.ip) return;
    setPrintState("printing");
    try {
      await printTotemTicket(
        totemPrinter,
        {
          order_number: order.order_number,
          dine_option: order.dine_option,
          items: (Array.isArray(order.items) ? order.items : []) as unknown as CartItem[],
          total: Number(order.total),
          created_at: order.created_at,
          payment_method: order.payment_method,
          discount: order.discount,
        },
        menu,
        { title: license?.business_name, logoUrl: company?.logo },
      );
      setPrintState("done");
    } catch {
      setPrintState("error");
    }
  }, [company?.logo, license?.business_name, menu, order, totemPrinter]);

  useEffect(() => {
    if (!order || order.status !== "awaiting_payment") return;
    if (!totemPrinter.auto || !totemPrinter.ip) return;
    if (companyLoading) return;
    if (attemptedRef.current === order.id) return;
    const key = `totem-printed-${order.id}`;
    try {
      if (sessionStorage.getItem(key) === "1") {
        attemptedRef.current = order.id;
        setPrintState("done");
        return;
      }
      sessionStorage.setItem(key, "1");
    } catch {
      /* Navigazione privata senza sessionStorage. */
    }
    attemptedRef.current = order.id;
    void sendTotemPrint();
  }, [companyLoading, order, sendTotemPrint, totemPrinter.auto, totemPrinter.ip]);

  useEffect(() => {
    if (!paid) return;
    const timer = setTimeout(() => { reset(); localStorage.removeItem("last_order_id"); void navigate({ to: "/" }); }, CONFIRMATION_DELAY);
    return () => clearTimeout(timer);
    // Only start the five-second countdown when payment is confirmed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid]);

  useEffect(() => {
    if (paid || !order || order.status !== "awaiting_payment" || printState !== "done") {
      setSecondsLeft(null);
      return;
    }
    const totalSecs = Math.ceil(AFTER_PRINT_DELAY / 1000);
    setSecondsLeft(totalSecs);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);
    const timer = setTimeout(() => {
      reset();
      localStorage.removeItem("last_order_id");
      void navigate({ to: "/" });
    }, AFTER_PRINT_DELAY);
    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, order?.status, paid, printState]);
  return <main className="grid min-h-screen place-items-center p-8 pt-24 text-center">
    <div className="w-full max-w-4xl">
      {isLoading && valid ? <p className="font-display text-6xl">{t.loading}</p> : error ? <p role="alert" className="text-3xl text-destructive">{t.error}</p> : !order ? <h1 className="font-display text-6xl">{t.notFound}</h1> : <>
        <h1 className="font-display text-7xl uppercase">{paid ? t.preparing : order.status === "cancelled" ? t.cancelled : t.waiting}</h1>
        <p className="my-8 font-display text-[16rem] leading-none text-accent">{formatOrderNumber(order.order_number)}</p>
        {!paid && order.status === "awaiting_payment" && printState === "printing" && (
          <p role="status" className="mx-auto mb-4 max-w-2xl rounded-2xl bg-card px-6 py-4 text-3xl font-bold">🖨️ Stampa del talloncino in corso…</p>
        )}
        {!paid && order.status === "awaiting_payment" && printState === "done" && (
          <p role="status" className="mx-auto mb-4 max-w-2xl rounded-2xl bg-success/20 px-6 py-4 text-3xl font-bold text-success">🖨️ Talloncino stampato: ritiralo e consegnalo alla cassa</p>
        )}
        {!paid && secondsLeft !== null && (
          <p role="status" className="mx-auto mb-4 text-2xl font-semibold text-muted-foreground">
            {t.returnIn.replace("{s}", String(secondsLeft))}
          </p>
        )}
        {!paid && order.status === "awaiting_payment" && printState === "error" && (
          <div className="mx-auto mb-4 grid max-w-2xl justify-items-center gap-3 rounded-2xl bg-card px-6 py-4">
            <p role="status" className="text-2xl text-muted-foreground">Il tuo ordine è valido: comunica il numero alla cassa.</p>
            <Button type="button" variant="secondary" onClick={() => void sendTotemPrint()} className="h-14 px-6 text-2xl font-bold">🖨️ Riprova stampa</Button>
          </div>
        )}
      </>}
      {!paid && <Button asChild onClick={() => { reset(); localStorage.removeItem("last_order_id"); }} className="mt-6 h-auto whitespace-normal px-10 py-6 font-display text-4xl"><Link to="/">{t.newOrder}</Link></Button>}
    </div>
  </main>;
}