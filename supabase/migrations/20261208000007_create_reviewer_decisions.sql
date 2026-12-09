-- At most one final decision per item.

-- At most one decision per item: the unique constraint is the final guard against
-- duplicate decisions, even if two requests race.
create table public.reviewer_decisions (
  id uuid primary key default gen_random_uuid(),
  invoice_item_id uuid not null unique references public.invoice_items (id) on delete restrict,
  decision public.reviewer_decision_kind not null,
  rejection_reason text,
  -- The extraction attempt whose proposal was on screen; null for a manual review.
  reviewed_extraction_attempt_id uuid references public.extraction_attempts (id) on delete restrict,
  proposal_snapshot jsonb,
  -- Fields the reviewer changed: { field: { proposed_value, final_value } }.
  reviewer_corrections jsonb not null default '{}'::jsonb,
  final_field_values jsonb,
  decided_by_user_id uuid not null references auth.users (id) on delete restrict,
  decided_at timestamptz not null default now(),
  constraint rejection_requires_reason check (
    decision <> 'rejected' or char_length(btrim(coalesce(rejection_reason, ''))) > 0
  ),
  constraint approval_requires_final_values check (
    decision <> 'approved' or final_field_values is not null
  )
);
