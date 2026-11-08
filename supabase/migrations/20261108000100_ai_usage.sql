-- BL-22 (결정 #19): AI 서버 함수 사용 횟수·비용 집계. 기존 표는 건드리지 않는다.
-- 앱은 자기 줄을 읽기만 한다. 쓰기는 service_role만 부를 수 있는 함수 두 개로만 한다(concept-lab 예약 방식과 같다).
-- 상한 값은 "제안"이다. enforce=false인 동안은 세기만 하고 막지 않는다(대표님 확인 뒤 true로 바꾼다).

create table public.ai_limits (
  fn text primary key check (fn ~ '^[a-z0-9-]{2,40}$'),
  daily integer not null check (daily between 1 and 10000),
  enforce boolean not null default false,
  note text not null default '제안'
);
alter table public.ai_limits enable row level security;
revoke all on public.ai_limits from public, anon, authenticated;
grant select on public.ai_limits to authenticated, service_role;
create policy "signed in users read limits" on public.ai_limits for select to authenticated using (true);

insert into public.ai_limits (fn, daily, note) values
  ('speaking-coach', 100, '제안: 앱 화면의 하루 100회와 같게'),
  ('handwriting-study', 30, '제안'),
  ('transcribe', 30, '제안'),
  ('ai-helper', 50, '제안'),
  ('ai-report', 10, '제안'),
  ('concept-lab', 20, '제안: 자체 $5 예산은 그대로'),
  ('google-token-refresh', 500, '횟수만 셈(AI 아님, 비용 0)');

create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,                 -- KST 날짜
  fn text not null check (fn ~ '^[a-z0-9-]{2,40}$'),
  calls integer not null default 0 check (calls >= 0),
  tokens_in bigint not null default 0 check (tokens_in >= 0),
  tokens_out bigint not null default 0 check (tokens_out >= 0),
  cost_micros bigint not null default 0 check (cost_micros >= 0),  -- USD 백만분의 1, API 정가 환산(실제 청구 아님)
  updated_at timestamptz not null default now(),
  primary key (user_id, day, fn)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from public, anon, authenticated;
grant select on public.ai_usage to authenticated;
grant select, insert, update on public.ai_usage to service_role;
create policy "users read own ai usage" on public.ai_usage for select to authenticated using (auth.uid() = user_id);

-- 호출 한 번을 센다. enforce=true이고 오늘 횟수가 상한에 닿았으면 세지 않고 막는다.
create or replace function public.claim_ai_call(p_user uuid, p_fn text, p_day date)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare lim integer; enf boolean; used integer;
begin
  perform pg_advisory_xact_lock(hashtext('ai-usage:' || p_user::text || ':' || p_fn));
  select daily, enforce into lim, enf from public.ai_limits where fn = p_fn;
  select calls into used from public.ai_usage where user_id = p_user and day = p_day and fn = p_fn;
  used := coalesce(used, 0);
  if lim is not null and coalesce(enf, false) and used >= lim then
    return jsonb_build_object('allowed', false, 'used', used, 'limit', lim);
  end if;
  insert into public.ai_usage (user_id, day, fn, calls) values (p_user, p_day, p_fn, 1)
  on conflict (user_id, day, fn) do update set calls = public.ai_usage.calls + 1, updated_at = now();
  return jsonb_build_object('allowed', true, 'used', used + 1, 'limit', lim);
end $$;

-- 호출이 끝난 뒤 토큰과 비용을 더한다.
create or replace function public.record_ai_cost(p_user uuid, p_fn text, p_day date, p_in bigint, p_out bigint, p_micros bigint)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  insert into public.ai_usage (user_id, day, fn, tokens_in, tokens_out, cost_micros)
  values (p_user, p_day, p_fn, greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0), greatest(coalesce(p_micros, 0), 0))
  on conflict (user_id, day, fn) do update set
    tokens_in = public.ai_usage.tokens_in + excluded.tokens_in,
    tokens_out = public.ai_usage.tokens_out + excluded.tokens_out,
    cost_micros = public.ai_usage.cost_micros + excluded.cost_micros,
    updated_at = now();
end $$;

revoke execute on function public.claim_ai_call(uuid, text, date) from public, anon, authenticated;
revoke execute on function public.record_ai_cost(uuid, text, date, bigint, bigint, bigint) from public, anon, authenticated;
grant execute on function public.claim_ai_call(uuid, text, date) to service_role;
grant execute on function public.record_ai_cost(uuid, text, date, bigint, bigint, bigint) to service_role;
