-- ============================================================================
-- 🎣 전설의 심해 낚시 — 🔐 라이트 PIN / 핵 PIN 완전 분리 SQL (additive)
-- ----------------------------------------------------------------------------
-- · Supabase Dashboard > SQL Editor 에서 한 번 실행하면 돼요. (여러 번 실행해도 안전)
-- · 기존 fishing_admin_config 의 pin_hash 는 그대로 "라이트 PIN" 으로 쓰고,
--   hack_pin_hash 컬럼을 새로 추가해 "핵 PIN" 을 완전히 따로 저장·검증합니다.
-- · 처음 실행할 때(hack_pin_hash 가 비어 있을 때)만 라이트 PIN·핵 PIN 을 모두
--   기본값 1217 로 초기화하고 실패·잠금 기록을 지웁니다(시온님 확정: 기존 PIN 을
--   까먹어서 둘 다 1217 로 초기화 → 게임 안에서 따로 변경). 이미 hack_pin_hash 가
--   있으면 다시 실행해도 PIN 을 건드리지 않아요. 이후 게임 핵 패널의
--   「🔐 핵 PIN 변경」에서 핵 PIN 만 따로 바꿀 수 있어요.
-- · 라이트 PIN 으로는 핵 PIN 을 바꿀 수 없고(fishing_hack_set_pin 은 hack_pin_hash
--   만 검사), 핵 PIN 으로도 라이트 PIN 을 바꿀 수 없어요(fishing_admin_set_pin 은
--   pin_hash 만 검사).
-- · 전섭 발행(fishing_admin_publish)은 p_scope 로 라이트('light')/핵('hack')을
--   구분해 각각의 PIN 해시로만 검증합니다. p_scope 를 생략한 구버전 호출은
--   둘 중 하나의 PIN 이 맞으면 통과해요(하위 호환).
-- · 온결(ongyeol_*) 데이터와 기존 fishing_global_* 테이블은 전혀 건드리지 않아요.
-- ============================================================================

-- ─────────────────────────────────────────────────────────────
-- 0) 백업 — 마이그레이션 직전의 fishing_admin_config 행을 그대로 보관
--    (anon/authenticated 접근 불가 · 다시 실행해도 안전)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.fishing_admin_config_backup_20261229 as
  table public.fishing_admin_config;

alter table public.fishing_admin_config_backup_20261229 enable row level security;
revoke all on public.fishing_admin_config_backup_20261229 from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 1) 핵 PIN 전용 컬럼 추가
-- ─────────────────────────────────────────────────────────────
alter table public.fishing_admin_config add column if not exists hack_pin_hash text;
alter table public.fishing_admin_config add column if not exists hack_fail_count integer not null default 0;
alter table public.fishing_admin_config add column if not exists hack_locked_until timestamptz;
alter table public.fishing_admin_config add column if not exists hack_updated_at timestamptz;

-- ─────────────────────────────────────────────────────────────
-- 2) 최초 1회만: 라이트 PIN·핵 PIN 모두 1217 로 초기화 + 실패/잠금 기록 리셋
--    (hack_pin_hash 가 이미 있으면 다시 실행해도 PIN 을 건드리지 않음)
-- ─────────────────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from public.fishing_admin_config where id = 1 and hack_pin_hash is null) then
    update public.fishing_admin_config
       set pin_hash = extensions.crypt('1217', extensions.gen_salt('bf', 8)),
           hack_pin_hash = extensions.crypt('1217', extensions.gen_salt('bf', 8)),
           fail_count = 0,
           locked_until = null,
           hack_fail_count = 0,
           hack_locked_until = null,
           hack_updated_at = now(),
           updated_at = now()
     where id = 1;
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 3) 내부 PIN 검증 헬퍼 (직접 호출 금지)
--    · fishing__check_pin       : 라이트 PIN 전용 (기존 그대로)
--    · fishing__check_hack_pin  : 핵 PIN 전용 (별도 실패 카운터·60초 잠금)
--    · fishing__check_any_pin   : p_scope 생략 시 둘 중 하나 검증(하위 호환)
-- ─────────────────────────────────────────────────────────────
create or replace function public.fishing__check_pin(p_pin text)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  c public.fishing_admin_config%rowtype;
begin
  select * into c from public.fishing_admin_config where id = 1;
  if not found then return 'no_config'; end if;
  if c.locked_until is not null and c.locked_until > now() then return 'locked'; end if;
  if c.pin_hash = extensions.crypt(coalesce(p_pin, ''), c.pin_hash) then
    update public.fishing_admin_config
       set fail_count = 0, locked_until = null, updated_at = now()
     where id = 1;
    return null;
  end if;
  update public.fishing_admin_config
     set fail_count = c.fail_count + 1,
         locked_until = case when c.fail_count + 1 >= 5 then now() + interval '60 seconds' else c.locked_until end,
         updated_at = now()
   where id = 1;
  return 'bad_pin';
