import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { setKitchenDeviceRemembered } from "@/lib/kitchen.functions";
import { gateFlags } from "@/lib/gate";
import { StaffChip } from "@/components/staff-nav";

/**
 * Comando per il singolo tablet cucina. Attivare richiede accesso completo;
 * disattivare è possibile anche dalla sessione limitata alla Cucina.
 */
export function KitchenDeviceAccessSettings({
  initialRemembered,
  fullAccess,
}: {
  initialRemembered: boolean;
  fullAccess: boolean;
}) {
  const router = useRouter();
  const setRemembered = useServerFn(setKitchenDeviceRemembered);
  const [remembered, setRememberedState] = useState(initialRemembered);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const toggle = async () => {
    if (busy) return;
    const enabled = !remembered;
    setBusy(true);
    setMessage("");
    try {
      const status = await setRemembered({ data: { enabled, ...gateFlags() } });
      setRememberedState(status.deviceRemembered);
      setMessage(
        status.deviceRemembered
          ? "Tablet ricordato: la Cucina si aprirà senza PIN."
          : "Tablet dimenticato: la Cucina chiederà di nuovo il PIN.",
      );
      if (!enabled && !fullAccess) router.invalidate();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Modifica non riuscita");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <p className="text-base font-semibold">
        PIN Cucina su questo tablet: {remembered ? "non richiesto (tablet ricordato)" : "richiesto"}
      </p>
      <StaffChip
        onClick={toggle}
        disabled={busy || (!remembered && !fullAccess)}
        aria-pressed={remembered}
        aria-label={remembered ? "Richiedi di nuovo il PIN su questo tablet" : "Non chiedere più il PIN su questo tablet"}
        tone={remembered ? "success" : "secondary"}
      >
        {busy
          ? "Salvataggio…"
          : remembered
            ? "🔐 Richiedi di nuovo il PIN"
            : "🔓 Non chiedere più il PIN"}
      </StaffChip>
      {!remembered && !fullAccess && (
        <p className="text-sm text-muted-foreground">Per attivarlo serve prima il PIN completo.</p>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}
