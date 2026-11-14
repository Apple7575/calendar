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
