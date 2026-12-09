-- Approved business records, kept separate from AI proposals; the source of the CSV export.

-- Approved records are the exported business data, separate from AI proposals.
create table public.approved_invoice_records (
  invoice_item_id uuid primary key references public.invoice_items (id) on delete restrict,
  reviewer_decision_id uuid not null unique references public.reviewer_decisions (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  supplier_name text not null check (char_length(btrim(supplier_name)) > 0),
  invoice_reference text not null check (char_length(btrim(invoice_reference)) > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  total_payable_minor_units bigint not null check (total_payable_minor_units >= 0),
  due_date date,
  approved_by_user_id uuid not null references auth.users (id) on delete restrict,
  approved_at timestamptz not null default now()
);

create index approved_invoice_records_workspace_approved_index
  on public.approved_invoice_records (workspace_id, approved_at, invoice_item_id);
