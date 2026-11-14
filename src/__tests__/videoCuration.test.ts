import {dayStats,guessKind,isLive,LIMITS,normalizeJudgement,parseIsoDuration,parseRss,placeDay,swapIn,videoDayKey,type Candidate,type Placement,type Verdict,type VideoKind,type WatchRow} from '../../supabase/functions/_shared/videoCuration';

const cand=(i:number,kind:VideoKind,o:Partial<Candidate>={}):Candidate=>({videoId:`${kind}${i}`,channelId:'c',kind,publishedAt:new Date(Date.UTC(2026,10,1,0,0,i)).toISOString(),verdict:null,score:0,...o});
const pl=(id:string,kind:VideoKind,slot:'today'|'review'='today'):Placement=>({videoId:id,kind,slot,reason:slot==='review'?'overflow':null,aiRank:null});

describe('videoDayKey',()=>{
 it('KST 04시에 날이 바뀐다',()=>{
  expect(videoDayKey(Date.parse('2026-11-14T18:59:59Z'))).toBe('2026-11-14'); // KST 03:59:59 11/15
  expect(videoDayKey(Date.parse('2026-11-14T19:00:00Z'))).toBe('2026-11-15'); // KST 04:00
 });
});

describe('parseRss',()=>{
 const xml=`<feed><title>ch</title><entry><id>yt:video:AAA</id><yt:videoId>AAA</yt:videoId><yt:channelId>UC1</yt:channelId><title>A &amp; B &lt;1&gt;</title><published>2026-11-14T10:00:00+00:00</published></entry>
<entry><yt:videoId>BBB</yt:videoId><yt:channelId>UC2</yt:channelId><title>it&#39;s &quot;x&quot;</title><published>2026-11-13T10:00:00+00:00</published></entry></feed>`;
 it('entry 두 개를 읽는다',()=>{
  expect(parseRss(xml)).toEqual([
   {videoId:'AAA',channelId:'UC1',title:'A & B <1>',publishedAt:'2026-11-14T10:00:00+00:00'},
   {videoId:'BBB',channelId:'UC2',title:'it\'s "x"',publishedAt:'2026-11-13T10:00:00+00:00'},
  ]);
 });
 it('엉뚱한 입력은 빈 배열',()=>{expect(parseRss('')).toEqual([]);expect(parseRss('<feed></feed>')).toEqual([]);});
});

describe('parseIsoDuration',()=>{
 it('변환',()=>{
  expect(parseIsoDuration('PT1H2M3S')).toBe(3723);
  expect(parseIsoDuration('P0D')).toBe(0);
  expect(parseIsoDuration('PT45S')).toBe(45);
  expect(parseIsoDuration('P1DT1S')).toBe(86401);
 });
 it('잘못된 값은 null',()=>{
  for(const v of ['abc','','P',null,undefined])expect(parseIsoDuration(v as string|null|undefined)).toBeNull();
 });
});

describe('isLive',()=>{
 const base={videoId:'x',durationS:100,liveBroadcastContent:'none',hasLiveDetails:false};
 it('3가지',()=>{
  expect(isLive(base)).toBe(false);
  expect(isLive({...base,liveBroadcastContent:'live'})).toBe(true);
  expect(isLive({...base,liveBroadcastContent:'upcoming'})).toBe(true);
  expect(isLive({...base,hasLiveDetails:true})).toBe(true);
 });
});

describe('guessKind',()=>{
 it('4가지',()=>{
  expect(guessKind(150,true)).toBe('shorts');
  expect(guessKind(150,false)).toBe('normal');
  expect(guessKind(50,null)).toBe('shorts');
  expect(guessKind(100,null)).toBe('normal');
  expect(guessKind(200,true)).toBe('normal');
  expect(guessKind(null,null)).toBe('normal');
 });
});

