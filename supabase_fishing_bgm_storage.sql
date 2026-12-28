-- ============================================================================
-- 🎣 전설의 심해 낚시 v3.1 — 🎵 BGM 파일 업로드용 Storage 버킷/정책
-- ----------------------------------------------------------------------------
-- · Supabase Dashboard > SQL Editor 에서 한 번만 실행하면 돼요. (여러 번 실행해도 안전)
-- · 온결(Ongyeol)의 bgm 버킷과 완전히 분리된 낚시 전용 공개 버킷 `fishing-bgm` 만 만듭니다.
-- · 최대 30MB(30 * 1024 * 1024), 공개 읽기 + anon/authenticated 업로드(INSERT) 허용.
-- · 기존 fishing_* 테이블·RPC·온결 데이터는 전혀 건드리지 않아요.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fishing-bgm', 'fishing-bgm', true, 31457280, null)
on conflict (id) do update
  set public = true,
      file_size_limit = 31457280,
      allowed_mime_types = null;

-- 누구나 읽기 (공개 버킷 URL 재생용)
drop policy if exists "fishing_bgm_public_read" on storage.objects;
create policy "fishing_bgm_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'fishing-bgm');

-- 관리자 패널에서 고른 음악 파일 업로드 (anon key로 INSERT 허용 · 이 버킷 전용)
drop policy if exists "fishing_bgm_anon_upload" on storage.objects;
create policy "fishing_bgm_anon_upload"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'fishing-bgm');

-- 완료! 이제 관리자 패널(라이트 🎵 BGM / ☢ 핵 🎵 BGM)에서 내 기기 음악 파일을 골라
-- fishing-bgm 버킷에 올리고, 그 공개 URL로 전섭에 바로 재생할 수 있어요.
