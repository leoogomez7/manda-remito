import * as React from "react";
import { Globe, Instagram } from "lucide-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { AuthDialogProvider } from "@/lib/auth-dialog";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAppAuth } from "@/lib/auth";
import { bootstrapCloudData, clearCloudSession, loadCachedCloudSnapshot } from "@/lib/cloud-sync";
import { PAYMENT_PLANS } from "@/lib/plans";
import { PlanStatusProvider, usePlanStatus } from "@/lib/plan-status";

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
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "google-site-verification",
        content: "T2IFNsSSGhSAF5JqtR-bhBUrI8t7y2jWNVRedEmgG7w",
      },
      { title: "Manda Remito | Generador de remitos y recibos" },
      {
        name: "description",
        content:
          "Generá remitos y recibos online con Manda Remito. Cargá clientes, productos y pagos, y descargá comprobantes profesionales en PDF de forma rápida.",
      },
      { name: "author", content: "Leonardo Roque Gómez" },
      { property: "og:title", content: "Manda Remito | Generador de remitos y recibos" },
      {
        property: "og:description",
        content:
          "Generá remitos y recibos online con Manda Remito. Cargá clientes, productos y pagos, y descargá comprobantes profesionales en PDF de forma rápida.",
      },
      { property: "og:site_name", content: "Manda Remito" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://manda-remito.vercel.app/" },
      { property: "og:image", content: "https://manda-remito.vercel.app/favicon.png" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Manda Remito | Generador de remitos y recibos" },
      {
        name: "twitter:description",
        content:
          "Generá remitos y recibos online con Manda Remito. Cargá clientes, productos y pagos, y descargá comprobantes profesionales en PDF de forma rápida.",
      },
      { name: "twitter:image", content: "https://manda-remito.vercel.app/favicon.png" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      {
        rel: "icon",
        href: "/favicon.png",
        type: "image/png",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HeadContent />
      {children}
      <Scripts />
    </>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthDialogProvider>
          <PlanStatusProvider>
            <CloudDataBootstrap>
              <SidebarProvider>
                <div className="flex min-h-screen w-full">
                  <AppSidebar />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <AppHeader />
                    <main className="min-w-0 flex-1">
                      <Outlet />
                    </main>
                    <AppFooter />
                  </div>
                </div>
                <Toaster theme="dark" position="top-right" richColors />
              </SidebarProvider>
            </CloudDataBootstrap>
          </PlanStatusProvider>
        </AuthDialogProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function CloudDataBootstrap({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user, getIdToken } = useAppAuth();
  const [readyFor, setReadyFor] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      clearCloudSession();
      setReadyFor("");
      setError("");
      return;
    }
    const email = user?.email?.trim().toLowerCase();
    if (!email) {
      setError("La sesión no contiene un correo de usuario para sincronizar los datos.");
      return;
    }

    let cancelled = false;
    setError("");
    void (async () => {
      const hasCache = await loadCachedCloudSnapshot(email);
      if (cancelled) return;
      if (hasCache) setReadyFor(email);

      try {
        await bootstrapCloudData(email, getIdToken);
        if (!cancelled) setReadyFor(email);
      } catch (reason) {
        console.error("No se pudieron cargar los datos de Turso", reason);
        if (!cancelled) setError(reason instanceof Error ? reason.message : "No se pudieron cargar tus datos.");
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthenticated, isLoading, user?.email, getIdToken, attempt]);

  const email = user?.email?.trim().toLowerCase() ?? "";
  const ready = !isLoading && (!isAuthenticated ? readyFor === "" : Boolean(email) && readyFor === email);

  if (ready) return <>{children}</>;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="glass w-full max-w-md rounded-2xl p-6 text-center">
        <p className="text-lg font-semibold">{error ? "No se pudieron sincronizar tus datos" : "Cargando tus datos"}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {error || "Conectando con la base de datos para cargar tus datos."}
        </p>
        {error && (
          <button type="button" className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" onClick={() => setAttempt((value) => value + 1)}>
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
}

function AppHeader() {
  const { state } = useSidebar();
  const { isAuthenticated, user } = useAppAuth();
  const { subscription } = usePlanStatus();
  const sidebarCollapsed = state === "collapsed";
  const activePlan = PAYMENT_PLANS.find((plan) => plan.id === subscription?.planId);
  const planIsActive = Boolean(subscription && Date.parse(subscription.expiresAt) > Date.now());

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border/60 bg-background/60 px-4 backdrop-blur">
      <SidebarTrigger />
      <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Manda Remito</div>
      <a
        href="https://lrg-web-developer.vercel.app"
        target="_blank"
        rel="noopener noreferrer"
        className="ml-auto max-w-44 text-right text-[9px] leading-tight text-muted-foreground transition-colors hover:text-foreground sm:max-w-none sm:text-[10px]"
      >
        Web diseñada por lrg-web-developer.vercel.app
      </a>
      {sidebarCollapsed && isAuthenticated && user?.email && (
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {planIsActive && subscription && (
            <div className="flex min-w-0 flex-col rounded-full border border-emerald-400/30 bg-emerald-500/5 px-3 py-1 text-xs">
              <span className="truncate font-medium text-emerald-300">Plan {activePlan?.name ?? subscription.planId} activo</span>
              <span className="truncate text-[10px] text-muted-foreground">Hasta el {new Date(subscription.expiresAt).toLocaleDateString("es-AR")}</span>
            </div>
          )}
          <Link
            to="/planes"
            className="inline-flex shrink-0 items-center rounded-full border border-(--neon-fuchsia)/30 bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-(--neon-fuchsia)/60 hover:bg-(--neon-fuchsia)/10"
          >
            {planIsActive ? "Extender plan" : "Comprar plan"}
          </Link>
          <div className="flex min-w-0 items-center gap-2 rounded-full border border-(--neon-cyan)/20 bg-background/70 px-3 py-1.5 text-xs">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="shrink-0 text-muted-foreground">Sesión activa</span>
            <span className="max-w-[35vw] truncate font-medium text-foreground sm:max-w-64" title={user.email}>
              {user.email}
            </span>
          </div>
        </div>
      )}
    </header>
  );
}

function AppFooter() {
  return (
    <footer className="border-t border-border/60 bg-background/80 px-4 py-5 text-center backdrop-blur">
      <p className="text-[11px] text-muted-foreground">
        © 2026 Manda Remito. Todos los derechos reservados.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <span>¿Necesitás una página web? Seguinos en Instagram y conocé LRG Web Developer.</span>
        <a
          href="https://www.instagram.com/lrg.web.developer"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 underline-offset-4 transition-colors hover:text-(--neon-cyan) hover:underline"
        >
          <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
          Instagram
        </a>
        <a
          href="https://lrg-web-developer.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 underline-offset-4 transition-colors hover:text-(--neon-cyan) hover:underline"
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          LRG Web Developer
        </a>
      </div>
    </footer>
  );
}
