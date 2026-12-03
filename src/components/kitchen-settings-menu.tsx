import type { ReactNode } from "react";
import { Settings } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { staffChipClass } from "@/components/staff-nav";

export function KitchenSettingsMenu({ children }: { children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger type="button" className={staffChipClass} aria-label="Impostazioni cucina">
        <Settings aria-hidden="true" className="size-4" />Impostazioni
      </PopoverTrigger>
      <PopoverContent align="end" className="grid max-h-[calc(100dvh-6rem)] w-72 max-w-[calc(100vw-2rem)] gap-2 overflow-y-auto p-3 [&_button]:w-full [&_button]:justify-start [&_a]:w-full [&_a]:justify-start">
        {children}
      </PopoverContent>
    </Popover>
  );
}