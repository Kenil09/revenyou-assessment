import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { ProposalFieldList } from "@/components/review/proposal-field-list";
import { ReviewerActionPanel } from "@/components/review/reviewer-action-panel";
import { SavedDecisionPanel } from "@/components/review/saved-decision-panel";
import { SourceTextPanel } from "@/components/review/source-text-panel";
import {
  AuditHistoryPanel,
  ExtractionAttemptsPanel,
} from "@/components/review/item-history-panels";
import { StatusBadge } from "@/components/status-badge";
import { ApplicationError } from "@/lib/errors/application-error";
import {
  emptyDraftInvoiceFields,
  extractProposedValues,
  invoiceFieldNames,
} from "@/shared/invoice-fields";
import { getItemReviewView } from "@/workflows/get-item-review-view";

import { mapItemReviewViewToResponse } from "../../api/items/[invoiceItemId]/map-item-review-view";
import { loadPageActor } from "../../_shared/load-page-actor";

export default async function ItemReviewPage({ params }: PageProps<"/items/[invoiceItemId]">) {
  const { invoiceItemId } = await params;
  if (!z.uuid().safeParse(invoiceItemId).success) {
    notFound();
  }
  const { currentActor, userDatabaseClient } = await loadPageActor();

  let itemReviewView;
  try {
    itemReviewView = mapItemReviewViewToResponse(
      await getItemReviewView({ userDatabaseClient }, currentActor, invoiceItemId),
    );
  } catch (loadError) {
    if (loadError instanceof ApplicationError && loadError.errorCode === "ITEM_NOT_FOUND") {
      notFound();
    }
    throw loadError;
  }

  const { invoiceItem, currentProposal, savedDecision, viewerCapabilities } = itemReviewView;
  const verifiedEvidenceExcerpts =
    currentProposal === null
      ? []
      : invoiceFieldNames
          .map((invoiceFieldName) => currentProposal.storedProposal[invoiceFieldName])
          .filter((proposedField) => proposedField.evidence_status === "verified")
          .map((proposedField) => proposedField.evidence_excerpt ?? "");

  // Name the invoice by its reference once one is known (approved value first, then
  // the AI proposal); otherwise fall back to the short id.
  const invoiceReference =
    savedDecision?.approvedRecord?.invoiceReference ??
    currentProposal?.storedProposal.invoice_reference.proposed_value ??
    null;
  const shortInvoiceId = invoiceItem.invoiceItemId.slice(0, 8);

  // The reviewer form remounts (and re-fills) only when a new extraction attempt
  // arrives; saving corrections keeps the form and its feedback message in place.
  const latestExtractionAttemptId =
    itemReviewView.extractionAttempts[0]?.extractionAttemptId ?? "no-attempt";

  const initialValuesSource =
    invoiceItem.reviewerDraftFieldValues !== null
      ? "draft"
      : currentProposal !== null
        ? "proposal"
        : "empty";
  const initialFieldValues =
    invoiceItem.reviewerDraftFieldValues ??
    (currentProposal === null
      ? emptyDraftInvoiceFields
      : extractProposedValues(currentProposal.storedProposal));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/" className="text-sm text-slate-600 underline">
            ← Back to queue
          </Link>
          <h1 className="mt-1 text-xl font-semibold" data-testid="invoice-heading">
            Invoice {invoiceReference ?? `#${shortInvoiceId}`}
            {invoiceReference === null ? null : (
              <span className="ml-2 font-mono text-sm font-normal text-slate-500">
                #{shortInvoiceId}
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-500">
            Submitted by {invoiceItem.submittedByDisplayName} · version {invoiceItem.itemVersion}
          </p>
        </div>
        <StatusBadge itemStatus={invoiceItem.itemStatus} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SourceTextPanel
          sourceText={itemReviewView.source.sourceText}
          verifiedEvidenceExcerpts={verifiedEvidenceExcerpts}
          originalFileName={itemReviewView.source.originalFileName}
          sourceSha256Hex={itemReviewView.source.sourceSha256Hex}
        />

        <div className="space-y-4">
          {savedDecision === null ? null : <SavedDecisionPanel savedDecision={savedDecision} />}

          <section
            className="rounded-lg border border-slate-200 bg-white shadow-sm"
            aria-labelledby="proposal-heading"
            data-testid="proposal-panel"
          >
            <div className="border-b border-slate-200 p-4">
              <h2 id="proposal-heading" className="font-semibold">
                AI proposal{" "}
                <span className="text-xs font-normal text-slate-500">(not a decision)</span>
              </h2>
              <p className="text-xs text-slate-500">
                Validated on the server. Evidence excerpts must appear verbatim in the source.
              </p>
            </div>
            <div className="px-4">
              {currentProposal === null ? (
                <p className="py-4 text-sm text-slate-600" data-testid="no-proposal">
                  {invoiceItem.itemStatus === "ai_failed"
                    ? "Extraction failed, so there is no proposal. See the attempts below."
                    : savedDecision?.proposalSnapshot == null
                      ? "No proposal yet."
                      : "The latest attempt has no proposal."}
                </p>
              ) : (
                <ProposalFieldList storedProposal={currentProposal.storedProposal} />
              )}
            </div>
          </section>

          {viewerCapabilities.canCorrectAndDecide ? (
            <ReviewerActionPanel
              key={latestExtractionAttemptId}
              invoiceItemId={invoiceItem.invoiceItemId}
              itemVersion={invoiceItem.itemVersion}
              initialFieldValues={initialFieldValues}
              initialValuesSource={initialValuesSource}
              isAiFailed={invoiceItem.itemStatus === "ai_failed"}
              isExtractionInProgress={invoiceItem.itemStatus === "submitted"}
            />
          ) : savedDecision === null ? (
            <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
              A reviewer in your workspace will check this invoice. You can follow its status here.
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ExtractionAttemptsPanel
          extractionAttempts={itemReviewView.extractionAttempts}
          currentAttemptId={currentProposal?.extractionAttemptId ?? null}
        />
        <AuditHistoryPanel auditEvents={itemReviewView.auditEvents} />
      </div>
    </div>
  );
}
