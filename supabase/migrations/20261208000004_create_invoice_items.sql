-- Invoice items: one per submission, carrying status and the optimistic-concurrency version.

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  submitted_by_user_id uuid not null references auth.users (id) on delete restrict,
  item_status public.invoice_item_status not null default 'submitted',
  -- Incremented on every state change; used for optimistic concurrency checks.
  item_version integer not null default 1 check (item_version > 0),
  -- Reviewer corrections saved before a decision. Never mixed into proposals.
  reviewer_draft_field_values jsonb,
  latest_extraction_attempt_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index invoice_items_workspace_status_created_index
  on public.invoice_items (workspace_id, item_status, created_at desc, id);

create index invoice_items_submitted_by_created_index
  on public.invoice_items (submitted_by_user_id, created_at desc, id);
