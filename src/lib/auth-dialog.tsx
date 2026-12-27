import { createContext, useContext, useState } from "react";
import { Mail, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppAuth } from "@/lib/auth";
import { AUTH_CONFIG } from "@/lib/env";

type AuthDialogContextValue = {
  openLoginDialog: () => void;
};

const AuthDialogContext = createContext<AuthDialogContextValue | undefined>(undefined);

export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const { configured, login, register } = useAppAuth();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");

  const openLoginDialog = () => {
    setEmail("");
    setOpen(true);
  };

  return (
    <AuthDialogContext.Provider value={{ openLoginDialog }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-background shadow-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-gradient">Iniciar sesión</DialogTitle>
            <DialogDescription>
              Ingresá tu correo para continuar con el acceso.
            </DialogDescription>
          </DialogHeader>
          {configured ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void login(email);
              }}
            >
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="pl-9"
                  required
                />
              </div>
              <Button type="submit" className="w-full">
                <UserRound className="mr-2 h-4 w-4" /> Continuar
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                ¿No tenés cuenta?{" "}
                <button
                  type="button"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  onClick={() => {
                    setOpen(false);
                    void register();
                  }}
                >
                  Crear cuenta
                </button>
              </p>
              {!AUTH_CONFIG.emailConnectionId && (
                <p className="text-center text-xs text-amber-300">
                  Falta configurar AUTH_CONNECTION_ID en Vercel para usar el flujo de email personalizado.
                </p>
              )}
            </form>
          ) : (
            <p className="rounded-xl border border-border/60 bg-background/50 p-3 text-sm text-muted-foreground">
              Kinde todavía no está configurado en este deployment. Revisá DOMAIN_USER y AUTH_USER en Vercel y volvé a desplegar.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </AuthDialogContext.Provider>
  );
}

export function useAuthDialog() {
  const context = useContext(AuthDialogContext);
  if (!context) throw new Error("useAuthDialog debe usarse dentro de AuthDialogProvider.");
  return context;
}
