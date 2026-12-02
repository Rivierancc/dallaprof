import { createContext, useContext } from "react";
import type { Language, OrderType } from "@/lib/customer";

type CustomerSession = {
  language: Language; setLanguage: (value: Language) => void;
  orderType: OrderType | null; setOrderType: (value: OrderType | null) => void;
  reset: () => void; fullscreen: boolean; enterKiosk: () => Promise<boolean>; exitKiosk: () => Promise<void>;
  kioskError: string;
  changeExitPin: (current: string, next: string, confirmation: string) => void;
};

// Keep context identity outside the refreshed component module: lazy routes and
// the root provider must always reference the same session after live updates.
export const CustomerContext = createContext<CustomerSession | null>(null);

export function useCustomer() {
  const context = useContext(CustomerContext);
  if (!context) throw new Error("Sessione cliente non disponibile");
  return context;
}