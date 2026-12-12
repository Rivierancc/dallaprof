import { useEffect, useRef, useState } from "react";
import { Link, useBlocker } from "@tanstack/react-router";
import { invoiceQueryOptions } from "@/lib/invoices-query";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Download,
  FileText,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  Save,
  Search,
  Settings,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StaffChip, staffChipClass } from "@/components/staff-nav";
import { CashReturnLinks } from "@/components/cash-return-links";
import { InvoiceCashPicker } from "@/components/invoice-cash-picker";
import { InvoiceSdiHelp } from "@/components/invoice-sdi-help";
import { CashKeypadField } from "@/components/cash-keypad";
import { useTextScale, TextScaleToggle } from "@/components/text-scale";
import {
  cashInvoiceSeed,
  FISCAL_REGIMES,
  VAT_COMPARTMENTS,
  invoiceFileName,
  invoiceTotals,
  EMPTY_PARTY,
  INVOICE_SEED_KEY,
  lineCompartmentKey,
  lineSchema,
  validateInvoiceReady,
  validItalianTaxCode,
  validItalianVat,
  vatLabelFor,
  type FiscalRegime,
  type InvoiceCashOrder,
  type InvoiceDocument,
  type InvoiceLine,
  type InvoiceParty,
  type InvoicePayload,
  type InvoiceSeller,
} from "@/lib/invoices";
import {
  deleteInvoiceDraft,
  saveInvoice,
  saveInvoiceClient,
  saveInvoiceProfile,
  updateInvoiceDelivery,
} from "@/lib/invoices.functions";
import { euro } from "@/lib/menu";
import { browserSlug } from "@/lib/venue";

const STATUS = {
  draft: "Bozza",
  prepared: "Da inviare a SdI",
  submitted: "Invio dichiarato",
  rejected: "Scartata da SdI",
} as const;
const field = "w-full rounded-md border bg-card px-3 py-2.5 text-base text-foreground";
const blankLine = (regime: FiscalRegime = "RF01"): InvoiceLine =>
  regime === "RF19" || regime === "RF02"
    ? { description: "", qty: 1, price: 0, vat: 0, natura: "N2.2" }
    : { description: "", qty: 1, price: 0, vat: 10 };
const dateToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
function download(doc: InvoiceDocument) {
  const blob = new Blob([doc.xml], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = invoiceFileName(doc);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function PartyFields({
  value,
  onChange,
  seller = false,
}: {
  value: InvoiceParty;
  onChange: (p: InvoiceParty) => void;
  seller?: boolean;
}) {
  const f = (key: keyof InvoiceParty, label: string, uppercase = false) => {
    const taxField = key === "vat" || key === "taxCode";
    const entered = value[key].trim();
    const valid = key === "vat" ? validItalianVat(entered) : validItalianTaxCode(entered);
    const indicator = taxField && entered.length > 0;
    const status = valid ? "Controllo formale superato" : "Incompleto o non valido";
    return (
    <label className="grid gap-1 text-sm font-semibold" key={key}>
      {label}
      <span className="relative block">
      <input
        className={field + (taxField ? " pr-12" : "")}
        aria-invalid={indicator && !valid}
        value={value[key]}
        maxLength={
          key === "name"
            ? 80
            : key === "vat"
              ? 11
              : key === "taxCode"
                ? 16
                : key === "sdi"
                  ? 7
                  : key === "zip"
                    ? 5
                    : key === "province"
                      ? 2
                      : key === "pec"
                        ? 256
                        : 60
        }
        onChange={(e) =>
          onChange({ ...value, [key]: uppercase ? e.target.value.toUpperCase() : e.target.value })
        }
      />
      {taxField && (
        <span
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={"pointer-events-none absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center " + (valid ? "text-success" : "text-destructive")}
          title={indicator ? `${status}. Non verifica esistenza o intestatario presso l’Agenzia delle Entrate.` : undefined}
        >
          {indicator && <>
            {valid ? <Check size={22} aria-hidden="true" /> : <X size={22} aria-hidden="true" />}
            <span className="sr-only">{label}: {status}</span>
          </>}
        </span>
      )}
      </span>
    </label>
    );
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {f("name", "Denominazione / Ragione sociale *")}
      {f("vat", "Partita IVA", true)}
      {f("taxCode", "Codice fiscale", true)}
      {f("address", "Indirizzo *")}
      {f("zip", "CAP *")}
      {f("city", "Comune *")}
      {f("province", "Provincia (sigla) *", true)}
      {!seller && f("sdi", "Codice destinatario SdI", true)}
      {!seller && f("pec", "PEC")}
    </div>
  );
}
function InvoicePreview({ doc }: { doc: InvoiceDocument }) {
  const p = doc.payload,
    t = invoiceTotals(p);
  return (
    <section className="invoice-paper" aria-label="Copia di cortesia">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div>
          <p className="font-display text-3xl">{p.seller.name || "Emittente"}</p>
          <p>{p.seller.address}</p>
          <p>
            {p.seller.zip} {p.seller.city} {p.seller.province}
          </p>
          <p>P. IVA {p.seller.vat}</p>
        </div>
        <div className="sm:text-right">
          <h2 className="font-display text-3xl">
            {doc.status === "draft" ? "BOZZA" : `FATTURA RF-${doc.number}/${doc.year}`}
          </h2>
          <p>{p.date}</p>
          <p className="text-sm text-muted-foreground">
            Copia di cortesia · Non sostituisce il file XML
          </p>
        </div>
      </div>
      <div className="py-6">
        <p className="text-sm text-muted-foreground">Destinatario</p>
        <strong>{p.buyer.name || "Cliente da completare"}</strong>
        <p>{p.buyer.address}</p>
        <p>
          {p.buyer.zip} {p.buyer.city} {p.buyer.province}
        </p>
        <p>{p.buyer.vat ? `P. IVA ${p.buyer.vat}` : `C.F. ${p.buyer.taxCode}`}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="invoice-table">
          <thead>
            <tr>
              <th>Descrizione</th>
              <th>Qtà</th>
              <th>Imponibile</th>
              <th>IVA</th>
            </tr>
          </thead>
          <tbody>
            {t.rows.map((l, i) => (
              <tr key={i}>
                <td>{l.description}</td>
                <td>{l.qty}</td>
                <td>{euro(l.net)}</td>
                <td>{vatLabelFor(l.vat, l.natura)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ml-auto mt-6 grid max-w-sm gap-2">
        <div className="flex justify-between">
          <span>Imponibile</span>
          <strong>{euro(t.net)}</strong>
        </div>
        {t.summaries.map((s) => (
          <div key={s.key} className="flex justify-between">
            <span>IVA {vatLabelFor(s.rate, s.natura)}</span>
            <span>{euro(s.tax)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-3 text-xl">
          <strong>Totale fattura</strong>
          <strong>{euro(t.total)}</strong>
        </div>
      </div>
      {p.note && <p className="mt-6 whitespace-pre-wrap">{p.note}</p>}
      <p className="mt-8 border-t pt-3 text-sm text-muted-foreground">
        {doc.status === "draft" ? "Bozza senza numero fiscale." : STATUS[doc.status]}
        {doc.sdi_receipt ? ` · Ricevuta: ${doc.sdi_receipt}` : ""}
      </p>
    </section>
  );
}
export function InvoiceWorkspace({ name, cashLink, initialTab = "archive" }: { name: string; cashLink: boolean; initialTab?: "archive" | "clients" }) {
  const { index: textIndex, change: changeText } = useTextScale();
  const { data } = useSuspenseQuery(invoiceQueryOptions);
  const qc = useQueryClient();
  const save = useServerFn(saveInvoice),
    saveClient = useServerFn(saveInvoiceClient),
    saveProfile = useServerFn(saveInvoiceProfile),
    remove = useServerFn(deleteInvoiceDraft),
    delivery = useServerFn(updateInvoiceDelivery);
  const [tab, setTab] = useState<"archive" | "clients" | "settings">(initialTab);
  const [doc, setDoc] = useState<InvoiceDocument | null>(null);
  const [profile, setProfile] = useState<InvoiceSeller | null>(null);
  const [editingClient, setEditingClient] = useState<{ id?: string; profile: InvoiceParty } | null>(null);
  const [cashPicker, setCashPicker] = useState<
    | null
    | { mode: "new"; clientId: string; clientProfile: InvoiceParty }
    | { mode: "draft" }
  >(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [outcome, setOutcome] = useState<"submitted" | "rejected">("submitted");
  useBlocker({
    shouldBlockFn: () =>
      dirty && !window.confirm("Ci sono modifiche non salvate. Vuoi abbandonarle?"),
    enableBeforeUnload: dirty,
  });
  const initialized = useRef(false);
  const fresh = (buyer = EMPTY_PARTY): InvoiceDocument => ({
    id: crypto.randomUUID(),
    revision: 0,
    status: "draft",
    number: null,
    year: null,
    xml: "",
    sdi_receipt: "",
    created_at: new Date().toISOString(),
    payload: {
      seller: data.seller,
      buyer,
      date: dateToday(),
      lines: [blankLine(data.seller.regime)],
      pricesIncludeVat: true,
      note: "",
      source: "",
      payment: "unpaid",
    },
  });
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const raw = sessionStorage.getItem(INVOICE_SEED_KEY);
    if (!raw) return;
    sessionStorage.removeItem(INVOICE_SEED_KEY);
    try {
      const seed = JSON.parse(raw) as {
        lines: unknown;
        source: string;
        venue: string | null;
        invoiceClientId?: string | null;
      };
      const parsed = lineSchema.array().min(1).max(200).safeParse(seed.lines);
      if (parsed.success && seed.venue === browserSlug()) {
        const matchedClient = seed.invoiceClientId
          ? data.clients.find((c) => c.id === seed.invoiceClientId)?.profile
          : undefined;
        const draft = fresh(matchedClient ?? EMPTY_PARTY);
        setDoc({
          ...draft,
          payload: {
            ...draft.payload,
            lines: parsed.data,
            source: String(seed.source).slice(0, 150),
          },
        });
        setDirty(true);
      }
    } catch {
      /* unusable draft is ignored */
    }
  }, []);
  const leave = () => !dirty || window.confirm("Ci sono modifiche non salvate. Vuoi abbandonarle?");
  const open = (d: InvoiceDocument) => {
    if (!leave()) return;
    setDoc(d);
    setDirty(false);
    setMessage("");
    setReceipt(d.sdi_receipt);
    setOutcome(d.status === "rejected" ? "rejected" : "submitted");
  };
  const start = (buyer = EMPTY_PARTY) => {
    if (!leave()) return;
    setDoc(fresh(buyer));
    setDirty(true);
    setMessage("");
  };
  const applyCashOrder = (order: InvoiceCashOrder) => {
    const sourceLabel = order.label || `Cliente ${order.customerNumber}`;
    const seed = cashInvoiceSeed(order.items, order.total, sourceLabel);
    const vatForRegime: InvoiceLine[] =
      data.seller.regime === "RF19" || data.seller.regime === "RF02"
        ? seed.lines.map((l) => ({ ...l, vat: 0 as const, natura: "N2.2" as const }))
        : seed.lines;
    if (cashPicker?.mode === "new") {
      if (!leave()) return;
      const draft = fresh(cashPicker.clientProfile);
      setDoc({
        ...draft,
        payload: {
          ...draft.payload,
          lines: vatForRegime,
          pricesIncludeVat: true,
          source: seed.source,
        },
      });
      setDirty(true);
      setMessage(`Acquisti importati da Cassa (${sourceLabel}).`);
    } else if (doc && doc.status === "draft") {
      const linkedClient =
        !doc.payload.buyer.name && order.invoiceClientId
          ? data.clients.find((c) => c.id === order.invoiceClientId)?.profile
          : undefined;
      const existingNonEmpty = doc.payload.lines.filter((l) => l.description.trim() || l.price > 0);
      update({
        ...(linkedClient ? { buyer: linkedClient } : {}),
        lines: existingNonEmpty.length ? [...existingNonEmpty, ...vatForRegime] : vatForRegime,
        pricesIncludeVat: true,
        source: doc.payload.source
          ? `${doc.payload.source}, ${seed.source}`.slice(0, 150)
          : seed.source,
      });
      setMessage(`Acquisti importati da Cassa (${sourceLabel}).`);
    }
    setCashPicker(null);
  };
  const go = (next: typeof tab) => {
    if (!leave()) return;
    setDoc(null);
    setDirty(false);
    setTab(next);
    setMessage("");
  };
  const update = (patch: Partial<InvoicePayload>) => {
    if (!doc) return;
    setDoc({ ...doc, payload: { ...doc.payload, ...patch } });
    setDirty(true);
  };
  const persist = async (prepare = false) => {
    if (!doc || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const saved = await save({
        data: { id: doc.id, revision: doc.revision, payload: doc.payload, prepare },
      });
      setDoc(saved);
      setDirty(false);
      setConfirm(false);
      await qc.invalidateQueries({ queryKey: ["invoices"] });
      setMessage(
        prepare ? "XML pronto. La fattura non è ancora stata inviata a SdI." : "Bozza salvata.",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Salvataggio non riuscito.");
    } finally {
      setBusy(false);
    }
  };
  const selectedProfile = profile ?? data.seller;
  const filtered = data.documents.filter(
    (d) =>
      (filter === "all" || d.status === filter) &&
      `${d.payload.buyer.name} ${d.payload.buyer.vat} ${d.number ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const p = doc?.payload;
  const t = p ? invoiceTotals(p) : null;
  return (
    <div className="riviera-fattura min-h-screen bg-background text-foreground">
      <header className="invoice-header invoice-no-print">
        <div className="flex min-w-0 items-center gap-3">
          <span className="invoice-mark">
            <FileText size={26} />
          </span>
          <div>
            <h1 className="font-display text-4xl leading-none">Riviera Fattura</h1>
            <p className="text-sm text-muted-foreground">{name}</p>
          </div>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Riviera Fattura">
          <StaffChip onClick={() => go("archive")}>
            <FileText size={16} />
            Fatture
          </StaffChip>
          <Link to="/ddt" className={staffChipClass}><ReceiptText size={16} />DDT</Link>
          <StaffChip onClick={() => go("clients")}>
            <Users size={16} />
            Clienti
          </StaffChip>
          <StaffChip onClick={() => go("settings")}>
            <Settings size={16} />
            Dati fiscali
          </StaffChip>
          <CashReturnLinks enabled={cashLink} />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8">
        {message && (
          <p
            role="status"
            className="invoice-no-print mb-5 rounded-md border border-primary/40 bg-primary/10 p-3"
          >
            {message}
          </p>
        )}
        {!doc && tab === "archive" && (
          <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-4xl">Le tue fatture</h2>
                <p className="text-sm text-muted-foreground">
                  {data.documents.length} documenti recenti · Serie RF
                </p>
              </div>
              <Button onClick={() => start()} className="h-12">
                <Plus size={20} />
                Nuova fattura
              </Button>
            </div>
            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              {(
                [
                  ["Bozze", data.documents.filter((d) => d.status === "draft").length],
                  ["Da inviare", data.documents.filter((d) => d.status === "prepared").length],
                  [
                    "Invii dichiarati",
                    data.documents.filter((d) => d.status === "submitted").length,
                  ],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="border-l-4 border-primary px-4 py-2">
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <strong className="font-display text-4xl">{n}</strong>
                </div>
              ))}
            </div>
            <div className="mb-4 flex flex-wrap gap-3">
              <label className="relative min-w-0 flex-1">
                <Search size={18} className="absolute left-3 top-3" />
                <input
                  aria-label="Cerca fattura"
                  placeholder="Cliente, Partita IVA o numero…"
                  className={field + " pl-10"}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <select
                aria-label="Stato fatture"
                className={field + " sm:w-auto"}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">Tutti gli stati</option>
                {Object.entries(STATUS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="divide-y border-y">
              {filtered.map((d) => (
                <Button
                  key={d.id}
                  variant="ghost"
                  className="invoice-document-row w-full justify-between rounded-none"
                  onClick={() => open(d)}
                >
                  <span className="min-w-0 text-left">
                    <strong className="block truncate">
                      {d.number ? `RF-${d.number}/${d.year}` : "Bozza"} ·{" "}
                      {d.payload.buyer.name || "Cliente da completare"}
                    </strong>
                    <span className="text-sm text-muted-foreground">
                      {d.payload.date} · {STATUS[d.status]}
                    </span>
                  </span>
                  <strong className="shrink-0">{euro(invoiceTotals(d.payload).total)}</strong>
                </Button>
              ))}
            </div>
            {!filtered.length && (
              <div className="py-20 text-center">
                <FileText size={48} className="mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-display text-3xl">
                  {data.documents.length ? "Nessun risultato" : "Nessuna fattura"}
                </h3>
              </div>
            )}
          </>
        )}
        {!doc && tab === "clients" && (
          <>
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-display text-4xl">Clienti</h2>
              <Button
                onClick={() => {
                  setMessage("");
                  setEditingClient({ profile: { ...EMPTY_PARTY } });
                }}
              >
                <Plus size={18} />
                Nuova anagrafica
              </Button>
            </div>
            {editingClient && (
              <section className="mb-7 max-w-3xl rounded-md border bg-card p-6">
                <h3 className="mb-5 font-display text-3xl">
                  {editingClient.id ? "Modifica anagrafica cliente" : "Nuova anagrafica cliente"}
                </h3>
                <PartyFields
                  value={editingClient.profile}
                  onChange={(next) => setEditingClient({ ...editingClient, profile: next })}
                />
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setMessage("");
                      try {
                        await saveClient({
                          data: {
                            ...(editingClient.id ? { id: editingClient.id } : {}),
                            profile: editingClient.profile,
                          },
                        });
                        await qc.invalidateQueries({ queryKey: ["invoices"] });
                        setEditingClient(null);
                        setMessage("Anagrafica cliente salvata.");
                      } catch (e) {
                        setMessage(e instanceof Error ? e.message : "Salvataggio non riuscito.");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Save size={18} />
                    Salva anagrafica
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setEditingClient(null)}>
                    Annulla
                  </Button>
                </div>
              </section>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.clients.map((c) => (
                <section key={c.id} className="rounded-md border bg-card p-5">
                  <Users size={22} className="mb-3 text-primary" />
                  <h3 className="text-lg font-bold">{c.profile.name || "Cliente"}</h3>
                  <p className="text-sm text-muted-foreground">
                    {c.profile.vat || c.profile.taxCode}
                  </p>
                  <p className="mb-4 text-sm">{c.profile.city}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => start(c.profile)}>
                      <Plus size={16} />
                      Nuova fattura
                    </Button>
                    {cashLink && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setCashPicker({
                            mode: "new",
                            clientId: c.id,
                            clientProfile: c.profile,
                          })
                        }
                      >
                        <ReceiptText size={16} />
                        Importa da Cassa
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setMessage("");
                        setEditingClient({ id: c.id, profile: { ...c.profile } });
                      }}
                    >
                      <Pencil size={15} />
                      Modifica
                    </Button>
                  </div>
                </section>
              ))}
            </div>
            {!data.clients.length && (
              <p className="py-16 text-muted-foreground">Nessun cliente in archivio.</p>
            )}
          </>
        )}
        {!doc && tab === "settings" && (
          <section className="max-w-3xl">
            <h2 className="mb-6 font-display text-4xl">Dati fiscali dell’emittente</h2>
            <div className="mb-5">
              <TextScaleToggle index={textIndex} onChange={changeText} />
            </div>
            <PartyFields
              value={selectedProfile}
              seller
              onChange={(v) => setProfile({ ...selectedProfile, ...v })}
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">
                Regime fiscale
                <select
                  aria-label="Regime fiscale"
                  className={field}
                  value={selectedProfile.regime}
                  onChange={(e) =>
                    setProfile({ ...selectedProfile, regime: e.target.value as FiscalRegime })
                  }
                >
                  {FISCAL_REGIMES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Primo numero della serie RF
                <CashKeypadField
                  label="Primo numero fattura"
                  className={field}
                  decimals={false}
                  min={1}
                  max={999999}
                  value={selectedProfile.startNumber}
                  placeholder="Da controllare e compilare"
                  onChange={(value) =>
                    setProfile({ ...selectedProfile, startNumber: value })
                  }
                  onClear={() => setProfile({ ...selectedProfile, startNumber: null })}
                />
              </label>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Per una nuova cassa controlla il numero successivo all’ultima fattura già emessa
              quest’anno, oppure inserisci 1 se non ne hai emesse. Salva i Dati fiscali prima
              di preparare la prima fattura. Questo numero vale solo per l’anno iniziale:
              dal 1° gennaio degli anni successivi la serie RF riparte automaticamente da 1.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Supporta tutti i regimi fiscali italiani (ordinario, forfettario, minimi, regimi
              speciali) e tutti i comparti IVA (4%, 5%, 10%, 22% e 0% con nature N1–N7). Serie
              separata RF; conferma regime, aliquote e numerazione con il commercialista.
            </p>
            <Button
              className="mt-6 h-12"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await saveProfile({ data: selectedProfile });
                  await qc.invalidateQueries({ queryKey: ["invoices"] });
                  setMessage("Dati fiscali salvati.");
                } catch (e) {
                  setMessage(e instanceof Error ? e.message : "Dati non salvati.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Save size={18} />
              Salva dati fiscali
            </Button>
          </section>
        )}
        {doc && p && t && (
          <>
            <div className="invoice-no-print mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-4xl">
                  {doc.status === "draft"
                    ? "Nuova fattura"
                    : `Fattura RF-${doc.number}/${doc.year}`}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {STATUS[doc.status]}
                  {dirty ? " · Modifiche non salvate" : ""}
                </p>
              </div>
              <Button variant="outline" disabled={busy} onClick={() => go("archive")}>
                <ArrowLeft size={18} />
                Archivio
              </Button>
            </div>
            {doc.status === "draft" ? (
              <div className="invoice-editor invoice-no-print">
                <div className="min-w-0">
                  <section className="border-b pb-7">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-3xl">Cliente</h3>
                      <select
                        aria-label="Cliente in archivio"
                        className={field + " sm:w-auto"}
                        value=""
                        onChange={(e) => {
                          const c = data.clients.find((c) => c.id === e.target.value);
                          if (c) update({ buyer: c.profile });
                        }}
                      >
                        <option value="">Scegli cliente in archivio</option>
                        {data.clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.profile.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <PartyFields value={p.buyer} onChange={(buyer) => update({ buyer })} />
                  </section>
                  <section className="py-7">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-3xl">Beni e servizi</h3>
                      <div className="flex flex-wrap items-center gap-2">
                        {cashLink && (
                          <Button
                            variant="outline"
                            onClick={() => setCashPicker({ mode: "draft" })}
                          >
                            <ReceiptText size={17} />
                            Importa da Cassa
                          </Button>
                        )}
                        <select
                          aria-label="Prezzi fattura"
                          className={field + " sm:w-auto"}
                          value={p.pricesIncludeVat ? "gross" : "net"}
                          onChange={(e) => update({ pricesIncludeVat: e.target.value === "gross" })}
                        >
                          <option value="gross">Prezzi IVA inclusa</option>
                          <option value="net">Prezzi IVA esclusa</option>
                        </select>
                      </div>
                    </div>
                    {p.lines.map((l, i) => (
                      <div key={i} className="invoice-line mb-4 border-b pb-4">
                        <label className="grid gap-1 text-sm font-semibold">
                          Descrizione
                          <input
                            aria-label={`Descrizione riga ${i + 1}`}
                            className={field}
                            maxLength={1000}
                            value={l.description}
                            onChange={(e) =>
                              update({
                                lines: p.lines.map((r, j) =>
                                  j === i ? { ...r, description: e.target.value } : r,
                                ),
                              })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">
                          Qtà
                          <input
                            aria-label={`Quantità riga ${i + 1}`}
                            className={field}
                            type="number"
                            min={0.01}
                            step={0.01}
                            value={l.qty}
                            onChange={(e) =>
                              update({
                                lines: p.lines.map((r, j) =>
                                  j === i ? { ...r, qty: Number(e.target.value) } : r,
                                ),
                              })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">
                          Prezzo €
                          <input
                            aria-label={`Prezzo riga ${i + 1}`}
                            className={field}
                            type="number"
                            min={0}
                            step={0.01}
                            value={l.price}
                            onChange={(e) =>
                              update({
                                lines: p.lines.map((r, j) =>
                                  j === i ? { ...r, price: Number(e.target.value) } : r,
                                ),
                              })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold">
                          IVA
                          <select
                            aria-label={`IVA riga ${i + 1}`}
                            className={field}
                            value={lineCompartmentKey(l)}
                            onChange={(e) => {
                              const comp = VAT_COMPARTMENTS.find((c) => c.key === e.target.value);
                              if (!comp) return;
                              update({
                                lines: p.lines.map((r, j) =>
                                  j === i
                                    ? {
                                        description: r.description,
                                        qty: r.qty,
                                        price: r.price,
                                        vat: comp.vat,
                                        ...(comp.natura ? { natura: comp.natura } : {}),
                                      }
                                    : r,
                                ),
                              });
                            }}
                          >
                            {VAT_COMPARTMENTS.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Elimina riga ${i + 1}`}
                          disabled={p.lines.length === 1}
                          onClick={() => update({ lines: p.lines.filter((_, j) => j !== i) })}
                        >
                          <Trash2 size={18} />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      onClick={() => update({ lines: [...p.lines, blankLine(p.seller.regime)] })}
                    >
                      <Plus size={18} />
                      Aggiungi riga
                    </Button>
                  </section>
                  <label className="grid gap-1 text-sm font-semibold">
                    Note / Causale
                    <textarea
                      className={field}
                      rows={3}
                      value={p.note}
                      maxLength={200}
                      onChange={(e) => update({ note: e.target.value })}
                    />
                  </label>
                  {p.source && (
                    <p className="mt-4 border-l-4 border-accent p-3 text-sm">
                      {p.source} · Copia del conto: questa bozza non lo salda, non registra incassi
                      e non invia comande o scontrini RT.
                    </p>
                  )}
                </div>
                <aside className="invoice-summary">
                  <h3 className="mb-5 font-display text-3xl">Riepilogo</h3>
                  <label className="mb-4 grid gap-1 text-sm font-semibold">
                    Data fattura
                    <input
                      aria-label="Data fattura"
                      type="date"
                      className={field}
                      value={p.date}
                      onChange={(e) => update({ date: e.target.value })}
                    />
                  </label>
                  <label className="mb-5 grid gap-1 text-sm font-semibold">
                    Pagamento
                    <select
                      aria-label="Pagamento fattura"
                      className={field}
                      value={p.payment}
                      onChange={(e) =>
                        update({ payment: e.target.value as InvoicePayload["payment"] })
                      }
                    >
                      <option value="unpaid">Da incassare</option>
                      <option value="cash">Già incassato · Contanti</option>
                      <option value="card">Già incassato · Carta</option>
                      <option value="bank">Bonifico</option>
                    </select>
                  </label>
                  <div className="flex justify-between">
                    <span>Imponibile</span>
                    <strong>{euro(t.net)}</strong>
                  </div>
                  {t.summaries.map((s) => (
                    <div key={s.key} className="mt-2 flex justify-between">
                      <span>IVA {vatLabelFor(s.rate, s.natura)}</span>
                      <span>{euro(s.tax)}</span>
                    </div>
                  ))}
                  <div className="mt-5 flex justify-between border-t pt-4 text-xl">
                    <strong>Totale</strong>
                    <strong>{euro(t.total)}</strong>
                  </div>
                  <p className="mt-5 text-sm text-muted-foreground">
                    Emittente: {p.seller.name || "Dati fiscali da completare"}
                  </p>
                  <Button
                    variant="ghost"
                    className="mt-2 w-full"
                    onClick={() => update({ seller: data.seller })}
                  >
                    <Settings size={16} />
                    Aggiorna intestazione salvata
                  </Button>
                  <Button
                    variant="outline"
                    className="mt-6 w-full"
                    disabled={busy}
                    onClick={() => void persist()}
                  >
                    <Save size={18} />
                    Salva bozza
                  </Button>
                  <Button
                    className="mt-3 w-full"
                    disabled={busy}
                    onClick={() => {
                      try {
                        validateInvoiceReady(p);
                        setConfirm(true);
                        setMessage("");
                      } catch (e) {
                        setMessage(e instanceof Error ? e.message : "Completa i dati.");
                      }
                    }}
                  >
                    <Check size={18} />
                    Prepara XML
                  </Button>
                  {doc.revision > 0 && (
                    <Button
                      variant="ghost"
                      className="mt-3 w-full text-destructive"
                      disabled={busy}
                      onClick={() => setDeleting(true)}
                    >
                      <Trash2 size={16} />
                      Elimina bozza
                    </Button>
                  )}
                  <p className="mt-4 text-sm text-muted-foreground">
                    Nessun invio automatico all’Agenzia delle Entrate.
                  </p>
                </aside>
              </div>
            ) : (
              <>
                <div className="invoice-no-print mb-6 flex flex-wrap gap-3">
                  <Button onClick={() => download(doc)}>
                    <Download size={18} />
                    Scarica XML
                  </Button>
                  <Button variant="outline" onClick={() => window.print()}>
                    <Printer size={18} />
                    Copia di cortesia
                  </Button>
                </div>
                <InvoiceSdiHelp key={doc.id} doc={doc} onDownload={() => download(doc)} />
                <InvoicePreview doc={doc} />
                <section className="invoice-no-print mt-8 max-w-2xl border-t pt-6">
                  <h3 className="mb-4 font-display text-3xl">Esito dal portale SdI</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Esito invio SdI"
                      className={field}
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value as typeof outcome)}
                    >
                      <option value="submitted">Invio effettuato sul portale</option>
                      <option value="rejected">Ricevuta di scarto</option>
                    </select>
                    <input
                      className={field}
                      aria-label="Riferimento ricevuta SdI"
                      placeholder="Riferimento della ricevuta SdI"
                      maxLength={300}
                      value={receipt}
                      onChange={(e) => setReceipt(e.target.value)}
                    />
                  </div>
                  <Button
                    className="mt-4"
                    disabled={busy || receipt.trim().length < 3}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await delivery({ data: { id: doc.id, status: outcome, receipt } });
                        setDoc({ ...doc, status: outcome, sdi_receipt: receipt });
                        await qc.invalidateQueries({ queryKey: ["invoices"] });
                        setMessage("Esito dichiarato salvato.");
                      } catch (e) {
                        setMessage(e instanceof Error ? e.message : "Esito non salvato.");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Save size={16} />
                    Registra esito dichiarato
                  </Button>
                  <p className="mt-3 text-sm text-muted-foreground">
                    Lo stato è dichiarato dall’operatore, non verificato automaticamente
                    dall’Agenzia. Una fattura scartata richiede correzione e nuovo invio: conserva
                    la ricevuta e consulta il commercialista.
                  </p>
                </section>
              </>
            )}
          </>
        )}
      </main>
      {confirm && doc && (
        <div className="invoice-no-print cash-modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Prepara fattura"
            className="riviera-fattura mx-4 w-full max-w-lg rounded-md border bg-card p-6"
          >
            <h2 className="mb-4 font-display text-3xl">Conferma dati e numerazione</h2>
            <p>
              Cliente: <strong>{doc.payload.buyer.name}</strong>
            </p>
            <p>
              Totale: <strong>{euro(invoiceTotals(doc.payload).total)}</strong>
            </p>
            <p className="my-4 text-sm">
              Il documento riceverà un numero nella serie RF e non sarà più modificabile. Non è
              ancora un invio a SdI. Nessun pagamento o scontrino RT sarà registrato.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>
                <X size={16} />
                Indietro
              </Button>
              <Button disabled={busy} onClick={() => void persist(true)}>
                <Check size={16} />
                {busy ? "Preparazione…" : "Conferma e prepara XML"}
              </Button>
            </div>
          </section>
        </div>
      )}
      {deleting && doc && (
        <div className="invoice-no-print cash-modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Elimina bozza"
            className="riviera-fattura mx-4 w-full max-w-lg rounded-md border bg-card p-6"
          >
            <h2 className="mb-5 font-display text-3xl">Eliminare questa bozza?</h2>
            <div className="flex gap-3">
              <Button variant="outline" disabled={busy} onClick={() => setDeleting(false)}>
                Indietro
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await remove({ data: { id: doc.id, revision: doc.revision } });
                    setDoc(null);
                    setDirty(false);
                    setDeleting(false);
                    await qc.invalidateQueries({ queryKey: ["invoices"] });
                  } catch (e) {
                    setMessage(e instanceof Error ? e.message : "Bozza non eliminata.");
                    setDeleting(false);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Elimina bozza
              </Button>
            </div>
          </section>
        </div>
      )}
      {cashPicker && (
        <InvoiceCashPicker
          client={
            cashPicker.mode === "new"
              ? { id: cashPicker.clientId, name: cashPicker.clientProfile.name }
              : doc
                ? {
                    id: data.clients.find(
                      (c) =>
                        (doc.payload.buyer.vat && c.profile.vat === doc.payload.buyer.vat) ||
                        (doc.payload.buyer.taxCode &&
                          c.profile.taxCode === doc.payload.buyer.taxCode) ||
                        (doc.payload.buyer.name && c.profile.name === doc.payload.buyer.name),
                    )?.id ?? null,
                    name: doc.payload.buyer.name,
                  }
                : null
          }
          onPick={applyCashOrder}
          onClose={() => setCashPicker(null)}
        />
      )}
    </div>
  );
}
