-- BL-25 오류 기록 (대표님 결정 #26). 아직 db push 하지 않고, 앱의 보내기(SEND_ENABLED)도 꺼져 있다.
-- ★ push 조건(Sophie 리뷰): BL-01 · Supabase 가입 끄기가 먼저 끝나야 한다. 하루 100줄 상한은 계정당이라
--   가입이 열려 있으면 계정을 여러 개 만들어 우회할 수 있다. 그래서 허용 계정(error_reporters)만 넣을 수 있게 한다.
-- 켜는 순서: BL-01 · 가입 끄기 → Sophie 재확인 → 대표님 확인 → db push → error_reporters에 대표님 계정 한 줄(대시보드) → 앱 보내기 켜기(새 빌드).
-- 앱은 자기 줄을 넣기만 한다(select·update·delete 정책 없음). 읽기는 대시보드(관리자)에서만.
-- 보낼 때 insert 뒤 .select()를 쓰지 않는다(select 정책이 없어 실패한다, returning minimal).
-- 원문 금지: message는 오류 이름과 메시지 앞 200자뿐(숫자는 #, 따옴표 안 글자는 …로 줄인 것), 호출 경로·화면 글·기록 내용은 넣지 않는다.

-- 넣을 수 있는 계정. 대시보드에서만 줄을 넣는다. 앱은 자기 줄이 있는지만 볼 수 있다.
create table if not exists public.error_reporters (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.error_reporters enable row level security;
drop policy if exists "see own reporter row" on public.error_reporters;
create policy "see own reporter row" on public.error_reporters
  for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete, truncate on public.error_reporters from anon, authenticated;

-- flags 원소마다 스위치 이름 모양인지(영문으로 시작, 영문·숫자 41자 이하).
create or replace function public.error_flag_names_ok(flags text[]) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(bool_and(f ~ '^[a-zA-Z][a-zA-Z0-9]{0,40}$'), true) from unnest(flags) as f
$$;

create table if not exists public.error_events (
  id         bigserial primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at         timestamptz not null,
  created_at timestamptz not null default now(),
  build      int check (build is null or build > 0),
  area       text not null check (area ~ '^[a-zA-Z][a-zA-Z0-9_.:-]{0,60}$'),
  kind       text not null check (kind in ('render','handler','promise','unclean_exit')),
  message    text not null check (char_length(message) <= 200),
  flags      text[] not null default '{}' check (
               cardinality(flags) <= 20
               and char_length(array_to_string(flags, ',')) <= 600
               and public.error_flag_names_ok(flags))
);

alter table public.error_events enable row level security;
revoke select, update, delete, truncate on public.error_events from anon, authenticated;

drop policy if exists "insert own error events" on public.error_events;
create policy "insert own error events" on public.error_events
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.error_reporters r where r.user_id = auth.uid()));

-- 한 사람이 하루 100줄을 넘기면 거절한다. 동시에 보내도 넘치지 않게 계정마다 잠근다.
-- definer여야 한다: 앱 계정에는 select 정책이 없어서 invoker면 count가 늘 0이다.
create or replace function public.error_events_daily_cap() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if (select count(*) from public.error_events
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 100 then
    raise exception 'error_events daily cap';
  end if;
  return new;
end $$;

drop trigger if exists error_events_daily_cap on public.error_events;
create trigger error_events_daily_cap before insert on public.error_events
  for each row execute function public.error_events_daily_cap();

create index if not exists error_events_user_created on public.error_events (user_id, created_at desc);
