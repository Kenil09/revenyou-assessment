import { handleApiRequest } from "@/lib/http/route-handler";
import { requestIdHeaderName } from "@/lib/http/api-response";
import { assertActorIsWorkspaceReviewer } from "@/modules/access";
import { exportApprovedRecordsAsCsv } from "@/workflows/export-approved-records-as-csv";

import { authenticateApiRequest } from "../../_shared/authenticate-api-request";

/**
 * CSV of approved records in the reviewer's own workspace only. 403 for members.
 * There is no workspace parameter: the workspace always comes from the session.
 */
export const GET = handleApiRequest("exportApprovedRecords", async (incomingRequest, requestId) => {
  const { currentActor, workflowDependencies, applySessionCookiesToResponse } =
    await authenticateApiRequest(incomingRequest);
  assertActorIsWorkspaceReviewer(currentActor);

  const { csvDocument, exportedRecordCount } = await exportApprovedRecordsAsCsv(
    workflowDependencies,
    currentActor,
  );
  const workspaceFileLabel = currentActor.workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const exportDate = new Date().toISOString().slice(0, 10);

  return applySessionCookiesToResponse(
    new Response(csvDocument, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="approved-invoices-${workspaceFileLabel}-${exportDate}.csv"`,
        "cache-control": "no-store",
        "x-exported-record-count": String(exportedRecordCount),
        [requestIdHeaderName]: requestId,
      },
    }),
  );
});
