-- Original submitted text. Made immutable by a trigger in a later migration.

-- The original text exactly as submitted. Immutable (see trigger below).
create table public.invoice_sources (
  invoice_item_id uuid primary key references public.invoice_items (id) on delete restrict,
  source_text text not null check (char_length(btrim(source_text)) > 0),
  source_character_count integer not null check (source_character_count > 0),
  source_byte_count integer not null check (source_byte_count > 0),
  source_sha256_hex text not null check (source_sha256_hex ~ '^[0-9a-f]{64}$'),
  original_file_name text,
  created_at timestamptz not null default now()
);
