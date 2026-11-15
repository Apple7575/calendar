import {candidateFromRow,countToday,dayStats,guessKind,hasInterests,isLive,judgePatches,judgePrompt,JUDGE_SCHEMA,LIMITS,normalizeJudgement,VIDEO_CATEGORIES,type InterestProfile,parseIsoDuration,parseRss,placeDay,swapIn,videoDayKey,type Candidate,type Placement,type Verdict,type VideoKind,type WatchRow} from '../../supabase/functions/_shared/videoCuration';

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
   {videoId:'7',kind:'normal',status:'watching',watchedS:7,category:''},
  ];
  expect(dayStats(rows)).toEqual({normal:{done:2,total:4,watchedS:187},shorts:{done:1,watchedS:25},byCategory:{'과학':130,'기타':57}});
 });
});

describe('normalizeJudgement',()=>{
 it('정리',()=>{
  const r=normalizeJudgement({items:[
   {id:'a',verdict:'fit',score:150.7,category:' 우주 / 과학 ',topic:' T ',summary:'S',relevance:'R'},
   {id:'b',verdict:'wow',score:-5,category:'x',topic:'',summary:'S',relevance:'R'},
   {id:'zzz',verdict:'fit',score:1,category:'x',topic:'t',summary:'s',relevance:'r'},
   {id:'c',verdict:'unfit',score:'oops',category:5,topic:'t'.repeat(400),summary:'s',relevance:null},
  ]},['a','b','c']);
  expect(Object.keys(r).sort()).toEqual(['a','b','c']);
  expect(r.a).toEqual({verdict:'fit',score:100,category:'우주 / 과학',preview:{topic:'T',summary:'S',relevance:'R'}});
  expect(r.b).toMatchObject({verdict:'unsure',score:0,preview:null,category:'기타'});
  expect(r.c.score).toBe(0);
  expect(r.c.category).toBe('기타');
  expect(r.c.preview?.topic).toHaveLength(300);
  expect(r.c.preview?.relevance).toBe('');
 });
 it('모양이 틀리면 {}',()=>{
  for(const v of [null,undefined,'x',5,{},{items:'no'},[]])expect(normalizeJudgement(v,['a'])).toEqual({});
 });
});

describe('judgePrompt',()=>{
 const p:InterestProfile={categories:['AI / 딥러닝'],likes:'강화학습',formats:'강의',excludes:'코인',extra:'20분 이상'};
 const item=(id:string,o:Partial<Parameters<typeof judgePrompt>[1][number]>={})=>({id,title:'제목'+id,description:'설명',channel:'채널',durationS:600,kind:'normal' as VideoKind,...o});
 it('system은 고정 원칙과 출력 모양을 말한다',()=>{
  const {system}=judgePrompt(p,[item('a')]);
  expect(system).toContain('사용자가 직접 적은 관심사만 기준으로 판단한다. 관심사를 넓히거나 추측하지 않는다. 제목·설명에 없는 내용은 쓰지 않는다. 판단이 어려우면 unsure.');
  for(const k of ['verdict','score','category','topic','summary','relevance','shorts'])expect(system).toContain(k);
  for(const c of VIDEO_CATEGORIES)expect(system).toContain(c);
  for(const k of ['관심 분야','좋아하는 주제','선호 형식','빼고 싶은 것','기타 조건'])expect(system).toContain(`'${k}'`);
 });
 it('user에는 관심사와 영상이 들어가고 설명은 1500자로 자른다',()=>{
  const {user}=judgePrompt(p,[item('a',{description:'가'.repeat(2000)}),item('b',{kind:'shorts',durationS:30})]);
  const j=JSON.parse(user);
  // 칸 이름은 설정 화면·system 문장과 같은 한국어 이름이다.
  expect(j.interests).toEqual({'관심 분야':['AI / 딥러닝'],'좋아하는 주제':'강화학습','선호 형식':'강의','빼고 싶은 것':'코인','기타 조건':'20분 이상'});
  expect(j.videos).toHaveLength(2);
  expect(j.videos[0]).toMatchObject({id:'a',title:'제목a',channel:'채널',durationS:600,kind:'normal'});
  expect(j.videos[0].description).toHaveLength(1500);
  expect(j.videos[1].kind).toBe('shorts');
 });
});

