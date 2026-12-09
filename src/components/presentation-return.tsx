import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useCustomer } from "@/lib/customer-context";
import { isRtl } from "@/lib/customer";
import { licenseQueryOptions } from "@/lib/license";
import { presentationCopy, presentationTourKey, showPresentationReturn } from "@/lib/presentation";
import { browserSlug, stripSlug } from "@/lib/venue";

/** Pulsante fluttuante per rientrare alla presentazione da qualunque pagina dimostrativa. */
export function PresentationReturnButton() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: license } = useQuery(licenseQueryOptions);
  const { language } = useCustomer();
  const [mounted, setMounted] = useState(false);
  const [fromPresentation, setFromPresentation] = useState(false);

  useEffect(() => {
    setMounted(true);
    const clean = stripSlug(pathname).path;
    const key = presentationTourKey(browserSlug());
    try {
      if (clean === "/presentazione") {
        window.sessionStorage.setItem(key, "1");
        setFromPresentation(true);
      } else {
        setFromPresentation(window.sessionStorage.getItem(key) === "1");
      }
    } catch {
      setFromPresentation(false);
    }
  }, [pathname]);

  if (["/fatture", "/cassa", "/cassa-banco"].includes(stripSlug(pathname).path) || license?.invoice_mode === "standalone") return null;
  if (!mounted || !showPresentationReturn(pathname, license?.state, fromPresentation)) return null;
  const label = presentationCopy(language).returnLabel;

  return (
    <Link
      to="/presentazione"
      dir={isRtl(language) ? "rtl" : "ltr"}
      aria-label={label}
      className="fixed bottom-4 right-4 z-[10000] inline-flex print:hidden items-center gap-2 rounded-full border-2 border-accent bg-card/95 px-4 py-2.5 text-sm font-bold text-card-foreground shadow-lg backdrop-blur-sm transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      <ArrowLeft className="size-4 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}