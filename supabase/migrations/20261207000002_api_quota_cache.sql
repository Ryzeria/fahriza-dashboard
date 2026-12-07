-- Lapisan API eksternal: penghitung kuota per jendela waktu, cache respons, dan status kuota yang dilaporkan penyedia.
-- Semua jendela waktu dihitung dalam UTC karena kuota penyedia (Twelve Data, CoinGecko, dll.) di-reset pada UTC.

create table public.api_usage (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  service text not null,
  window_kind text not null check (window_kind in ('minute', 'hour', 'day', 'week', 'month')),
  window_start timestamptz not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, service, window_kind, window_start)
);

create table public.api_cache (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cache_key text not null,
  service text not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (user_id, cache_key)
);
create index api_cache_expires_idx on public.api_cache (expires_at);

create table public.api_quota_status (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  service text not null,
  reported_limit integer,
  reported_remaining integer,
  reset_at timestamptz,
  blocked_until timestamptz,
  last_error text,
  last_call_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, service)
);

do $$
declare t text;
begin
  foreach t in array array['api_usage', 'api_cache', 'api_quota_status'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end;
$$;

create or replace function public.api_window_start(p_kind text, p_at timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc(p_kind, p_at, 'UTC');
$$;

-- Mengecek semua batas sekaligus, lalu menambah pemakaian hanya jika semuanya masih cukup.
-- p_limits: [{"window":"minute","limit":8},{"window":"day","limit":800}]
create or replace function public.api_try_consume(p_service text, p_cost integer, p_limits jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_item jsonb;
  v_kind text;
  v_limit integer;
  v_start timestamptz;
  v_used integer;
  v_blocked timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_cost <= 0 then
    return jsonb_build_object('ok', true);
  end if;

  select blocked_until into v_blocked
  from public.api_quota_status
  where user_id = v_uid and service = p_service;
  if v_blocked is not null and v_blocked > now() then
    return jsonb_build_object('ok', false, 'window', 'provider', 'reset_at', v_blocked);
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_limits, '[]'::jsonb)) loop
    v_kind := v_item ->> 'window';
    v_limit := (v_item ->> 'limit')::integer;
    v_start := public.api_window_start(v_kind, now());
    select used into v_used
    from public.api_usage
    where user_id = v_uid and service = p_service and window_kind = v_kind and window_start = v_start;
    if coalesce(v_used, 0) + p_cost > v_limit then
      return jsonb_build_object(
        'ok', false,
        'window', v_kind,
        'limit', v_limit,
        'used', coalesce(v_used, 0),
        'reset_at', v_start + ('1 ' || v_kind)::interval
      );
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(coalesce(p_limits, '[]'::jsonb)) loop
    v_kind := v_item ->> 'window';
    insert into public.api_usage (user_id, service, window_kind, window_start, used)
    values (v_uid, p_service, v_kind, public.api_window_start(v_kind, now()), p_cost)
    on conflict (user_id, service, window_kind, window_start)
    do update set used = public.api_usage.used + excluded.used;
  end loop;

  insert into public.api_quota_status (user_id, service, last_call_at, updated_at)
  values (v_uid, p_service, now(), now())
  on conflict (user_id, service) do update set last_call_at = now(), updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.api_try_consume(text, integer, jsonb) from public, anon;
grant execute on function public.api_try_consume(text, integer, jsonb) to authenticated;
