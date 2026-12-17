-- Run once in Supabase: SQL Editor > New query > Run
alter table public.products add column if not exists rack text
  check (rack in ('hoodie', 'jacket', 'shirt', 'none'));
notify pgrst, 'reload schema';
