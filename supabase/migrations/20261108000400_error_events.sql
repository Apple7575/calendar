-- BL-25 오류 기록 (대표님 결정 #26). 아직 db push 하지 않고, 앱의 보내기(SEND_ENABLED)도 꺼져 있다.
-- 켜는 순서: BL-01 · Supabase 가입 끄기 → Sophie 리뷰 → 대표님 확인 → db push → 앱 보내기 켜기(새 빌드).
-- 앱은 자기 줄을 넣기만 한다(select·update·delete 정책 없음). 읽기는 대시보드(관리자)에서만.
-- 원문 금지: message는 오류 이름과 메시지 앞 200자뿐, 호출 경로·화면 글·기록 내용은 넣지 않는다.
create table if not exists public.error_events (
  id         bigserial primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at         timestamptz not null,
  created_at timestamptz not null default now(),
  build      int check (build is null or build > 0),
  area       text not null check (area ~ '^[a-zA-Z][a-zA-Z0-9_.:-]{0,60}$'),
  kind       text not null check (kind in ('render','handler','promise','unclean_exit')),
  message    text not null check (char_length(message) <= 200),
  flags      text[] not null default '{}' check (cardinality(flags) <= 20)
);

alter table public.error_events enable row level security;

drop policy if exists "insert own error events" on public.error_events;
create policy "insert own error events" on public.error_events
  for insert to authenticated with check (user_id = auth.uid());

-- 한 사람이 하루 100줄을 넘기면 거절한다(가입이 열려 있을 때 줄을 쏟아붓는 것 막기, Sophie 확인 필요).
create or replace function public.error_events_daily_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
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
