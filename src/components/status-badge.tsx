import { invoiceItemStatusLabels } from "@/shared/invoice-item-status";
import type { InvoiceItemStatus } from "@/shared/invoice-item-status";

const statusColorClasses: Record<InvoiceItemStatus, string> = {
  submitted: "bg-slate-100 text-slate-700 ring-slate-300",
  needs_review: "bg-amber-50 text-amber-800 ring-amber-300",
  ai_failed: "bg-red-50 text-red-700 ring-red-300",
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  rejected: "bg-zinc-100 text-zinc-700 ring-zinc-400",
};

export function StatusBadge({ itemStatus }: { itemStatus: InvoiceItemStatus }) {
  return (
    <span
      data-testid="item-status"
      data-status={itemStatus}
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusColorClasses[itemStatus]}`}
    >
      {invoiceItemStatusLabels[itemStatus]}
    </span>
  );
}
