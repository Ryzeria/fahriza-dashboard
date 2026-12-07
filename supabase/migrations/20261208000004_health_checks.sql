-- Hasil cek darah mandiri (glukometer / alat pribadi): gula darah, kolesterol total, asam urat dalam mg/dL.
create table public.health_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_at timestamptz not null,
  kind text not null check (kind in ('glucose', 'cholesterol', 'uric_acid')),
  glucose_context text check (glucose_context in ('fasting', 'random', 'post_meal_2h')),
  value_mg_dl numeric(6, 1) not null check (value_mg_dl > 0 and value_mg_dl < 2000),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint health_checks_glucose_context check ((kind = 'glucose') = (glucose_context is not null))
);
create index health_checks_user_idx on public.health_checks (user_id, kind, measured_at);
alter table public.health_checks enable row level security;
create policy "owner_all" on public.health_checks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create trigger health_checks_updated_at before update on public.health_checks
  for each row execute function public.set_updated_at();
