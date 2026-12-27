import { Button } from "@/components/ui/button";
import { useAuthDialog } from "@/lib/auth-dialog";

export function AuthRequiredCard({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const { openLoginDialog } = useAuthDialog();

  return (
    <section className="glass mx-auto max-w-lg rounded-2xl border border-primary/25 p-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      {description && (
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      )}
      <Button className="mt-4" onClick={openLoginDialog}>
        Iniciar sesión
      </Button>
    </section>
  );
}
