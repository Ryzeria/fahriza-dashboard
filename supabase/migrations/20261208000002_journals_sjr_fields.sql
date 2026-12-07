-- Kolom tambahan dari file SCImago Journal Rank (SJR) agar data jurnal lokal menjadi sumber utama.
alter table public.journals
  add column if not exists sjr_source_id text,
  add column if not exists sjr_rank integer,
  add column if not exists source_type text,
  add column if not exists country text,
  add column if not exists region text,
  add column if not exists sjr_coverage text,
  add column if not exists areas text,
  add column if not exists oa_diamond boolean;

create index if not exists journals_user_quartile_idx on public.journals (user_id, sjr_quartile);
create index if not exists journals_user_country_idx on public.journals (user_id, country);