end;
$$;

create or replace function public.fishing__check_hack_pin(p_pin text)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  c public.fishing_admin_config%rowtype;
begin
  select * into c from public.fishing_admin_config where id = 1;
  if not found then return 'no_config'; end if;
  if c.hack_pin_hash is null then return 'no_hack_pin'; end if;
  if c.hack_locked_until is not null and c.hack_locked_until > now() then return 'locked'; end if;
  if c.hack_pin_hash = extensions.crypt(coalesce(p_pin, ''), c.hack_pin_hash) then
    update public.fishing_admin_config
       set hack_fail_count = 0, hack_locked_until = null, hack_updated_at = now()
     where id = 1;
    return null;
  end if;
  update public.fishing_admin_config
     set hack_fail_count = c.hack_fail_count + 1,
         hack_locked_until = case when c.hack_fail_count + 1 >= 5 then now() + interval '60 seconds' else c.hack_locked_until end,
         hack_updated_at = now()
   where id = 1;
  return 'bad_pin';
end;
$$;

create or replace function public.fishing__check_any_pin(p_pin text)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  c public.fishing_admin_config%rowtype;
  v_light_locked boolean;
  v_hack_locked boolean;
begin
  select * into c from public.fishing_admin_config where id = 1;
  if not found then return 'no_config'; end if;
  v_light_locked := c.locked_until is not null and c.locked_until > now();
  v_hack_locked := c.hack_locked_until is not null and c.hack_locked_until > now();
  if v_light_locked and v_hack_locked then return 'locked'; end if;
  if not v_light_locked and c.pin_hash = extensions.crypt(coalesce(p_pin, ''), c.pin_hash) then
    update public.fishing_admin_config
       set fail_count = 0, locked_until = null, updated_at = now()
     where id = 1;
    return null;
  end if;
  if not v_hack_locked and c.hack_pin_hash is not null and c.hack_pin_hash = extensions.crypt(coalesce(p_pin, ''), c.hack_pin_hash) then
    update public.fishing_admin_config
       set hack_fail_count = 0, hack_locked_until = null, hack_updated_at = now()
     where id = 1;
    return null;
  end if;
  update public.fishing_admin_config
     set fail_count = case when v_light_locked then fail_count else fail_count + 1 end,
         locked_until = case when v_light_locked then locked_until when fail_count + 1 >= 5 then now() + interval '60 seconds' else locked_until end,
         hack_fail_count = case when v_hack_locked then hack_fail_count else hack_fail_count + 1 end,
         hack_locked_until = case when v_hack_locked then hack_locked_until when hack_fail_count + 1 >= 5 then now() + interval '60 seconds' else hack_locked_until end,
         updated_at = now()
   where id = 1;
  return 'bad_pin';
end;
$$;

revoke all on function public.fishing__check_pin(text) from public, anon, authenticated;
revoke all on function public.fishing__check_hack_pin(text) from public, anon, authenticated;
revoke all on function public.fishing__check_any_pin(text) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4) 관리자 RPC
-- ─────────────────────────────────────────────────────────────
-- 4-1) 라이트 PIN 확인 (기존 호환 · boolean)
create or replace function public.fishing_admin_verify(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  return public.fishing__check_pin(p_pin) is null;
end;
$$;

-- 4-2) 핵 PIN 확인 (별도 카운터/잠금 · boolean)
create or replace function public.fishing_hack_verify(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  return public.fishing__check_hack_pin(p_pin) is null;
end;
$$;

-- 4-3) 라이트 PIN 변경 (라이트 PIN 으로만 변경 가능)
create or replace function public.fishing_admin_set_pin(p_old text, p_new text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_res text;
begin
  if p_new is null or p_new !~ '^\d{4,8}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_format');
  end if;
  v_res := public.fishing__check_pin(p_old);
  if v_res is not null then
    return jsonb_build_object('ok', false, 'error', v_res);
  end if;
  update public.fishing_admin_config
     set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 8)),
         fail_count = 0, locked_until = null, updated_at = now()
   where id = 1;
  return jsonb_build_object('ok', true);
end;
$$;

-- 4-4) 핵 PIN 변경 (핵 PIN 으로만 변경 가능 — 라이트 PIN 으로는 불가!)
create or replace function public.fishing_hack_set_pin(p_old text, p_new text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_res text;
begin
  if p_new is null or p_new !~ '^\d{4,8}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_format');
  end if;
  v_res := public.fishing__check_hack_pin(p_old);
  if v_res is not null then
    return jsonb_build_object('ok', false, 'error', v_res);
  end if;
  update public.fishing_admin_config
     set hack_pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 8)),
         hack_fail_count = 0, hack_locked_until = null, hack_updated_at = now()
   where id = 1;
  return jsonb_build_object('ok', true);
end;
$$;

