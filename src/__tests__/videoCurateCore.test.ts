import fs from 'fs';
import path from 'path';
import {enabledChannelIds,onEnabledChannels,judgeTimeoutMs,metaHasTime,runView,JUDGE_MIN_MS,JUDGE_TIMEOUT_MS,META_BUDGET_MS,RUN_BUDGET_MS,RUN_STALE_MS,YOUTUBE_SCOPE_ERROR} from '../../supabase/functions/_shared/videoCuration';
import {freshEntries,LIMITS,planRun,type Candidate,type ChannelRow,type RssEntry,type VideoKind} from '../../supabase/functions/_shared/videoCuration';
import {accessTokenFrom,isInvalidGrant} from '../../supabase/functions/_shared/googleAccess';

const entry=(videoId:string,channelId:string,publishedAt:string):RssEntry=>({videoId,channelId,title:videoId,publishedAt});
const cand=(i:number,kind:VideoKind):Candidate=>({videoId:`${kind}${i}`,channelId:'c',kind,publishedAt:new Date(Date.UTC(2026,10,1,0,0,i)).toISOString(),verdict:null,score:0});

describe('freshEntries',()=>{
 const channels:ChannelRow[]=[
  {channelId:'UC1',registeredAt:'2026-11-10T00:00:00Z',enabled:true},
  {channelId:'UC2',registeredAt:'2026-11-01T00:00:00Z',enabled:false},
 ];
 it('켜진 채널의 등록 뒤 영상만, 이미 아는 영상은 뺀다',()=>{
  const entries=[
   entry('new','UC1','2026-11-12T00:00:00+00:00'),
   entry('old','UC1','2026-11-09T23:59:59+00:00'),
   entry('same','UC1','2026-11-10T09:00:00+09:00'),
   entry('known','UC1','2026-11-13T00:00:00Z'),
   entry('off','UC2','2026-11-13T00:00:00Z'),
   entry('stranger','UC9','2026-11-13T00:00:00Z'),
  ];
  expect(freshEntries(entries,channels,new Set(['known'])).map(e=>e.videoId)).toEqual(['new','same']);
 });
 it('같은 영상이 두 번 와도 한 번만',()=>{
  const e=entry('dup','UC1','2026-11-12T00:00:00Z');
  expect(freshEntries([e,e],channels,new Set())).toEqual([e]);
 });
 it('날짜를 못 읽으면 뺀다',()=>{
  expect(freshEntries([entry('bad','UC1','yesterday')],channels,new Set())).toEqual([]);
 });
});

describe('planRun',()=>{
 it('이미 오늘 목록에 있는 개수만큼 오늘 자리를 줄이고 나머지는 overflow',()=>{
  const cands=[cand(1,'normal'),cand(2,'normal'),cand(3,'normal'),cand(1,'shorts')];
  const out=planRun(cands,{blocked:new Set(),useAi:false,todayCount:{normal:LIMITS.normal-2,shorts:0}});
  const today=out.filter(p=>p.slot==='today');
  expect(today.map(p=>p.videoId)).toEqual(['normal3','normal2','shorts1']);
  expect(today.find(p=>p.videoId==='normal3')!.aiRank).toBe(LIMITS.normal-1);
  expect(out.find(p=>p.videoId==='normal1')).toEqual({videoId:'normal1',kind:'normal',slot:'review',reason:'overflow',aiRank:null});
 });
 it('오늘이 꽉 찼으면 모두 review',()=>{
  const out=planRun([cand(1,'shorts')],{blocked:new Set(),useAi:false,todayCount:{normal:0,shorts:LIMITS.shorts}});
  expect(out).toEqual([{videoId:'shorts1',kind:'shorts',slot:'review',reason:'overflow',aiRank:null}]);
 });
 it('관심 없음은 뺀다',()=>{
  expect(planRun([cand(1,'normal')],{blocked:new Set(['normal1']),useAi:false,todayCount:{normal:0,shorts:0}})).toEqual([]);
 });
});

describe('googleAccess 응답 읽기',()=>{
 it('성공이면 access token',()=>{
  expect(accessTokenFrom({httpOk:true,body:{access_token:'tok',expires_in:3599}})).toBe('tok');
 });
 it('실패·빈 토큰은 null',()=>{
  expect(accessTokenFrom({httpOk:false,body:{error:'invalid_grant'}})).toBeNull();
  expect(accessTokenFrom({httpOk:true,body:{}})).toBeNull();
  expect(accessTokenFrom({httpOk:true,body:{access_token:''}})).toBeNull();
 });
 it('invalid_grant 구별',()=>{
  expect(isInvalidGrant({httpOk:false,body:{error:'invalid_grant'}})).toBe(true);
  expect(isInvalidGrant({httpOk:false,body:{error:'invalid_client'}})).toBe(false);
  expect(isInvalidGrant({httpOk:true,body:{error:'invalid_grant'}})).toBe(false);
 });
});

