-- =====================================================================
-- Fahriza Dashboard: skema awal seluruh modul
-- Semua tabel memakai kolom user_id dan Row Level Security (RLS)
-- sehingga hanya pemilik data yang dapat membaca atau mengubahnya.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Fungsi utilitas
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Ping ringan untuk menjaga project Supabase gratis tetap aktif.
create or replace function public.ping()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now();
$$;
grant execute on function public.ping() to anon, authenticated;

-- ---------------------------------------------------------------------
-- Pengguna tunggal: tolak pembuatan akun kedua di tingkat database
-- ---------------------------------------------------------------------
create or replace function public.enforce_single_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'Pendaftaran akun baru dinonaktifkan: aplikasi ini hanya untuk satu pengguna.';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_single_user on auth.users;
create trigger enforce_single_user
  before insert on auth.users
  for each row execute function public.enforce_single_user();

-- ---------------------------------------------------------------------
-- Profil dan pengaturan
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_path text,
  birth_date date,
  sex text check (sex in ('male', 'female')),
  height_cm numeric(5, 1) check (height_cm > 0),
  activity_level text not null default 'sedentary'
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal_weight_kg numeric(5, 1),
  weekly_weight_change_kg numeric(4, 2) not null default 0,
  calorie_target_override integer,
  water_target_ml integer not null default 2500,
  timezone text not null default 'Asia/Jakarta',
  currency text not null default 'IDR',
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  energy_unit text not null default 'kcal' check (energy_unit in ('kcal', 'kj')),
  week_starts_on smallint not null default 1 check (week_starts_on between 0 and 6),
  pomodoro_work_min smallint not null default 25,
  pomodoro_break_min smallint not null default 5,
  email_reminders boolean not null default true,
  reminder_hours_before integer not null default 24,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Kunci API pihak ketiga yang diisi lewat halaman pengaturan.
-- Environment variable di server tetap diprioritaskan.
create table public.integration_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider text not null,
  api_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

-- ---------------------------------------------------------------------
-- Target jangka panjang
-- ---------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  description text,
  area text,
  status text not null default 'active' check (status in ('active', 'paused', 'achieved', 'dropped')),
  start_date date,
  target_date date,
  progress smallint not null default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Pekerjaan dan proyek
-- ---------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  name text not null,
  description text,
  color text not null default '#6366f1',
  status text not null default 'active' check (status in ('planning', 'active', 'on_hold', 'completed', 'archived')),
  start_date date,
  due_date date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.labels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  parent_id uuid references public.tasks (id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'done', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  start_date date,
  due_at timestamptz,
  completed_at timestamptz,
  estimate_minutes integer,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.task_labels (
  task_id uuid not null references public.tasks (id) on delete cascade,
  label_id uuid not null references public.labels (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (task_id, label_id)
);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  kind text not null default 'timer' check (kind in ('timer', 'pomodoro', 'manual')),
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Akademik S2
-- ---------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text,
  name text not null,
  lecturer text,
  semester text,
  credits smallint,
  room text,
  color text not null default '#0ea5e9',
  day_of_week smallint check (day_of_week between 0 and 6),
  start_time time,
  end_time time,
  start_date date,
  end_date date,
  final_grade text,
  final_score numeric(5, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  description text,
  kind text not null default 'assignment' check (kind in ('assignment', 'quiz', 'midterm', 'final', 'project', 'presentation', 'other')),
  due_at timestamptz,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'submitted', 'graded')),
  score numeric(6, 2),
  max_score numeric(6, 2) default 100,
  weight numeric(5, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Kalender
-- ---------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  description text,
  location text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,
  color text not null default '#6366f1',
  course_id uuid references public.courses (id) on delete cascade,
  recurrence text check (recurrence in ('daily', 'weekly', 'monthly')),
  recurrence_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at >= start_at)
);

