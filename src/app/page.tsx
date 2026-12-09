import Link from "next/link";

import { invoiceIntakeLimits } from "@/config";
import { StatusBadge } from "@/components/status-badge";
import { SubmitInvoiceForm } from "@/components/submit-invoice-form";
import { invoiceItemStatusLabels, invoiceItemStatuses } from "@/shared/invoice-item-status";
import { listReviewQueue } from "@/workflows/list-review-queue";

import { listInvoiceItemsQuerySchema } from "./api/items/contract";
import { loadPageActor } from "./_shared/load-page-actor";

function formatTimestamp(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
}

export default async function ReviewQueuePage({ searchParams }: PageProps<"/">) {
  const { currentActor, userDatabaseClient } = await loadPageActor();
  const rawSearchParameters = await searchParams;
  const parsedQuery = listInvoiceItemsQuerySchema.safeParse({
    status: typeof rawSearchParameters.status === "string" ? rawSearchParameters.status : undefined,
    page: typeof rawSearchParameters.page === "string" ? rawSearchParameters.page : undefined,
  });
  const selectedStatus = parsedQuery.success ? (parsedQuery.data.status ?? null) : null;
  const pageNumber = parsedQuery.success ? parsedQuery.data.page : 1;
  const pageSize = parsedQuery.success ? parsedQuery.data.pageSize : 25;

  const reviewQueue = await listReviewQueue(
    { userDatabaseClient },
    { itemStatus: selectedStatus, pageNumber, pageSize },
  );
  const isReviewer = currentActor.workspaceRole === "reviewer";
  const totalPageCount = Math.max(1, Math.ceil(reviewQueue.totalItemCount / pageSize));

  const buildQueueHref = (statusFilter: string | null, targetPage = 1) => {
    const queueSearchParameters = new URLSearchParams();
    if (statusFilter !== null) queueSearchParameters.set("status", statusFilter);
    if (targetPage > 1) queueSearchParameters.set("page", String(targetPage));
    const queryString = queueSearchParameters.toString();
    return queryString.length > 0 ? `/?${queryString}` : "/";
  };

  return (
    <div className="space-y-6">
      {isReviewer ? null : (
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Submit an invoice</h2>
          <p className="mt-1 text-sm text-slate-600">
            Paste invoice text or choose one UTF-8 .txt file (up to{" "}
            {invoiceIntakeLimits.maximumSourceCharacterCount.toLocaleString("en")} characters /{" "}
            {invoiceIntakeLimits.maximumSourceByteCount / 1024} KB).
          </p>
          <SubmitInvoiceForm />
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div>
            <h1 className="text-lg font-semibold">
              {isReviewer ? `Review queue · ${currentActor.workspaceName}` : "My submissions"}
            </h1>
            <p className="text-sm text-slate-600">
              {isReviewer
                ? "All invoices in your workspace."
                : "Only invoices you submitted are visible to you."}
            </p>
          </div>
          {isReviewer ? (
            <a
              href="/api/exports/approved-records"
              data-testid="export-csv"
              className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Export approved (CSV)
            </a>
          ) : null}
        </div>

        <nav
          aria-label="Filter by status"
          className="flex flex-wrap gap-2 border-b border-slate-200 p-4"
        >
          {[null, ...invoiceItemStatuses].map((statusOption) => {
            const isSelected = statusOption === selectedStatus;
            return (
              <Link
                key={statusOption ?? "all"}
                href={buildQueueHref(statusOption)}
                aria-current={isSelected ? "page" : undefined}
                data-testid={`status-filter-${statusOption ?? "all"}`}
                className={`rounded-full px-3 py-1 text-sm ring-1 ring-inset ${
                  isSelected
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                }`}
              >
                {statusOption === null ? "All" : invoiceItemStatusLabels[statusOption]}
              </Link>
            );
          })}
        </nav>

        {reviewQueue.invoiceItems.length === 0 ? (
          <p className="p-6 text-sm text-slate-500" data-testid="empty-queue">
            No invoices
            {selectedStatus === null
              ? ""
              : ` with status “${invoiceItemStatusLabels[selectedStatus]}”`}
            .
          </p>
        ) : (
          <ul className="divide-y divide-slate-200" data-testid="queue-list">
            {reviewQueue.invoiceItems.map((queueItem) => (
              <li key={queueItem.invoiceItemId}>
                <Link
                  href={`/items/${queueItem.invoiceItemId}`}
                  className="grid gap-1 p-4 hover:bg-slate-50 sm:grid-cols-[1fr_auto] sm:items-center"
                  data-testid="queue-item"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {queueItem.sourcePreview || "(empty first line)"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {queueItem.submittedByDisplayName} · {formatTimestamp(queueItem.createdAt)}{" "}
                      UTC · #{queueItem.invoiceItemId.slice(0, 8)}
                    </p>
                  </div>
                  <span className="justify-self-start sm:justify-self-end">
                    <StatusBadge itemStatus={queueItem.itemStatus} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {totalPageCount > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-200 p-4 text-sm">
            <span>
              Page {pageNumber} of {totalPageCount}
            </span>
            <div className="flex gap-2">
              {pageNumber > 1 ? (
                <Link href={buildQueueHref(selectedStatus, pageNumber - 1)} className="underline">
                  Previous
                </Link>
              ) : null}
              {pageNumber < totalPageCount ? (
                <Link href={buildQueueHref(selectedStatus, pageNumber + 1)} className="underline">
                  Next
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
