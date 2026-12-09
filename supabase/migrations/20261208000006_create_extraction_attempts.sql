-- Append-only record of every extraction attempt (mode, outcome, error category, validated proposal).

create table public.extraction_attempts (
  id uuid primary key default gen_random_uuid(),
  invoice_item_id uuid not null references public.invoice_items (id) on delete restrict,
  extraction_mode public.extraction_mode not null,
  provider_name text not null,
  model_name text,
  attempt_outcome public.extraction_outcome not null,
  error_category public.extraction_error_category,
  -- Safe, user-facing description of the failure. Never a raw provider message.
  error_summary text,
  -- Validated proposal: per field value, evidence excerpt, evidence status and warnings.
  proposed_field_values jsonb,
  -- Truncated raw provider output kept for traceability of what the model returned.
  raw_provider_response_excerpt text,
  requested_by_user_id uuid references auth.users (id) on delete restrict,
  started_at timestamptz not null,
  completed_at timestamptz not null default now(),
  constraint extraction_attempt_outcome_is_consistent check (
    (attempt_outcome = 'succeeded' and proposed_field_values is not null and error_category is null)
    or (attempt_outcome = 'failed' and proposed_field_values is null and error_category is not null)
  )
);

create index extraction_attempts_item_completed_index
  on public.extraction_attempts (invoice_item_id, completed_at desc, id);

alter table public.invoice_items
  add constraint invoice_items_latest_extraction_attempt_fk
  foreign key (latest_extraction_attempt_id) references public.extraction_attempts (id)
  on delete restrict;
