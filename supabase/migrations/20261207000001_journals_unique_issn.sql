-- Indeks unik penuh agar impor CSV jurnal bisa memakai upsert (ON CONFLICT)
drop index if exists public.journals_user_issn_idx;
alter table public.journals add constraint journals_user_issn_key unique (user_id, issn);
create index if not exists journals_user_eissn_idx on public.journals (user_id, eissn);
create index if not exists journals_title_idx on public.journals using gin (to_tsvector('simple', title));
alter table public.journals add column if not exists scopus_status text check (scopus_status in ('active', 'inactive', 'discontinued'));
alter table public.journals add column if not exists h_index integer;
alter table public.journals add column if not exists categories text;