describe('JUDGE_SCHEMA',()=>{
 it('strict json_schema에 맞게 모든 칸이 required',()=>{
  const it=JUDGE_SCHEMA.schema.properties.items.items;
  expect(JUDGE_SCHEMA.schema.required).toEqual(['items']);
  expect([...it.required].sort()).toEqual(Object.keys(it.properties).sort());
  expect(it.additionalProperties).toBe(false);
  expect(it.properties.verdict.enum).toEqual(['fit','unsure','unfit']);
  expect(it.properties.category.enum).toEqual([...VIDEO_CATEGORIES]);
 });
});

describe('hasInterests',()=>{
 const empty:InterestProfile={categories:[],likes:'',formats:'',excludes:'',extra:''};
 it('카테고리나 글이 하나라도 있으면 true',()=>{
  expect(hasInterests(empty)).toBe(false);
  expect(hasInterests({...empty,likes:'   '})).toBe(false);
  expect(hasInterests(null)).toBe(false);
  expect(hasInterests({...empty,categories:['여행']})).toBe(true);
  expect(hasInterests({...empty,extra:'x'})).toBe(true);
 });
});

describe('judgePatches',()=>{
 const now='2026-11-15T00:00:00.000Z';
 const judged={
  a:{verdict:'fit' as Verdict,score:80,category:'여행',preview:{topic:'t',summary:'s',relevance:'r'}},
  s:{verdict:'fit' as Verdict,score:70,category:'여행',preview:{topic:'t',summary:'s',relevance:'r'}},
 };
 it('판정은 저장하고, 쇼츠 미리보기는 비우고, 답이 없으면 ai_error',()=>{
  const r=judgePatches(judged,[{id:'a',kind:'normal'},{id:'s',kind:'shorts'},{id:'m',kind:'normal'}],now,null);
  expect(r.a).toEqual({verdict:'fit',score:80,category:'여행',preview:{topic:'t',summary:'s',relevance:'r'},judged_at:now,ai_error:null});
  expect(r.s).toMatchObject({preview:null});
  expect(r.m).toEqual({ai_error:'missing'});
 });
 it('묶음이 실패하면 모두 ai_error',()=>{
  expect(judgePatches({},[{id:'a',kind:'normal'}],now,'budget')).toEqual({a:{ai_error:'budget'}});
  expect(judgePatches(judged,[{id:'a',kind:'normal'}],now,'http')).toEqual({a:{ai_error:'http'}});
 });
});

describe('candidateFromRow',()=>{
 const row={videoId:'v',channelId:'c',kind:'normal' as VideoKind,publishedAt:'2026-11-14T00:00:00Z',verdict:null,score:null,judgedAt:null,aiError:null};
 it('AI 없이는 그대로 후보',()=>{
  expect(candidateFromRow(row,false)).toEqual({videoId:'v',channelId:'c',kind:'normal',publishedAt:'2026-11-14T00:00:00Z',verdict:null,score:0,aiFailed:false});
 });
 it('AI로 고를 때 아직 판정 전이면 다음 실행까지 기다린다',()=>{
  expect(candidateFromRow(row,true)).toBeNull();
 });
 it('판정됐으면 점수와 판정, 실패했으면 aiFailed',()=>{
  expect(candidateFromRow({...row,verdict:'fit',score:90,judgedAt:'x'},true)).toMatchObject({verdict:'fit',score:90,aiFailed:false});
  expect(candidateFromRow({...row,aiError:'http'},true)).toMatchObject({aiFailed:true,verdict:null});
 });
});

describe('countToday',()=>{
 it('관심 없음 영상은 오늘 개수에서 뺀다',()=>{
  const rows=[{videoId:'a',kind:'normal' as VideoKind},{videoId:'b',kind:'normal' as VideoKind},{videoId:'s',kind:'shorts' as VideoKind},{videoId:'x',kind:'weird' as any}];
  expect(countToday(rows,new Set(['b']))).toEqual({normal:1,shorts:1});
 });
});