-- ---------------------------------------------------------------------
-- Habit tracker
-- ---------------------------------------------------------------------
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  name text not null,
  description text,
  frequency text not null default 'daily' check (frequency in ('daily', 'weekly')),
  target_count smallint not null default 1 check (target_count > 0),
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  color text not null default '#10b981',
  icon text,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  log_date date not null,
  count smallint not null default 1 check (count >= 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

-- ---------------------------------------------------------------------
-- Research tracker
-- ---------------------------------------------------------------------
create table public.journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  issn text,
  eissn text,
  publisher text,
  scopus_indexed boolean,
  scopus_source_id text,
  scopus_coverage text,
  sjr_quartile text check (sjr_quartile in ('Q1', 'Q2', 'Q3', 'Q4')),
  sjr_score numeric(8, 3),
  sjr_year smallint,
  citescore numeric(8, 2),
  open_access boolean,
  in_doaj boolean,
  apc_required boolean,
  apc_amount numeric(12, 2),
  apc_currency text,
  subject_areas text[],
  homepage text,
  data_source text not null default 'manual' check (data_source in ('manual', 'api', 'csv_sjr', 'csv_scopus')),
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index journals_user_issn_idx on public.journals (user_id, issn) where issn is not null;

create table public.papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  journal_id uuid references public.journals (id) on delete set null,
  title text not null,
  field text,
  authors jsonb not null default '[]'::jsonb,
  status text not null default 'idea' check (status in (
    'idea', 'literature_review', 'data_processing', 'writing', 'internal_review',
    'submitted', 'under_review', 'revision', 'accepted', 'rejected', 'published'
  )),
  journal_name text,
  publisher text,
  issn text,
  quartile text check (quartile in ('Q1', 'Q2', 'Q3', 'Q4')),
  scopus_indexed boolean,
  open_access boolean,
  apc_required boolean,
  apc_amount numeric(12, 2),
  apc_currency text,
  start_date date,
  target_date date,
  submitted_at date,
  decision_at date,
  published_at date,
  doi text,
  manuscript_path text,
  citation_count integer,
  citations_checked_at timestamptz,
  notes text,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.paper_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  paper_id uuid not null references public.papers (id) on delete cascade,
  round smallint not null default 1,
  decision text check (decision in ('minor', 'major', 'reject_resubmit', 'accept', 'reject')),
  received_at date,
  due_at date,
  submitted_at date,
  reviewer_comments text,
  response_notes text,
  file_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Diet dan olahraga
-- ---------------------------------------------------------------------
create table public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  source text not null default 'custom' check (source in ('custom', 'off', 'usda')),
  external_id text,
  serving_size_g numeric(8, 2) not null default 100,
  serving_label text,
  kcal_per_100g numeric(8, 2) not null default 0,
  protein_per_100g numeric(8, 2) not null default 0,
  carbs_per_100g numeric(8, 2) not null default 0,
  fat_per_100g numeric(8, 2) not null default 0,
  fiber_per_100g numeric(8, 2),
  sugar_per_100g numeric(8, 2),
  sodium_mg_per_100g numeric(8, 2),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index foods_user_source_ext_idx on public.foods (user_id, source, external_id) where external_id is not null;

create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  food_id uuid references public.foods (id) on delete set null,
  log_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_name text not null,
  quantity_g numeric(8, 2) not null check (quantity_g > 0),
  kcal numeric(8, 2) not null default 0,
  protein_g numeric(8, 2) not null default 0,
  carbs_g numeric(8, 2) not null default 0,
  fat_g numeric(8, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  amount_ml integer not null check (amount_ml > 0),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  activity text not null,
  met numeric(5, 2) not null check (met > 0),
  duration_min numeric(6, 1) not null check (duration_min > 0),
  weight_kg numeric(5, 1) not null,
  kcal_burned numeric(8, 2) not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  weight_kg numeric(5, 2) not null check (weight_kg > 0),
  body_fat_pct numeric(4, 1),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- ---------------------------------------------------------------------
-- Trading
-- ---------------------------------------------------------------------
create table public.watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol text not null,
  name text,
  asset_type text not null check (asset_type in ('crypto', 'stock')),
  exchange text,
  provider text not null check (provider in ('binance', 'coingecko', 'twelvedata', 'alphavantage', 'finnhub', 'yahoo')),
  provider_symbol text not null,
  currency text not null default 'USD',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, provider_symbol)
);

create table public.market_cache (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cache_key text not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (user_id, cache_key)
);

create table public.paper_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  base_currency text not null default 'USD',
  starting_cash numeric(18, 2) not null check (starting_cash >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.paper_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid not null references public.paper_accounts (id) on delete cascade,
  watchlist_id uuid references public.watchlist (id) on delete set null,
  symbol text not null,
  side text not null check (side in ('buy', 'sell')),
  quantity numeric(24, 8) not null check (quantity > 0),
  price numeric(24, 8) not null check (price > 0),
  fee numeric(18, 8) not null default 0,
  executed_at timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trade_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol text not null,
  direction text not null check (direction in ('long', 'short')),
  strategy text,
  entry_at timestamptz,
  exit_at timestamptz,
  entry_price numeric(24, 8),
  exit_price numeric(24, 8),
  quantity numeric(24, 8),
  stop_loss numeric(24, 8),
  take_profit numeric(24, 8),
  fees numeric(18, 8) not null default 0,
  pnl numeric(18, 2),
  setup text,
  emotions text,
  lessons text,
  screenshot_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Keuangan pribadi
-- ---------------------------------------------------------------------
create table public.fin_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  kind text not null default 'bank' check (kind in ('cash', 'bank', 'ewallet', 'credit', 'investment', 'other')),
  currency text not null default 'IDR',
  opening_balance numeric(18, 2) not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.fin_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('income', 'expense')),
  color text not null default '#64748b',
  icon text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, name)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid references public.fin_accounts (id) on delete set null,
  category_id uuid references public.fin_categories (id) on delete set null,
  kind text not null check (kind in ('income', 'expense', 'transfer')),
  amount numeric(18, 2) not null check (amount > 0),
  occurred_on date not null,
  description text,
  transfer_account_id uuid references public.fin_accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null references public.fin_categories (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount numeric(18, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month)
);

