import { Button } from "@/components/ui/button";

export function ListPagination({
  itemCount,
  itemLabel,
  page,
  pageCount,
  onPageChange,
}: {
  itemCount: number;
  itemLabel: string;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;

  const firstItem = (page - 1) * 10 + 1;
  const lastItem = Math.min(page * 10, itemCount);

  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Mostrando {firstItem}–{lastItem} de {itemCount} {itemLabel}
      </p>
      <nav aria-label={`Paginación de ${itemLabel}`} className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
        >
          Anterior
        </Button>
        <span className="text-sm text-muted-foreground" aria-current="page">
          Página {page} de {pageCount}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page === pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Siguiente
        </Button>
      </nav>
    </div>
  );
}
