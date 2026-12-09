-- Append-only history of everything that happened to an item.

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  invoice_item_id uuid not null references public.invoice_items (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  -- Null when the system (not a person) produced the event.
  actor_user_id uuid references auth.users (id) on delete restrict,
  event_type public.audit_event_type not null,
  event_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);

create index audit_events_item_created_index
  on public.audit_events (invoice_item_id, created_at, id);
