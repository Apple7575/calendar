-- BL-25 원격 끄기 스위치 (대표님 결정 #26). 아직 db push 하지 않는다(대표님 확인 뒤).
-- 앱은 읽기만 한다. 바꾸는 것은 Supabase 대시보드(관리자)에서만: insert/update/delete 정책을 두지 않는다.
-- enabled=false인 줄만 의미가 있다(원격은 끄기만 한다). 줄이 없으면 앱의 기기 스위치대로다.
-- note에는 개인 내용을 쓰지 않는다(로그인한 계정은 모두 읽을 수 있다, Sophie 리뷰).
create table if not exists public.feature_flags (
  key        text primary key check (key ~ '^[a-zA-Z][a-zA-Z0-9]{0,40}$'),
  enabled    boolean not null default true,
  min_build  int check (min_build is null or min_build > 0),
  max_build  int check (max_build is null or max_build > 0),
  note       text check (note is null or char_length(note) <= 200),
  updated_at timestamptz not null default now()
);

alter table public.feature_flags enable row level security;

drop policy if exists "feature flags readable by signed-in users" on public.feature_flags;
create policy "feature flags readable by signed-in users" on public.feature_flags
  for select to authenticated using (true);

-- 기본 권한도 겹쳐 막는다(RLS로 이미 막혀 있지만, Sophie 리뷰 낮음3).
revoke insert, update, delete, truncate on public.feature_flags from anon, authenticated;
