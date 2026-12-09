# Intake & Review Desk

**Status:** Verified: fixture mode by automated tests; live mode by two real OpenRouter calls (2026-12-08).

**Feature detail / User journey:** A member pastes invoice text or uploads a .txt file. The server
stores the text as an immutable source and asks a model, through the live or fixture adapter, to
propose five fields, each with a verbatim excerpt. A reviewer in the same workspace compares the
proposal with the source. They correct and save values, then approve (only once the required
fields are valid) or reject with a reason. Approved records export as CSV per workspace.

**Implementation details:**
- DB: `supabase/migrations/*`. Tables: `workspaces`, `workspace_memberships`, `user_profiles`,
  `invoice_items`, `invoice_sources`, `extraction_attempts`, `reviewer_decisions`,
  `approved_invoice_records`, `audit_events`. Reads use read-only RLS. Writes go only through
  `submit_invoice_for_review`, `record_extraction_attempt` (service role),
  `save_reviewer_corrections` and `record_reviewer_decision`.
- API: `src/app/api/items/**`, `src/app/api/exports/approved-records`, `src/app/api/auth/*`.
- Modules: `access`, `intake`, `extraction`, `review`, `export`.
- Workflows: submit-and-extract, rerun, review view, queue, history.
- Integrations: `openrouter` (live), `fixture`.

**Acceptance criteria:**
- NS-501 proposes 12540 and a due date. HT-204 proposes 8800 and a null due date. NS-503 stays
  Needs review.
- Timeout or malformed output → AI failed, the source stays readable, and a retry adds an attempt.
- Approval is blocked until supplier, reference, currency and total are valid.
- A repeated decision returns the saved outcome with no second event. A different or stale
  decision → 409.
- Members and other workspaces are denied (403/404) on every list, detail, source, history,
  mutation and export.
- The outcome survives reload, and the approved row appears in the reviewer's CSV.