// ── 결산(Task 10) ────────────────────────────────────────
import {watchRowsFor,prevDayKey,canFinishDay,briefingPrompt,BRIEFING_SCHEMA,normalizeBriefing,dayStats} from '../../supabase/functions/_shared/videoCuration';

describe('watchRowsFor',()=>{
 it('그날 today 항목에 시청 기록과 카테고리를 붙인다. 기록이 없으면 안 본 것, 영상 줄이 없으면 카테고리 null',()=>{
  const rows=watchRowsFor(
   [{videoId:'a',kind:'normal'},{videoId:'b',kind:'normal'},{videoId:'s',kind:'shorts'}],
   [{videoId:'a',category:'여행'},{videoId:'s',category:''}],
   [{videoId:'a',status:'done',watchedS:600},{videoId:'s',status:'watching',watchedS:30},{videoId:'zz',status:'done',watchedS:9}],
  );
  expect(rows).toEqual([
   {videoId:'a',kind:'normal',status:'done',watchedS:600,category:'여행'},
   {videoId:'b',kind:'normal',status:'unwatched',watchedS:0,category:null},
   {videoId:'s',kind:'shorts',status:'watching',watchedS:30,category:''},
  ]);
  expect(dayStats(rows)).toEqual({normal:{done:1,total:2,watchedS:600},shorts:{done:0,watchedS:30},byCategory:{'여행':600,'기타':0}});
 });
 it('이상한 시청 시간은 0',()=>{
  expect(watchRowsFor([{videoId:'a',kind:'normal'}],[],[{videoId:'a',status:'done',watchedS:-5 as any}])[0].watchedS).toBe(0);
  expect(watchRowsFor([{videoId:'a',kind:'normal'}],[],[{videoId:'a',status:'done',watchedS:null as any}])[0].watchedS).toBe(0);
 });
});

describe('prevDayKey / canFinishDay',()=>{
 it('하루 전 날짜(달·해 넘김 포함)',()=>{
  expect(prevDayKey('2026-11-15')).toBe('2026-11-14');
  expect(prevDayKey('2026-03-01')).toBe('2026-02-28');
  expect(prevDayKey('2027-01-01')).toBe('2026-12-31');
 });
 it('마치기는 오늘이나 지난 날짜만, 형식이 맞아야 한다',()=>{
  expect(canFinishDay('2026-11-15','2026-11-15')).toBe(true);
  expect(canFinishDay('2026-11-01','2026-11-15')).toBe(true);
  expect(canFinishDay('2026-11-16','2026-11-15')).toBe(false);
  expect(canFinishDay('2026-13-01','2026-11-15')).toBe(false);
  expect(canFinishDay('2026-11-1','2026-11-15')).toBe(false);
  expect(canFinishDay(20261115,'2026-11-15')).toBe(false);
  expect(canFinishDay(undefined,'2026-11-15')).toBe(false);
 });
});

describe('briefingPrompt',()=>{
 const stats={normal:{done:2,total:5,watchedS:3900},shorts:{done:3,watchedS:120},byCategory:{'AI / 딥러닝':3000,'여행':900}};
 it('본 시간이 있으면 통계와 본 영상 제목(최대 10개)을 넘긴다',()=>{
  const p=briefingPrompt(stats,Array.from({length:12},(_,i)=>`제목${i}`))!;
  expect(p.system).toContain('한 문장');
  expect(p.system).toContain('요');
  const u=JSON.parse(p.user);
  expect(u.normal).toEqual({done:2,total:5,watchedMinutes:65});
  expect(u.shorts).toEqual({done:3,watchedMinutes:2});
  expect(u.categoryMinutes).toEqual({'AI / 딥러닝':50,'여행':15});
  expect(u.doneTitles).toHaveLength(10);
 });
 it('아무것도 안 봤으면 AI를 부르지 않는다(null)',()=>{
  expect(briefingPrompt({normal:{done:0,total:3,watchedS:0},shorts:{done:0,watchedS:0},byCategory:{}},[])).toBeNull();
 });
 it('schema는 briefing 하나',()=>{
  expect(BRIEFING_SCHEMA.schema.required).toEqual(['briefing']);
  expect(BRIEFING_SCHEMA.schema.additionalProperties).toBe(false);
 });
});

describe('normalizeBriefing',()=>{
 it('문자열을 다듬고 200자로 자른다. 비었거나 모양이 틀리면 null',()=>{
  expect(normalizeBriefing({briefing:'  오늘은 AI 영상을 많이 봤어요.  '})).toBe('오늘은 AI 영상을 많이 봤어요.');
  expect(normalizeBriefing({briefing:'가'.repeat(300)})).toHaveLength(200);
  expect(normalizeBriefing({briefing:'   '})).toBeNull();
  expect(normalizeBriefing({briefing:5})).toBeNull();
  expect(normalizeBriefing(null)).toBeNull();
  expect(normalizeBriefing('x')).toBeNull();
 });
});

