import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { CustomerProvider } from "@/components/customer-session";
import { ThemeLayer } from "@/components/theme-layer";
import { NewsTicker } from "@/components/news-ticker";
import { PresentationReturnButton } from "@/components/presentation-return";
import { UsageTracker } from "@/components/usage-tracker";
import { Toaster } from "@/components/ui/sonner";
import { licenseQueryOptions } from "@/lib/license";
import { manifestHrefFor } from "@/lib/manifest";
import { iconHrefFor } from "@/lib/section-icons";
import { legacyTarget, stripSlug } from "@/lib/venue";
import { pageSlug } from "@/lib/venue-iso";
import { deviceTarget } from "@/lib/device-install";
import { ProductExpiryAlert } from "@/components/product-expiry-alert";
import { ScreenKeyboard } from "@/components/screen-keyboard";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Torna alla pagina iniziale
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          La pagina non si è caricata
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error && ["Locale non trovato", "Collegamento al locale temporaneamente non disponibile. Riprova tra poco."].includes(error.message) ? error.message : "Si è verificato un problema. Prova a ricaricare la pagina."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Riprova
          </button>
          <a
            href={typeof window !== "undefined" && window.location.pathname.includes("menu-digitale") ? "javascript:history.back()" : "/"}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Torna alla pagina iniziale
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location }) => {
    const target = legacyTarget(location.pathname);
    if (target) throw redirect({ to: target, search: true, hash: location.hash, replace: true, statusCode: 301 });
  },
  loader: async ({ context, location }) => {
    const license = await context.queryClient.ensureQueryData(licenseQueryOptions);
    const path = stripSlug(location.pathname).path;
    if (license.invoice_mode === "standalone" && !["/fatture", "/superadmin", "/manuale"].includes(path) && !path.startsWith("/api/") && !path.startsWith("/installa/")) {
      throw redirect({ to: "/fatture" });
    }
    if (license.cash_mode === "standalone" && !["/fatture", "/cassa", "/cassa-banco", "/back-office", "/report-riordino", "/superadmin", "/menu", "/admin", "/manuale", "/scorte", "/cerca-piatti", "/clienti", "/presentazione"].includes(path) && !path.startsWith("/api/") && !path.startsWith("/installa/")) {
      throw redirect({ to: "/cassa" });
    }
    const slug = pageSlug();
    const startUrl = slug ? `/${slug}${path === "/" ? "" : path}` : path;
    return { venueName: license.business_name, startUrl: deviceTarget(startUrl) };
  },
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { title: loaderData?.venueName || "Riviera Menu Suite" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "description", content: "Riviera Menu Suite: menu digitale, ordini, cassa, cucina e sala per la ristorazione." },
      { property: "og:title", content: loaderData?.venueName || "Riviera Menu Suite" },
      { property: "og:description", content: "Riviera Menu Suite: menu digitale, ordini, cassa, cucina e sala per la ristorazione." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#2a211a" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@500;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: iconHrefFor(loaderData?.startUrl ?? "/") },
      { rel: "apple-touch-icon", sizes: "180x180", href: iconHrefFor(loaderData?.startUrl ?? "/", 180) },
      { rel: "manifest", href: manifestHrefFor(loaderData?.startUrl ?? "/", loaderData?.venueName) },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { venueName } = Route.useLoaderData();
  const location = useLocation();
  // Icona della scheda e manifest web: allineati al locale e alla pagina aperti.
  useEffect(() => {
    const target = deviceTarget(window.location.pathname);
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"],link[rel="apple-touch-icon"]').forEach((l) => {
      const href = iconHrefFor(target, l.rel === "apple-touch-icon" ? 180 : 64);
      if (l.getAttribute("href") !== href) l.setAttribute("href", href);
    });
    const manifestHref = manifestHrefFor(target, venueName);
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink && manifestLink.getAttribute("href") !== manifestHref) {
      manifestLink.setAttribute("href", manifestHref);
    }
  }, [location.pathname, venueName]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <CustomerProvider><Outlet />{!location.pathname.startsWith("/installa/") && <><ThemeLayer /><NewsTicker fixed /><PresentationReturnButton /><UsageTracker /></>}</CustomerProvider>
      <Toaster position="top-center" richColors />
      <ScreenKeyboard />
      {["/cassa", "/back-office"].includes(stripSlug(location.pathname).path) && <ProductExpiryAlert key={location.pathname} />}
    </QueryClientProvider>
  );
}
