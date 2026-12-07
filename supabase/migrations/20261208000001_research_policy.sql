-- Kebijakan untuk jurnal yang tidak terindeks Scopus: cukup diberi peringatan atau ditolak saat menyimpan paper.
alter table public.profiles
  add column if not exists non_scopus_policy text not null default 'warn' check (non_scopus_policy in ('warn', 'block'));

-- Pencarian jurnal lokal berdasarkan judul tanpa membedakan huruf besar/kecil.
create extension if not exists pg_trgm with schema extensions;
create index if not exists journals_title_trgm_idx on public.journals using gin (title extensions.gin_trgm_ops);
create index if not exists papers_user_status_idx on public.papers (user_id, status, sort_order);
create index if not exists paper_revisions_paper_idx on public.paper_revisions (paper_id, round);

-- Indeks judul berbasis tsvector diganti indeks trigram di atas.
drop index if exists public.journals_title_idx;
