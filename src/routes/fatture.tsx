import { createFileRoute } from "@tanstack/react-router";
import { invoiceStatus } from "@/lib/invoices.functions";
import { invoiceQueryOptions } from "@/lib/invoices-query";
import { InvoiceWorkspace } from "@/components/invoice-workspace";
import { PinPad } from "@/components/pin-pad";
export const Route = createFileRoute("/fatture")({
  loader: async ({ context }) => {
    const status = await invoiceStatus();
    if (status.enabled && status.unlocked)
      await context.queryClient.ensureQueryData(invoiceQueryOptions);
    return status;
  },
  head: () => ({
    meta: [
      { title: "Riviera Fattura — Fatturazione elettronica" },
      {
        name: "description",
        content:
          "Riviera Fattura: anagrafiche clienti, bozze, archivio fatture e XML per il portale Fatture e Corrispettivi.",
      },
      { property: "og:title", content: "Riviera Fattura — Fatturazione elettronica" },
      {
        property: "og:description",
        content: "Fatturazione autonoma per ogni attività: documenti, clienti e copie di cortesia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FatturePage,
});
function FatturePage() {
  const status = Route.useLoaderData();
  if (!status.enabled)
    return (
      <main className="riviera-fattura flex min-h-screen items-center justify-center p-8">
        <p className="text-xl">Sezione non disponibile per questa attività.</p>
      </main>
    );
  if (!status.unlocked)
    return (
      <div className="riviera-fattura">
        <PinPad title="Riviera Fattura — Titolare" mode="manager" />
      </div>
    );
  return <InvoiceWorkspace name={status.name} cashLink={status.cashLink} />;
}
