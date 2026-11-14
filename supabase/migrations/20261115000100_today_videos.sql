-- 오늘의 영상: 사용자별 채널·관심사·영상·오늘 목록·시청 기록·요약·실행 기록 표 7개.
-- 모두 자기 줄만 보고 쓴다(행 보안). 서버 함수는 service_role로 접근한다. 기존 표는 건드리지 않는다.

create table public.video_channels (
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_id text,
  title text not null,
  thumb text,
  registered_at timestamptz not null default now(),
  enabled boolean not null default true,
  primary key (user_id, channel_id)
);
alter table public.video_channels enable row level security;
create policy "own video channels" on public.video_channels for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.video_interests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  categories text[] not null default '{}',
  likes text not null default '',
  formats text not null default '',
  excludes text not null default '',
  extra text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.video_interests enable row level security;
create policy "own video interests" on public.video_interests for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.videos (
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text,
  channel_id text not null,
  title text not null,
  description text not null default '',
  thumb text,
  published_at timestamptz not null,
  duration_s int,
  kind text check (kind in ('normal','shorts')),
  live boolean not null default false,
  verdict text check (verdict in ('fit','unsure','unfit')),
  score int,
  category text,
  preview jsonb,
  ai_error text,
  checked_at timestamptz,
  judged_at timestamptz,
  primary key (user_id, video_id)
);
alter table public.videos enable row level security;
create policy "own videos" on public.videos for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.video_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text,
  day date not null,
  kind text not null,
  slot text not null check (slot in ('today','review')),
  reason text check (reason in ('uncertain','overflow','ai_failed')),
  ai_rank int,
  user_rank int,
  primary key (user_id, video_id)
);
alter table public.video_items enable row level security;
create policy "own video items" on public.video_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index video_items_user_day_idx on public.video_items (user_id, day);
create index video_items_user_slot_idx on public.video_items (user_id, slot);

create table public.video_watch (
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text,
  status text not null default 'unwatched' check (status in ('unwatched','watching','done','not_interested')),
  position_s int not null default 0,
  watched_s int not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
alter table public.video_watch enable row level security;
create policy "own video watch" on public.video_watch for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.video_summaries (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date,
  stats jsonb not null,
  briefing text,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (user_id, day)
);
alter table public.video_summaries enable row level security;
create policy "own video summaries" on public.video_summaries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.video_runs (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date,
  status text not null check (status in ('running','done','failed')),
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  primary key (user_id, day)
);
alter table public.video_runs enable row level security;
create policy "own video runs" on public.video_runs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
