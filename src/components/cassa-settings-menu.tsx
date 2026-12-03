import { useState } from "react";
import { Printer, Settings, Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StaffChip, staffChipClass } from "@/components/staff-nav";

type CassaSettingsMenuProps = {
  textScaleLabel: string;
  onCycleTextScale: () => void;
  showPrinters: boolean;
  hasAnyPrinter: boolean;
  onTogglePrinters: () => void;
  fiscalActive: boolean;
  fiscalConfigured: boolean;
  onOpenFiscal: () => void;
  split: boolean;
  onToggleSplit: () => void;
  onOpenWorkspace: () => void;
};

export function CassaSettingsMenu({
  textScaleLabel, onCycleTextScale, showPrinters, hasAnyPrinter, onTogglePrinters,
  fiscalActive, fiscalConfigured, onOpenFiscal, split, onToggleSplit, onOpenWorkspace,
}: CassaSettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const closeAnd = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger type="button" className={staffChipClass} aria-label="Impostazioni cassa">
        <Settings aria-hidden="true" className="size-4" />Impostazioni
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-72 gap-2 p-3">
        <StaffChip className="w-full justify-start" onClick={closeAnd(onOpenWorkspace)} aria-label="Gestione cassa">
          <Settings2 className="size-5" />Gestione
        </StaffChip>
        <StaffChip className="w-full justify-start" onClick={onCycleTextScale} aria-label="Ingrandisci il testo">
          🔠 Testo: {textScaleLabel}
        </StaffChip>
        <StaffChip className="w-full justify-start" onClick={closeAnd(onTogglePrinters)} aria-expanded={showPrinters} aria-label="Stampanti Epson" tone={hasAnyPrinter ? "success" : "secondary"}>
          🖨️ Stampanti {hasAnyPrinter ? "✓" : "—"}
        </StaffChip>
        <StaffChip className="w-full justify-start" onClick={closeAnd(onOpenFiscal)} aria-label="Stampante fiscale" tone={fiscalActive ? "success" : "secondary"}>
          <Printer className="size-5" />{fiscalActive ? "Fiscale ✓" : fiscalConfigured ? "Fiscale (spento)" : "Fiscale"}
        </StaffChip>
        <StaffChip className="w-full justify-start" onClick={onToggleSplit} aria-expanded={split} aria-label={split ? "Nascondi la cucina" : "Mostra la cucina accanto alla cassa"} tone={split ? "success" : "secondary"}>
          ▦ Cucina {split ? "✓" : ""}
        </StaffChip>
      </PopoverContent>
    </Popover>
  );
}