-- 4-5) 전섭 이벤트 발행 (p_scope: 'light' = 라이트 PIN 전용 / 'hack' = 핵 PIN 전용 / 생략 = 둘 중 하나)
--      kind: abuse / allClear / notice / ticker / coinGift / spawn / bossRequest / rarity / bgm
drop function if exists public.fishing_admin_publish(text, text, jsonb, text);

create or replace function public.fishing_admin_publish(
  p_pin text,
  p_kind text,
  p_payload jsonb,
  p_sender text default null,
  p_scope text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_res text;
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_event_id text;
  v_sender text := left(coalesce(nullif(btrim(p_sender), ''), '어드민'), 24);
begin
  if p_scope = 'hack' then
    v_res := public.fishing__check_hack_pin(p_pin);
  elsif p_scope = 'light' then
    v_res := public.fishing__check_pin(p_pin);
  else
    v_res := public.fishing__check_any_pin(p_pin);
  end if;
  if v_res is not null then
    return jsonb_build_object('ok', false, 'error', v_res);
  end if;
  if p_kind is null or p_kind not in ('abuse','allClear','notice','ticker','coinGift','spawn','bossRequest','rarity','bgm') then
    return jsonb_build_object('ok', false, 'error', 'bad_kind');
  end if;
  if octet_length(v_payload::text) > 12000 then
    return jsonb_build_object('ok', false, 'error', 'payload_too_large');
  end if;

  v_event_id := coalesce(nullif(v_payload->>'eventId', ''), 'g_' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS') || '_' || substr(md5(random()::text), 1, 6));
  v_payload := jsonb_set(v_payload, '{eventId}', to_jsonb(v_event_id), true);
  v_payload := jsonb_set(v_payload, '{from}', to_jsonb(v_sender), true);

  -- 지속 상태(단일 행) 갱신
  if p_kind = 'abuse' then
    update public.fishing_global_state
       set abuse = coalesce(v_payload->'abuse', '{}'::jsonb), revision = revision + 1, updated_at = now()
     where id = 1;
  elsif p_kind = 'allClear' then
    update public.fishing_global_state
       set abuse = '{}'::jsonb, revision = revision + 1, updated_at = now()
     where id = 1;
  elsif p_kind = 'ticker' then
    update public.fishing_global_state
       set ticker = coalesce(v_payload->'ticker', '{"enabled":false,"text":""}'::jsonb), revision = revision + 1, updated_at = now()
     where id = 1;
  elsif p_kind = 'rarity' then
    update public.fishing_global_state
       set rarity = v_payload->'rarity', revision = revision + 1, updated_at = now()
     where id = 1;
  elsif p_kind = 'bgm' then
    update public.fishing_global_state
       set bgm = coalesce(v_payload->'bgm', '{"on":false}'::jsonb), revision = revision + 1, updated_at = now()
     where id = 1;
  end if;

  insert into public.fishing_global_events (event_id, kind, payload, sender)
  values (v_event_id, p_kind, v_payload, v_sender);

  return jsonb_build_object('ok', true, 'eventId', v_event_id);
end;
$$;

revoke all on function public.fishing_admin_verify(text) from public;
revoke all on function public.fishing_hack_verify(text) from public;
revoke all on function public.fishing_admin_set_pin(text, text) from public;
revoke all on function public.fishing_hack_set_pin(text, text) from public;
revoke all on function public.fishing_admin_publish(text, text, jsonb, text, text) from public;
grant execute on function public.fishing_admin_verify(text) to anon, authenticated;
grant execute on function public.fishing_hack_verify(text) to anon, authenticated;
grant execute on function public.fishing_admin_set_pin(text, text) to anon, authenticated;
grant execute on function public.fishing_hack_set_pin(text, text) to anon, authenticated;
grant execute on function public.fishing_admin_publish(text, text, jsonb, text, text) to anon, authenticated;

-- PostgREST 스키마 캐시 새로고침
notify pgrst, 'reload schema';

-- ─────────────────────────────────────────────────────────────
-- 5) 적용 결과 한눈에 확인 (컬럼·함수 목록 · 해시는 노출하지 않음)
-- ─────────────────────────────────────────────────────────────
select jsonb_pretty(jsonb_build_object(
  'cols', (select jsonb_agg(column_name order by ordinal_position)
             from information_schema.columns
            where table_schema = 'public' and table_name = 'fishing_admin_config'),
  'hack_hash_set', (select (hack_pin_hash is not null) from public.fishing_admin_config where id = 1),
  'fail', (select jsonb_build_object('fail_count', fail_count, 'locked_until', locked_until,
                                     'hack_fail_count', hack_fail_count, 'hack_locked_until', hack_locked_until)
             from public.fishing_admin_config where id = 1),
  'funcs', (select jsonb_agg(proname || '(' || pg_get_function_identity_arguments(oid) || ')' order by proname)
              from pg_proc
             where pronamespace = 'public'::regnamespace
               and proname like 'fishing_%' and proname not like 'fishing_market_%')
)) as pin_split_state;
