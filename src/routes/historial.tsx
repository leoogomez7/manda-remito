import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BadgeCheck, Download, FileText, Plus, Printer, Search, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/icon-action-button";
import { ListPagination } from "@/components/list-pagination";
import { PAGE_CONTAINER_CLASS } from "@/lib/utils";
import { toast } from "sonner";
import { useAppAuth } from "@/lib/auth";
import { getBusinessProfile } from "@/lib/business";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  formatMoney,
  getInvoices,
  PAYMENT_LABEL,
  moveInvoiceToTrash,
  type Invoice,
} from "@/lib/invoices";
import { flushCloudChanges } from "@/lib/cloud-sync";
import { usePagination } from "@/hooks/use-pagination";

const sampleHistorialInvoices: Invoice[] = [
  {
    id: "__sample-pending",
    number: "EJ-100",
    type: "factura",
    createdAt: "2025-01-15T10:00:00.000Z",
    deliveryDate: "2025-01-16",
    issueDate: "2025-01-15",
    currency: "ARS",
    paymentMethod: "transferencia",
    client: {
      name: "Cliente de ejemplo",
      phone: "11 1234-5678",
      cuit: "20-12345678-9",
      address: "Calle Falsa 123",
      zip: "C1428",
      email: "cliente@ejemplo.com",
    },
    items: [
      {
        id: "sample-1",
        quantity: 1,
        description: "Remito de ejemplo pendiente",
        unitPrice: 24000,
      },
    ],
    deposit: 0,
    notes: "Remito de ejemplo pendiente para mostrar cómo queda el listado.",
    subtotal: 24000,
    total: 24000,
    balance: 24000,
    status: "pendiente",
  },
  {
    id: "__sample-paid",
    number: "EJ-101",
    type: "factura",
    createdAt: "2025-01-10T15:30:00.000Z",
    deliveryDate: "2025-01-11",
    issueDate: "2025-01-10",
    currency: "ARS",
    paymentMethod: "efectivo",
    client: {
      name: "Cliente de ejemplo",
      phone: "11 9876-5432",
      cuit: "27-87654321-0",
      address: "Av. Ejemplo 456",
      zip: "C1001",
      email: "prueba@ejemplo.com",
    },
    items: [
      {
        id: "sample-2",
        quantity: 1,
        description: "Remito de ejemplo saldado",
        unitPrice: 18500,
      },
    ],
    deposit: 18500,
    notes: "Remito de ejemplo saldado para mostrar estado terminado.",
    subtotal: 18500,
    total: 18500,
    balance: 0,
    status: "emitida",
  },
];

function isSampleInvoice(invoice: Invoice) {
  return invoice.id.startsWith("__sample");
}