describe('placeDay',()=>{
 const many=[...Array(35)].map((_,i)=>cand(i,'normal')).concat([...Array(12)].map((_,i)=>cand(i,'shorts')));
 it('1단계: 최신순, 30/10 today, 나머지 overflow',()=>{
  const r=placeDay(many,{blocked:new Set(),useAi:false});
  const today=r.filter(p=>p.slot==='today');
  expect(today.filter(p=>p.kind==='normal')).toHaveLength(LIMITS.normal);
  expect(today.filter(p=>p.kind==='shorts')).toHaveLength(LIMITS.shorts);
  const rev=r.filter(p=>p.slot==='review');
  expect(rev).toHaveLength(5+2);
  expect(rev.every(p=>p.reason==='overflow'&&p.aiRank===null)).toBe(true);
  const n=today.filter(p=>p.kind==='normal');
  expect(n[0]).toMatchObject({videoId:'normal34',aiRank:1});
  expect(n[29].aiRank).toBe(30);
  expect(rev.map(p=>p.videoId)).toContain('normal0');
 });
 it('blocked 제외',()=>{
  const r=placeDay(many,{blocked:new Set(['normal34']),useAi:false});
  expect(r.find(p=>p.videoId==='normal34')).toBeUndefined();
 });
 it('AI: unfit 제외, aiFailed/unsure는 review, fit은 점수순',()=>{
  const v=(id:number,verdict:Verdict|null,score:number,o:Partial<Candidate>={})=>cand(id,'normal',{verdict,score,...o});
  const r=placeDay([v(1,'fit',50),v(2,'fit',90),v(3,'fit',50),v(4,'unsure',99),v(5,'unfit',99),v(6,null,0,{aiFailed:true})],{blocked:new Set(),useAi:true});
  expect(r.find(p=>p.videoId==='normal5')).toBeUndefined();
  expect(r.find(p=>p.videoId==='normal4')).toMatchObject({slot:'review',reason:'uncertain',aiRank:null});
  expect(r.find(p=>p.videoId==='normal6')).toMatchObject({slot:'review',reason:'ai_failed'});
  const t=r.filter(p=>p.slot==='today');
  expect(t.map(p=>p.videoId)).toEqual(['normal2','normal3','normal1']); // 동점은 최신순
  expect(t.map(p=>p.aiRank)).toEqual([1,2,3]);
 });
});

describe('swapIn',()=>{
 it('자리 있으면 끝에 추가',()=>{
  const r=swapIn([pl('a','normal')],pl('b','normal','review'),null);
  expect(r.toReview).toBeNull();
  expect(r.today.map(p=>p.videoId)).toEqual(['a','b']);
  expect(r.today[1]).toMatchObject({slot:'today',reason:null});
 });
 it('꽉 차면 교체',()=>{
  const today=[...Array(10)].map((_,i)=>pl(`s${i}`,'shorts'));
  const r=swapIn(today,pl('n','shorts','review'),'s3');
  expect(r.today[3].videoId).toBe('n');
  expect(r.today).toHaveLength(10);
  expect(r.toReview).toEqual({videoId:'s3',kind:'shorts',slot:'review',reason:'overflow',aiRank:null});
 });
 it('꽉 찼는데 outId 없거나 다른 kind면 예외',()=>{
  const today=[...Array(10)].map((_,i)=>pl(`s${i}`,'shorts')).concat([pl('n1','normal')]);
  const inc=pl('x','shorts','review');
  expect(()=>swapIn(today,inc,null)).toThrow('바꿀 영상을 골라 주세요.');
  expect(()=>swapIn(today,inc,'n1')).toThrow('바꿀 영상을 골라 주세요.');
 });
});

describe('dayStats',()=>{
 it('집계',()=>{
  const rows:WatchRow[]=[
   {videoId:'1',kind:'normal',status:'done',watchedS:100,category:'과학'},
   {videoId:'2',kind:'normal',status:'watching',watchedS:50,category:null},
   {videoId:'3',kind:'normal',status:'not_interested',watchedS:0,category:'과학'},
   {videoId:'4',kind:'normal',status:'done',watchedS:30,category:'과학'},
   {videoId:'5',kind:'shorts',status:'done',watchedS:20,category:'x'},
   {videoId:'6',kind:'shorts',status:'unwatched',watchedS:5,category:null},
  ];
  expect(dayStats(rows)).toEqual({normal:{done:2,total:3,watchedS:180},shorts:{done:1,watchedS:25},byCategory:{'과학':130,'기타':50}});
 });
});

describe('normalizeJudgement',()=>{
 it('정리',()=>{
  const r=normalizeJudgement({items:[
   {id:'a',verdict:'fit',score:150.7,category:' 과학 ',topic:' T ',summary:'S',relevance:'R'},
   {id:'b',verdict:'wow',score:-5,category:'x',topic:'',summary:'S',relevance:'R'},
   {id:'zzz',verdict:'fit',score:1,category:'x',topic:'t',summary:'s',relevance:'r'},
   {id:'c',verdict:'unfit',score:'oops',category:5,topic:'t'.repeat(400),summary:'s',relevance:null},
  ]},['a','b','c']);
  expect(Object.keys(r).sort()).toEqual(['a','b','c']);
  expect(r.a).toEqual({verdict:'fit',score:100,category:'과학',preview:{topic:'T',summary:'S',relevance:'R'}});
  expect(r.b).toMatchObject({verdict:'unsure',score:0,preview:null});
  expect(r.c.score).toBe(0);
  expect(r.c.preview?.topic).toHaveLength(300);
  expect(r.c.preview?.relevance).toBe('');
 });
 it('모양이 틀리면 {}',()=>{
  for(const v of [null,undefined,'x',5,{},{items:'no'},[]])expect(normalizeJudgement(v,['a'])).toEqual({});
 });
});