-- ---------------------------------------------------------------------
-- Catatan, jurnal harian, daftar bacaan
-- ---------------------------------------------------------------------
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'note' check (kind in ('note', 'journal')),
  title text,
  content text not null default '',
  entry_date date,
  mood smallint check (mood between 1 and 5),
  tags text[] not null default '{}',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index notes_journal_date_idx on public.notes (user_id, entry_date) where kind = 'journal';

create table public.reading_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  author text,
  kind text not null default 'book' check (kind in ('book', 'article', 'paper', 'other')),
  url text,
  doi text,
  status text not null default 'to_read' check (status in ('to_read', 'reading', 'done', 'dropped')),
  rating smallint check (rating between 1 and 5),
  started_at date,
  finished_at date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Notifikasi dan pengingat
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  body text,
  link text,
  source_type text,
  source_id uuid,
  due_at timestamptz,
  emailed_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source_type, source_id, due_at)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Indeks
-- ---------------------------------------------------------------------
create index on public.projects (user_id, status);
create index on public.tasks (user_id, status, due_at);
create index on public.tasks (project_id);
create index on public.tasks (parent_id);
create index on public.time_entries (user_id, started_at);
create index on public.events (user_id, start_at);
create index on public.habit_logs (user_id, log_date);
create index on public.papers (user_id, status);
create index on public.paper_revisions (paper_id);
create index on public.course_assignments (user_id, due_at);
create index on public.meal_logs (user_id, log_date);
create index on public.water_logs (user_id, log_date);
create index on public.exercise_logs (user_id, log_date);
create index on public.body_weights (user_id, log_date);
create index on public.paper_trades (account_id, executed_at);
create index on public.transactions (user_id, occurred_on);
create index on public.notes (user_id, kind, entry_date);
create index on public.notifications (user_id, read_at, due_at);

-- Indeks untuk foreign key yang belum tercakup
create index on public.projects (goal_id);
create index on public.task_labels (label_id);
create index on public.task_labels (user_id);
create index on public.time_entries (task_id);
create index on public.time_entries (project_id);
create index on public.events (course_id);
create index on public.habits (goal_id);
create index on public.habit_logs (habit_id);
create index on public.papers (goal_id);
create index on public.papers (journal_id);
create index on public.paper_revisions (user_id);
create index on public.course_assignments (course_id);
create index on public.courses (user_id);
create index on public.meal_logs (food_id);
create index on public.paper_trades (user_id);
create index on public.paper_trades (watchlist_id);
create index on public.paper_accounts (user_id);
create index on public.trade_journal (user_id);
create index on public.transactions (account_id);
create index on public.transactions (category_id);
create index on public.transactions (transfer_account_id);
create index on public.budgets (category_id);
create index on public.goals (user_id);
create index on public.habits (user_id);
create index on public.foods (user_id);
create index on public.reading_items (user_id);
create index on public.push_subscriptions (user_id);
create index on public.fin_accounts (user_id);
create index on public.labels (user_id);

-- ---------------------------------------------------------------------
-- Trigger updated_at dan RLS untuk semua tabel
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'integration_keys', 'goals', 'projects', 'labels', 'tasks', 'time_entries',
    'courses', 'course_assignments', 'events', 'habits', 'habit_logs', 'journals', 'papers',
    'paper_revisions', 'foods', 'meal_logs', 'water_logs', 'exercise_logs', 'body_weights',
    'watchlist', 'paper_accounts', 'paper_trades', 'trade_journal', 'fin_accounts',
    'fin_categories', 'transactions', 'budgets', 'notes', 'reading_items', 'notifications',
    'push_subscriptions'
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;

  foreach t in array array[
    'integration_keys', 'goals', 'projects', 'labels', 'tasks', 'task_labels', 'time_entries',
    'courses', 'course_assignments', 'events', 'habits', 'habit_logs', 'journals', 'papers',
    'paper_revisions', 'foods', 'meal_logs', 'water_logs', 'exercise_logs', 'body_weights',
    'watchlist', 'market_cache', 'paper_accounts', 'paper_trades', 'trade_journal', 'fin_accounts',
    'fin_categories', 'transactions', 'budgets', 'notes', 'reading_items', 'notifications',
    'push_subscriptions'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end;
$$;

alter table public.profiles enable row level security;
create policy "owner_select" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "owner_update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "owner_insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------
-- Penyimpanan file (Supabase Storage): bucket privat per pengguna
-- Path file wajib diawali folder <user_id>/
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('manuscripts', 'manuscripts', false, 52428800),
  ('attachments', 'attachments', false, 20971520),
  ('backups', 'backups', false, 52428800)
on conflict (id) do nothing;

create policy "owner_read_files" on storage.objects for select to authenticated
  using (bucket_id in ('manuscripts', 'attachments', 'backups') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owner_insert_files" on storage.objects for insert to authenticated
  with check (bucket_id in ('manuscripts', 'attachments', 'backups') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owner_update_files" on storage.objects for update to authenticated
  using (bucket_id in ('manuscripts', 'attachments', 'backups') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owner_delete_files" on storage.objects for delete to authenticated
  using (bucket_id in ('manuscripts', 'attachments', 'backups') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Fungsi trigger tidak boleh dipanggil langsung lewat API
revoke execute on function public.enforce_single_user() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
