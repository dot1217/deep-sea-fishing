-- ============================================================================
-- 🎣 전설의 심해 낚시 v3.7 — 🟢 실시간 동접자(fishing_presence) SQL
-- ----------------------------------------------------------------------------
-- · Supabase Dashboard > SQL Editor 에서 한 번만 실행하면 돼요. (여러 번 실행해도 안전)
-- · 온결(Ongyeol) 테이블과는 완전히 분리된 fishing_* 전용 객체만 새로 만듭니다.
--   기존 fishing_global_state / fishing_admin_config / PIN·레이드·거래소 데이터는 건드리지 않아요.
-- · 게임 클라이언트(anon key)는 20초마다 자기 탭의 행을 upsert 하고,
--   핵(☢) 패널은 최근 60초 안에 last_seen 이 갱신된 고유 client_id 를 세어 동접자를 표시합니다.
-- ============================================================================

create table if not exists public.fishing_presence (
  client_id  text primary key,
  name       text not null default '',
  page       text not null default 'game',
  last_seen  timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists fishing_presence_last_seen_idx
  on public.fishing_presence (last_seen desc);

alter table public.fishing_presence enable row level security;

revoke all on public.fishing_presence from anon, authenticated;
grant select, insert, update, delete on public.fishing_presence to anon, authenticated;

drop policy if exists fishing_presence_all on public.fishing_presence;
create policy fishing_presence_all
  on public.fishing_presence for all
  to anon, authenticated
  using (true)
  with check (true);

-- 10분 이상 지난 하트비트 행 정리 (핵 패널이 5분마다 한 번 호출 · 실패해도 무해)
create or replace function public.fishing_presence_cleanup()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  delete from public.fishing_presence where last_seen < now() - interval '10 minutes';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.fishing_presence_cleanup() from public;
grant execute on function public.fishing_presence_cleanup() to anon, authenticated;

-- Realtime 변경 구독(선택 · 이미 발행이 있으면 추가)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'fishing_presence') then
    alter publication supabase_realtime add table public.fishing_presence;
  end if;
exception when others then null;
end $$;