describe('켜진 채널만',()=>{
 const set=enabledChannelIds([{channelId:'on',enabled:true},{channelId:'off',enabled:false}]);
 it('켜진 채널 id만 모은다',()=>{expect([...set]).toEqual(['on']);});
 it('꺼진 채널의 영상은 판정·목록에서 뺀다',()=>{
  const rows=[{video_id:'a',channel_id:'on'},{video_id:'b',channel_id:'off'},{video_id:'c',channel_id:'gone'}];
  expect(onEnabledChannels(rows,set).map(r=>r.video_id)).toEqual(['a']);
 });
});

describe('실행 시간',()=>{
 it('판정은 남은 시간 안에서만, 모자라면 null(다음 실행)',()=>{
  expect(judgeTimeoutMs(0)).toBe(Math.min(JUDGE_TIMEOUT_MS,RUN_BUDGET_MS));
  expect(judgeTimeoutMs(RUN_BUDGET_MS-30000)).toBe(30000);
  expect(judgeTimeoutMs(RUN_BUDGET_MS-JUDGE_MIN_MS+1)).toBeNull();
  expect(judgeTimeoutMs(RUN_BUDGET_MS+1000)).toBeNull();
  expect(RUN_BUDGET_MS).toBeLessThanOrEqual(90000);
 });
 it('확인 묶음은 META_BUDGET_MS 전에만 시작',()=>{
  expect(metaHasTime(0)).toBe(true);
  expect(metaHasTime(META_BUDGET_MS)).toBe(false);
 });
});

describe('runView',()=>{
 const now=Date.parse('2026-11-15T10:00:00Z');
 it('10분 넘은 running은 실패(stale), 아니면 그대로',()=>{
  expect(runView({status:'running',started_at:new Date(now-RUN_STALE_MS-1).toISOString()},now)).toEqual({status:'failed',error:'stale'});
  expect(runView({status:'running',started_at:new Date(now-60000).toISOString()},now)).toEqual({status:'running',error:null});
  expect(runView({status:'running',started_at:null},now)).toEqual({status:'running',error:null});
  expect(runView({status:'failed',error:YOUTUBE_SCOPE_ERROR},now)).toEqual({status:'failed',error:'youtube_scope'});
  expect(runView({status:'done',error:null,started_at:new Date(now-RUN_STALE_MS*3).toISOString()},now)).toEqual({status:'done',error:null});
 });
});

describe('video-curate 함수 원문 확인',()=>{
 const src=fs.readFileSync(path.resolve(__dirname,'../../supabase/functions/video-curate/index.ts'),'utf8');
 const body=(name:string)=>{const i=src.indexOf(`async function ${name}(`);const end=/\r?\n\}\r?\n/.exec(src.slice(i));return src.slice(i,i+(end?end.index:src.length));};
 it('판정과 목록 넣기는 켜진 채널만 본다',()=>{
  for(const f of ['judgeVideos','buildDay']){
   expect(body(f)).toContain('enabledChannels(admin, userId)');
   expect(body(f)).toContain('.in("channel_id", [...enabled])');
   expect(body(f)).toContain('onEnabledChannels(');
  }
 });
 it('판정·확인은 실행 시간 안에서만, 시작 때 started_at을 쓴다',()=>{
  expect(body('judgeVideos')).toContain('judgeTimeoutMs(elapsed(clock))');
  expect(body('checkMeta')).toContain('metaHasTime(elapsed(clock))');
  expect(body('setRun')).toContain('started_at');
 });
 it('403은 youtube_scope 실패로 남긴다',()=>{
  expect(body('checkMeta')).toContain('res.status === 403');
  expect(body('runForUser')).toContain('scopeError ? "failed" : "done"');
 });
 it('JWT 확인 없이 배포해도 비밀·사용자 JWT가 없으면 401',()=>{
  expect(src).toContain('--no-verify-jwt');
  expect((src.match(/json\(\{ error: "unauthorized" \}, 401\)/g)||[]).length).toBe(2);
  expect(body('jwtUser')).toContain('if (!jwt) return null;');
  expect(body('jwtUser')).toContain('admin.auth.getUser(jwt)');
 });
});

test('video checks use YOUTUBE_API_KEY first; only without it a lost Google token is recorded as youtube_scope (11/19)',()=>{
 const src=require('fs').readFileSync(require('path').join(__dirname,'../../supabase/functions/video-curate/index.ts'),'utf8') as string;
 expect(src).toContain('Deno.env.get("YOUTUBE_API_KEY")');
 expect(src).toContain('"&key=" + encodeURIComponent(apiKey)');
 const at=src.indexOf('token = await accessTokenFor(admin, userId);');
 expect(src.slice(at-200,at)).toContain('if (!apiKey)');
 expect(src.slice(at,at+500)).toContain('throw new Error(YOUTUBE_SCOPE_ERROR)');
 expect(src).not.toContain('return; // google_not_linked');
});
