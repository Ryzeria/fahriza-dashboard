-- Trading: pasar (IDX, AS, crypto), simbol alternatif, dan data harga harian hasil impor CSV sebagai cadangan.
alter table public.watchlist
  add column if not exists market text not null default 'us' check (market in ('idx', 'us', 'crypto')),
  add column if not exists alt_symbol text,
  add column if not exists notes text;

alter table public.paper_accounts
  add column if not exists market text not null default 'idx' check (market in ('idx', 'us', 'crypto'));

create table public.price_bars (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  watchlist_id uuid not null references public.watchlist (id) on delete cascade,
  bar_date date not null,
  open numeric(24, 8) not null,
  high numeric(24, 8) not null,
  low numeric(24, 8) not null,
  close numeric(24, 8) not null,
  volume numeric(28, 4),
  source text not null default 'csv',
  created_at timestamptz not null default now(),
  primary key (watchlist_id, bar_date)
);
create index price_bars_user_idx on public.price_bars (user_id, watchlist_id, bar_date);
alter table public.price_bars enable row level security;
create policy "owner_all" on public.price_bars for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create index if not exists paper_trades_account_idx on public.paper_trades (account_id, executed_at);
create index if not exists trade_journal_user_idx on public.trade_journal (user_id, entry_at);