export const Route = createFileRoute("/historial")({
  component: HistorialPage,
  head: () => ({
    meta: [
      { title: "Remitos emitidos" },
      { name: "description", content: "Historial de remitos y recibos generados." },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
});

function HistorialPage() {
  const navigate = useNavigate();
  const { user } = useAppAuth();
  const [list, setList] = useState<Invoice[]>([]);
  const [q, setQ] = useState("");
  const [invoiceToDelete, setInvoiceToDelete] = useState<string | null>(null);
  const [movingToTrash, setMovingToTrash] = useState(false);

  useEffect(() => {
    const refreshInvoices = () => setList([...sampleHistorialInvoices, ...getInvoices()]);
    refreshInvoices();
    window.addEventListener("mf:data-owner-changed", refreshInvoices);
    window.addEventListener("mf:cloud-data-ready", refreshInvoices);
    return () => {
      window.removeEventListener("mf:data-owner-changed", refreshInvoices);
      window.removeEventListener("mf:cloud-data-ready", refreshInvoices);
    };
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return list;
    const term = q.toLowerCase();
    return list.filter(
      (i) =>
        i.number.toLowerCase().includes(term) ||
        i.client.name.toLowerCase().includes(term) ||
        PAYMENT_LABEL[i.paymentMethod].toLowerCase().includes(term),
    );
  }, [list, q]);
  const { page, pageCount, pageItems: pageInvoices, setPage } = usePagination(filtered);

  const handleDelete = (id: string) => {
    if (id.startsWith("__sample")) return;
    setInvoiceToDelete(id);
  };

  const confirmDelete = async () => {
    if (!invoiceToDelete) return;
    setMovingToTrash(true);
    try {
      const moved = moveInvoiceToTrash(invoiceToDelete);
      if (!moved) {
        toast.error("No se pudo mover el remito. Libera espacio del navegador e intenta otra vez.");
        return;
      }
      setList([...sampleHistorialInvoices, ...getInvoices()]);
      setInvoiceToDelete(null);
      toast.success("Remito movido a la papelera");
      await flushCloudChanges();
    } catch (error) {
      console.error("El remito se movió localmente, pero no se sincronizó la papelera", error);
      toast.error("No se pudo mover el remito por falta de espacio o un error de sincronización.");
    } finally {
      setMovingToTrash(false);
    }
  };

  const handleSettleAccount = (invoice: Invoice) => {
    if (isSampleInvoice(invoice)) return;
    const allInvoices = getInvoices();
    let root = allInvoices.find((item) => item.id === invoice.id) ?? invoice;
    while (root.settlesInvoiceId) {
      const parent = allInvoices.find((item) => item.id === root.settlesInvoiceId);
      if (!parent) break;
      root = parent;
    }
    if (root.balance <= 0 || root.status !== "pendiente") return;
    void navigate({ to: "/nueva", search: { settleInvoiceId: root.id } });
  };

  const accountState = (invoice: Invoice) => {
    if (isSampleInvoice(invoice)) return { settled: true, root: invoice };
    const allInvoices = getInvoices();
    let root = allInvoices.find((item) => item.id === invoice.id) ?? invoice;
    while (root.settlesInvoiceId) {
      const parent = allInvoices.find((item) => item.id === root.settlesInvoiceId);
      if (!parent) break;
      root = parent;
    }
    return { settled: root.balance <= 0 || root.status !== "pendiente", root };
  };

  const handleDownloadPDF = async (invoice: Invoice) => {
    try {
      const pdf = await import("../lib/pdf");
      await pdf.downloadInvoicePdf(invoice, getBusinessProfile(user?.email));
    } catch (error) {
      console.error("No se pudo descargar el remito", error);
      toast.error(`No se pudo descargar ${invoice.number}`);
    }
  };

  const handlePrintPDF = async (invoice: Invoice) => {
    try {
      const pdf = await import("../lib/pdf");
      await pdf.printInvoicePdf(invoice, getBusinessProfile(user?.email));
    } catch (error) {
      console.error("No se pudo abrir la impresión del remito", error);
      toast.error(`No se pudo imprimir ${invoice.number}`);
    }
  };

  return (
    <div className={PAGE_CONTAINER_CLASS}>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
            Archivo
          </p>
          <h1 className="mt-1 text-3xl font-bold">
            <span className="text-gradient">Remitos emitidos</span>
          </h1>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <Button asChild className=".bg-gradient-to-r from-[#00E5FF] to-[#FF00D4] text-black">
            <Link to="/nueva"><Plus className="mr-2 h-4 w-4" />Nuevo remito</Link>
          </Button>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por número, cliente..."
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass border-gradient rounded-2xl p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-4 text-lg font-semibold">Aún no hay remitos</p>
          <p className="text-sm text-muted-foreground">
            Generá tu primer remito para verlo acá.
          </p>
          <Button
            asChild
            className="mt-5 .bg-gradient-to-r from-[#00E5FF] to-[#FF00D4] text-black"
          >
             <Link to="/nueva">Crear remito</Link>
          </Button>
        </div>
      ) : (
        <div className="glass border-gradient overflow-hidden rounded-2xl">
          {/* Desktop table */}
          <table className="hidden w-full text-center text-sm md:table">
            <thead className="bg-background/40">
              <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Número</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Pago</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Seña recibida</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Acciones</th>
              </tr>
            </thead>

            <tbody>
              <AnimatePresence initial={false}>
                {pageInvoices.map((i) => (
                  <motion.tr
                    key={i.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="border-t border-border/40 hover:bg-card/40"
                  >
                    <td className="px-4 py-3 font-mono text-color:var(--neon-cyan)">
                      <div className="flex items-center justify-center gap-2">
                        <span>{i.number}</span>
                        {isSampleInvoice(i) && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-600">
                            Ejemplo
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">{i.client.name || "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(i.createdAt).toLocaleDateString("es-AR")}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {PAYMENT_LABEL[i.paymentMethod]}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-semibold">
                      {formatMoney(i.total, i.currency)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatMoney(i.deposit, i.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={i.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-center gap-1">
                        <IconBtn
                          title="Descargar PDF"
                          onClick={() => handleDownloadPDF(i)}
                        >
                          <Download className="h-4 w-4" />
                        </IconBtn>

                        <IconBtn
                          title="Imprimir"
                          onClick={() => handlePrintPDF(i)}
                        >
                          <Printer className="h-4 w-4" />
                        </IconBtn>

                        {(() => {
                          const { settled, root } = accountState(i);
                          return (
                            <IconBtn
                              title={settled ? "Cuenta saldada" : "Saldar cuenta"}
                              onClick={() => handleSettleAccount(root)}
                              disabled={settled}
                            >
                              <BadgeCheck className="h-4 w-4" />
                            </IconBtn>
                          );
                        })()}

                        {!isSampleInvoice(i) && (
                          <IconBtn
                            title="Eliminar"
                            onClick={() => handleDelete(i.id)}
                            danger
                          >
                            <Trash2 className="h-4 w-4" />
                          </IconBtn>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>

          {/* Mobile cards */}
          <div className="divide-y divide-cyan-400/30 md:hidden">
            {pageInvoices.map((i) => (
              <div key={i.id} className="min-w-0 p-4">
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="min-w-0">
                    <p className="break-all font-mono text-sm text-color:var(--neon-cyan)">
                      {i.number}
                    </p>
                    <p className="mt-0.5 wrap-break-word font-semibold">{i.client.name || "—"}</p>
                    <p className="wrap-break-word text-xs text-muted-foreground">
                      {new Date(i.createdAt).toLocaleDateString("es-AR")} ·{" "}
                      {PAYMENT_LABEL[i.paymentMethod]}
                    </p>
                  </div>

                  <div>
                    <p className="font-bold tabular-nums">
                      {formatMoney(i.total, i.currency)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Seña recibida: {formatMoney(i.deposit, i.currency)}
                    </p>
                    <StatusPill status={i.status} />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap justify-start gap-2">
                  <IconActionButton label={`Descargar PDF de ${i.number}`} onClick={() => handleDownloadPDF(i)}>
                    <Download className="h-4 w-4" />
                  </IconActionButton>

                  <IconActionButton label={`Imprimir ${i.number}`} onClick={() => handlePrintPDF(i)}>
                    <Printer className="h-4 w-4" />
                  </IconActionButton>

                  {(() => {
                    const { settled, root } = accountState(i);
                    return (
                      <IconActionButton
                        label={settled ? `Cuenta saldada ${i.number}` : `Saldar cuenta ${i.number}`}
                        tone="success"
                        disabled={settled}
                        onClick={() => handleSettleAccount(root)}
                      >
                        <BadgeCheck className="h-4 w-4" />
                      </IconActionButton>
                    );
                  })()}

                  {!isSampleInvoice(i) && (
                    <IconActionButton label={`Enviar ${i.number} a papelera`} tone="danger" onClick={() => handleDelete(i.id)}>
                      <Trash2 className="h-4 w-4" />
                    </IconActionButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {filtered.length > 0 && (
        <ListPagination
          itemCount={filtered.length}
          itemLabel="remitos"
          page={page}
          pageCount={pageCount}
          onPageChange={setPage}
        />
      )}

      <Dialog open={invoiceToDelete !== null} onOpenChange={(open) => !open && !movingToTrash && setInvoiceToDelete(null)}>
        <DialogContent className="border-border/70 bg-background">
          <DialogHeader>
            <DialogTitle>Enviar remito a la papelera</DialogTitle>
            <DialogDescription>
              Solo este remito se moverá a la papelera durante 5 días. Los cobros relacionados permanecerán en el historial.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3 sm:space-x-0">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={movingToTrash}><X className="h-4 w-4" />Cancelar</Button>
            </DialogClose>
            <Button type="button" disabled={movingToTrash} onClick={() => void confirmDelete()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              <Trash2 className="h-4 w-4" />
              {movingToTrash ? "Moviendo…" : "Mover a papelera"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusPill({ status }: { status: Invoice["status"] }) {
  const isPaid = status === "emitida";
  const isPending = status === "pendiente";
  const baseClasses = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium";
  const statusClass = isPaid
    ? "bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200"
    : isPending
    ? "bg-red-100 text-red-600 ring-1 ring-red-200"
    : "bg-slate-100 text-slate-600 ring-1 ring-slate-200";

  return (
    <span className={`${baseClasses} ${statusClass}`}>
      <span className="h-2.5 w-2.5 rounded-full bg-current" />
      {isPaid ? "Saldado" : isPending ? "Pendiente" : "Borrador"}
    </span>
  );
}

function IconBtn({
  children,
  onClick,
  title,
  danger,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <IconActionButton
      label={title}
      tone={danger ? "danger" : title.includes("Saldar cuenta") ? "success" : "neutral"}
      onClick={onClick}
      disabled={disabled}
      className="h-8 w-8 p-1.5"
    >
      {children}
    </IconActionButton>
  );
}