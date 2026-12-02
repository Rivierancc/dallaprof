import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { licenseQueryOptions } from "@/lib/license";
import { presentationTourKey, showPresentationReturn } from "@/lib/presentation";
import { browserSlug, stripSlug } from "@/lib/venue";

/** Pulsante fluttuante per rientrare alla presentazione da qualunque pagina dimostrativa. */
export function PresentationReturnButton() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: license } = useQuery(licenseQueryOptions);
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

  if (!mounted || !showPresentationReturn(pathname, license?.state, fromPresentation)) return null;

  return (
    <Link
      to="/presentazione"
      dir="ltr"
      aria-label="Torna alla presentazione"
      className="fixed bottom-4 right-4 z-[10000] inline-flex items-center gap-2 rounded-full border-2 border-accent bg-card/95 px-4 py-2.5 text-sm font-bold text-card-foreground shadow-lg backdrop-blur-sm transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      <ArrowLeft className="size-4 shrink-0" />
      <span>Torna alla presentazione</span>
    </Link>
  );
}