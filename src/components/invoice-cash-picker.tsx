import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ReceiptText, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listInvoiceCashOrders } from "@/lib/invoices.functions";
import { rankCashOrdersForClient, type InvoiceCashOrder } from "@/lib/invoices";
import { euro } from "@/lib/menu";

const whenText = (iso: string) =>
  new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export function InvoiceCashPicker({
  client,
  onPick,
  onClose,
}: {
  client?: { id?: string | null; name?: string | null } | null;
  onPick: (order: InvoiceCashOrder) => void;
  onClose: () => void;
}) {
  const loadOrders = useServerFn(listInvoiceCashOrders);
  const [orders, setOrders] = useState<InvoiceCashOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    loadOrders()
      .then((rows) => {
        if (active) setOrders(rows);
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : "Impossibile leggere le commesse della Cassa.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadOrders]);

  const ranked = rankCashOrdersForClient(orders, client, query);

  return (
    <div className="invoice-no-print cash-modal-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Importa acquisti da Cassa"
        className="riviera-fattura mx-4 flex max-h-[85dvh] w-full max-w-2xl flex-col rounded-md border bg-card p-6"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-3xl">Importa acquisti da Cassa</h3>
            <p className="text-sm text-muted-foreground">
              {client?.name
                ? `Commesse per ${client.name} in cima; puoi cercare anche altri conti.`
                : "Scegli una commessa o un conto della Cassa da copiare nella bozza."}
            </p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Chiudi" onClick={onClose}>
            <X size={20} />
          </Button>
        </div>
        <div className="relative mb-4">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            aria-label="Cerca commessa o cliente in Cassa"
            className="w-full rounded-md border bg-background py-2.5 pl-10 pr-3 text-base text-foreground"
            placeholder="Cerca per nome commessa, cliente, numero o prodotto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {loading && <p className="py-10 text-center text-muted-foreground">Caricamento conti…</p>}
          {error && <p className="py-6 text-center text-sm font-semibold text-destructive">{error}</p>}
          {!loading && !error && !ranked.length && (
            <p className="py-10 text-center text-muted-foreground">
              {orders.length
                ? "Nessuna commessa corrisponde alla ricerca."
                : "Nessun conto con articoli trovato in Cassa."}
            </p>
          )}
          {!loading &&
            !error &&
            ranked.map(({ order, matched }) => (
              <article
                key={order.id}
                className={
                  "rounded-md border p-4 " +
                  (matched ? "border-primary bg-primary/5" : "bg-background")
                }
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <ReceiptText size={16} className="shrink-0 text-primary" />
                      <strong className="text-base">
                        {order.label || `Cliente ${order.customerNumber}`}
                      </strong>
                      {matched && (
                        <span className="rounded bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                          Collegato al cliente
                        </span>
                      )}
                      <span className="rounded border px-2 py-0.5 text-xs text-muted-foreground">
                        {order.closedAt ? "Chiuso" : "Aperto"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      #{order.customerNumber} · {whenText(order.updatedAt)} · {order.items.length}{" "}
                      {order.items.length === 1 ? "voce" : "voci"}
                    </p>
                  </div>
                  <strong className="text-lg">{euro(order.total)}</strong>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {order.items
                    .slice(0, 5)
                    .map((i) => `${i.qty} × ${i.name}`)
                    .join(", ")}
                  {order.items.length > 5 ? ` (+${order.items.length - 5} altri)` : ""}
                </p>
                <div className="mt-3 flex justify-end">
                  <Button size="sm" onClick={() => onPick(order)}>
                    Importa nella fattura
                  </Button>
                </div>
              </article>
            ))}
        </div>
        <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
          L’importazione copia solo gli articoli nella bozza fattura: il conto in Cassa non viene
          saldato né modificato.
        </p>
      </section>
    </div>
  );
}