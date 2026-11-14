// 오늘의 영상: 서버 표 7개와 예약 SQL 파일을 텍스트로 읽어 확인한다(적용은 하지 않는다).
import fs from 'fs';
import path from 'path';

const root=path.resolve(__dirname,'../..');
const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261115000100_today_videos.sql'),'utf8');
const cron=fs.readFileSync(path.join(root,'supabase/cron/video-curate.sql'),'utf8');
const TABLES=['video_channels','video_interests','videos','video_items','video_watch','video_summaries','video_runs'];

describe('today videos migration',()=>{
 it('표 7개를 만든다',()=>{
  for(const t of TABLES) expect(sql).toMatch(new RegExp(`create table public\\.${t}\\s*\\(`));
  expect((sql.match(/create table /g)||[]).length).toBe(7);
 });
 it('행 보안을 7개 모두 켠다',()=>{
  expect((sql.match(/enable row level security/g)||[]).length).toBe(7);
  for(const t of TABLES) expect(sql).toContain(`alter table public.${t} enable row level security`);
 });
 it('정책은 모두 auth.uid() = user_id',()=>{
  const policies=sql.match(/create policy[\s\S]*?;/g)||[];
  expect(policies.length).toBe(7);
  for(const p of policies){
   expect(p).toContain('for all');
   expect(p).toMatch(/using \(auth\.uid\(\) = user_id\)/);
   expect(p).toMatch(/with check \(auth\.uid\(\) = user_id\)/);
  }
 });
 it('user_id는 auth.users를 지우면 같이 지워진다',()=>{
  expect((sql.match(/user_id uuid (not null )?(primary key )?references auth\.users\(id\) on delete cascade/g)||[]).length).toBe(7);
 });
 it('색인 두 개',()=>{
  expect(sql).toMatch(/create index[^;]*on public\.video_items\s*\(user_id, day\)/);
  expect(sql).toMatch(/create index[^;]*on public\.video_items\s*\(user_id, slot\)/);
 });
 it('값 제약',()=>{
  expect(sql).toContain("slot in ('today','review')");
  expect(sql).toContain("verdict in ('fit','unsure','unfit')");
  expect(sql).toContain("status in ('unwatched','watching','done','not_interested')");
  expect(sql).toContain("status in ('running','done','failed')");
 });
});

describe('video-curate cron script',()=>{
 it('확장과 매일 19:00 UTC 예약',()=>{
  expect(cron).toContain('pg_cron');
  expect(cron).toContain('pg_net');
  expect(cron).toMatch(/'0 19 \* \* \*'/);
 });
 it('함수 주소는 자리표시자, 비밀은 vault에서 읽는다',()=>{
  expect(cron).toContain('https://<project-ref>.supabase.co/functions/v1/video-curate');
  expect(cron).toContain('적용 전에 채움');
  expect(cron).toContain("name = 'video_cron_secret'");
  expect(cron).toContain('x-video-cron');
  expect(cron).toContain('net.http_post');
 });
});
