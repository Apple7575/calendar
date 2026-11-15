type Row=Record<string,any>;
const mockDb:Record<string,Row[]>={};
const mockCalls:{table:string;op:string;payload?:any;opts?:any;filters:any[]}[]=[];
let mockFail=false,mockFailTimes=0;
jest.mock('../lib/supabase',()=>{
 const make=(table:string)=>{
  const st:{op:string;payload?:any;opts?:any;filters:any[];order?:any;lim?:number}={op:'select',filters:[]};
  const run=()=>{
   mockCalls.push({table,op:st.op,payload:st.payload,opts:st.opts,filters:st.filters});
   if(st.op!=='select'&&(mockFail||(mockFailTimes>0&&(mockFailTimes--,true))))return {data:null,error:{message:'offline'}};
   let rows=(mockDb[table]??[]).filter(r=>st.filters.every(([k,f,v]:any)=>f==='eq'?r[k]===v:f==='in'?v.includes(r[k]):f==='lt'?r[k]<v:f==='lte'?r[k]<=v:f==='is'?(r[k]??null)===v:true));
   if(st.op==='select'){
    if(st.order)rows=[...rows].sort((a,b)=>(a[st.order.c]<b[st.order.c]?-1:1)*(st.order.asc?1:-1));
    if(st.lim)rows=rows.slice(0,st.lim);
    return {data:rows,error:null};
   }
   if(st.op==='insert')(mockDb[table]??=[]).push(...([] as any[]).concat(st.payload));
   if(st.op==='update')rows.forEach(r=>Object.assign(r,st.payload));
   return {data:null,error:null};
  };
  const q:any={
   select:()=>q,eq:(k:string,v:any)=>(st.filters.push([k,'eq',v]),q),in:(k:string,v:any)=>(st.filters.push([k,'in',v]),q),
   lt:(k:string,v:any)=>(st.filters.push([k,'lt',v]),q),lte:(k:string,v:any)=>(st.filters.push([k,'lte',v]),q),is:(k:string,v:any)=>(st.filters.push([k,'is',v]),q),
   order:(c:string,o:any)=>(st.order={c,asc:o?.ascending!==false},q),limit:(n:number)=>(st.lim=n,q),
   upsert:(p:any,o:any)=>(st.op='upsert',st.payload=p,st.opts=o,q),insert:(p:any)=>(st.op='insert',st.payload=p,q),update:(p:any)=>(st.op='update',st.payload=p,q),
   maybeSingle:()=>Promise.resolve((()=>{const r=run();return {data:(r.data as any[]|null)?.[0]??null,error:r.error};})()),
   then:(res:any,rej:any)=>Promise.resolve(run()).then(res,rej),
  };
  return q;
 };
 return {supabase:{from:(t:string)=>make(t),auth:{getUser:jest.fn(async()=>({data:{user:{id:'u1'}}}))},functions:{invoke:jest.fn(async()=>({data:null,error:null}))}}};
});
jest.mock('../lib/googleTokens',()=>({getAccessToken:jest.fn(async()=>'tok')}));
const mockStore:Record<string,string>={};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:jest.fn(async(k:string)=>mockStore[k]??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore[k]=v}),removeItem:jest.fn(async(k:string)=>{delete mockStore[k]})}}));
import {supabase} from '../lib/supabase';
import {mergeWatchPatch,loadToday,saveWatch,moveToToday,fetchSubscriptions,flushWatchQueue,reorder,runCurate,finishDay,saveChannel,loadReview,loadArchive,loadVideo,loadSummary,loadUnseenSummary,markSummarySeen} from '../lib/videos/videoApi';

const vid=(id:string,extra:Row={})=>({user_id:'u1',video_id:id,channel_id:'c1',title:'T'+id,thumb:null,duration_s:60,kind:'normal',category:'',preview:null,...extra});
const item=(id:string,extra:Row={})=>({user_id:'u1',video_id:id,day:'2026-11-15',kind:'normal',slot:'today',reason:null,ai_rank:1,user_rank:null,...extra});
beforeEach(()=>{
 for(const k of Object.keys(mockDb))delete mockDb[k];
 for(const k of Object.keys(mockStore))delete mockStore[k];
 mockCalls.length=0;mockFail=false;mockFailTimes=0;
 mockDb.video_channels=[{user_id:'u1',channel_id:'c1',title:'Chan',thumb:null,enabled:true,registered_at:'x'}];
});

it('loadToday sorts by user_rank then ai_rank, drops not_interested, maps fields',async()=>{
 mockDb.videos=[vid('a'),vid('b'),vid('c'),vid('d')];
 mockDb.video_items=[item('a',{ai_rank:1}),item('b',{ai_rank:2,user_rank:0.5}),item('c',{ai_rank:3}),item('d',{ai_rank:4})];
 mockDb.video_watch=[{user_id:'u1',video_id:'c',status:'not_interested',position_s:0,watched_s:0},{user_id:'u1',video_id:'a',status:'watching',position_s:5,watched_s:7}];
 mockDb.video_runs=[{user_id:'u1',day:'2026-11-15',status:'done',error:null}];
 const r=await loadToday('2026-11-15');
 expect(r.normal.map(v=>v.videoId)).toEqual(['b','a','d']);
 expect(r.normal[1]).toMatchObject({channelTitle:'Chan',status:'watching',positionS:5,watchedS:7,category:null,slot:'today'});
 expect(r.normal[0].status).toBe('unwatched');
 expect(r.run).toEqual({status:'done',error:null});
});
it('loadToday splits shorts and returns null run',async()=>{
 mockDb.videos=[vid('s',{kind:'shorts'})];mockDb.video_items=[item('s',{kind:'shorts'})];
 const r=await loadToday('2026-11-15');
 expect(r.shorts.map(v=>v.videoId)).toEqual(['s']);expect(r.normal).toEqual([]);expect(r.run).toBeNull();
});
it('loadReview returns review-slot cards with reasons',async()=>{
 mockDb.videos=[vid('r')];mockDb.video_items=[item('r',{slot:'review',reason:'overflow'})];
 const r=await loadReview();
 expect(r[0]).toMatchObject({videoId:'r',slot:'review',reason:'overflow'});
});
it('loadArchive groups past days into done and missed with the summary',async()=>{
 mockDb.videos=[vid('a'),vid('b'),vid('c')];
 mockDb.video_items=[item('a',{day:'2026-11-14'}),item('b',{day:'2026-11-14'}),item('c',{day:'2026-11-15'})];
 mockDb.video_watch=[{user_id:'u1',video_id:'a',status:'done',position_s:0,watched_s:9}];
 mockDb.video_summaries=[{user_id:'u1',day:'2026-11-14',stats:{normal:{done:1,total:2,watchedS:9},shorts:{done:0,watchedS:0},byCategory:{}},briefing:'hi',seen_at:null}];
 const r=await loadArchive('2026-11-15');
 expect(r).toHaveLength(1);
 expect(r[0].day).toBe('2026-11-14');
 expect(r[0].done.map(v=>v.videoId)).toEqual(['a']);
 expect(r[0].missed.map(v=>v.videoId)).toEqual(['b']);
 expect(r[0].summary).toMatchObject({day:'2026-11-14',briefing:'hi',seenAt:null});
});
it('saveWatch upserts with user_id and completed_at when done',async()=>{
 await saveWatch('a',{status:'done',watchedS:30});
 const c=mockCalls.find(x=>x.op==='upsert')!;
 expect(c.table).toBe('video_watch');
 expect(c.payload).toMatchObject({user_id:'u1',video_id:'a',status:'done',watched_s:30});
 expect(typeof c.payload.completed_at).toBe('string');
 expect(c.opts).toEqual({onConflict:'user_id,video_id'});
 await saveWatch('b',{positionS:9});
 const d=mockCalls.filter(x=>x.op==='upsert')[1];
 expect(d.payload.completed_at).toBeUndefined();expect(d.payload.status).toBeUndefined();
});
it('saveWatch queues on failure and flush retries',async()=>{
 mockFail=true;
 await expect(saveWatch('a',{positionS:4})).resolves.toBeUndefined();
 expect(JSON.parse(mockStore.videoWatchQueue)).toHaveLength(1);
 await flushWatchQueue();
 expect(JSON.parse(mockStore.videoWatchQueue)).toHaveLength(1);
 mockFail=false;
 mockCalls.length=0;
 await flushWatchQueue();
 expect(mockStore.videoWatchQueue==null||JSON.parse(mockStore.videoWatchQueue).length===0).toBe(true);
 expect(mockCalls.filter(x=>x.op==='upsert')).toHaveLength(1);
});
const upserts=()=>mockCalls.filter(x=>x.op==='upsert'&&x.table==='video_watch').map(x=>x.payload);
const queue=()=>mockStore.videoWatchQueue==null?[]:JSON.parse(mockStore.videoWatchQueue);
it('a queued watching save is sent before a later done, so done is the last write',async()=>{
 mockFail=true;
 await saveWatch('a',{status:'watching',positionS:100,watchedS:100});
 expect(queue()).toHaveLength(1);
 mockFail=false;mockCalls.length=0;
 await saveWatch('a',{status:'done',positionS:590,watchedS:590});
 await flushWatchQueue();
 expect(upserts().map(p=>[p.status,p.position_s])).toEqual([['watching',100],['done',590]]);
 expect(queue()).toEqual([]);
});
it('offline: watching then done stay in order and the flush ends on done',async()=>{
 mockFail=true;
 await saveWatch('a',{status:'watching',positionS:100});
 await saveWatch('a',{status:'done',positionS:590});
 expect(queue().map((e:any)=>e.patch.status)).toEqual(['watching','done']);
 mockFail=false;mockCalls.length=0;
 await flushWatchQueue();
 expect(upserts().map(p=>p.status)).toEqual(['watching','done']);
 expect(queue()).toEqual([]);
});
it('the flush drops a queued watching when the server already has done or not_interested',async()=>{
 for(const status of ['done','not_interested']){
  mockCalls.length=0;
  mockDb.video_watch=[{user_id:'u1',video_id:'a',status,position_s:590,watched_s:590}];
  mockStore.videoWatchQueue=JSON.stringify([{videoId:'a',patch:{status:'watching',positionS:3}}]);
  await flushWatchQueue();
  expect(upserts()).toEqual([]);
  expect(queue()).toEqual([]);
 }
});
it('a direct write that succeeds takes in and drops the queued saves of the same video, keeping done',async()=>{
 mockStore.videoWatchQueue=JSON.stringify([{videoId:'a',patch:{status:'done',positionS:590}},{videoId:'b',patch:{positionS:7}}]);
 mockFailTimes=2; // 밀린 두 개는 이번 flush에서도 실패, 바로 쓰기는 성공
 await saveWatch('a',{status:'watching',positionS:30,watchedS:40});
 expect(upserts()[upserts().length-1]).toMatchObject({video_id:'a',status:'done',position_s:30,watched_s:40});
 expect(queue().map((e:any)=>e.videoId)).toEqual(['b']);
});
it('mergeWatchPatch: later values win, but watching never replaces done or not_interested',()=>{
 expect(mergeWatchPatch({status:'done',positionS:5},{status:'watching',positionS:9})).toEqual({status:'done',positionS:9});
 expect(mergeWatchPatch({status:'not_interested'},{status:'watching'})).toEqual({status:'not_interested'});
 expect(mergeWatchPatch({status:'watching',positionS:5},{status:'done'})).toEqual({status:'done',positionS:5});
 expect(mergeWatchPatch({positionS:5},{watchedS:3})).toEqual({positionS:5,watchedS:3});
});
it('loadToday reports a running row older than 10 minutes as a failed (stale) run',async()=>{
 mockDb.video_runs=[{user_id:'u1',day:'2026-11-15',status:'running',error:null,started_at:new Date(Date.now()-11*60000).toISOString()}];
 expect((await loadToday('2026-11-15')).run).toEqual({status:'failed',error:'stale'});
 mockDb.video_runs=[{user_id:'u1',day:'2026-11-15',status:'running',error:null,started_at:new Date(Date.now()-60000).toISOString()}];
 expect((await loadToday('2026-11-15')).run).toEqual({status:'running',error:null});
});
it('loadToday flushes the queue first',async()=>{
 mockStore.videoWatchQueue=JSON.stringify([{videoId:'a',patch:{positionS:3}}]);
 await loadToday('2026-11-15');
 expect(mockCalls[0]).toMatchObject({table:'video_watch',op:'upsert'});
});
it('reorder writes user_rank=index+1',async()=>{
 mockDb.video_items=[item('a'),item('b')];
 await reorder('2026-11-15','normal',['b','a']);
 expect(mockDb.video_items.find(r=>r.video_id==='b')!.user_rank).toBe(1);
 expect(mockDb.video_items.find(r=>r.video_id==='a')!.user_rank).toBe(2);
});
it('moveToToday just adds when there is room',async()=>{
 mockDb.video_items=[item('a'),item('r',{slot:'review',reason:'uncertain',day:'2026-11-14',ai_rank:null})];
 await moveToToday('r',null,'2026-11-15');
 expect(mockDb.video_items.find(r=>r.video_id==='r')).toMatchObject({slot:'today',reason:null,day:'2026-11-15'});
});
it('moveToToday swaps the chosen video out to review when full',async()=>{
 mockDb.video_items=[...Array.from({length:30},(_,i)=>item('n'+i,{ai_rank:i+1})),item('r',{slot:'review',reason:'uncertain',day:'2026-11-14',ai_rank:null})];
 await expect(moveToToday('r','zzz','2026-11-15')).rejects.toThrow();
 await moveToToday('r','n3','2026-11-15');
 expect(mockDb.video_items.find(r=>r.video_id==='n3')).toMatchObject({slot:'review',reason:'overflow'});
 expect(mockDb.video_items.find(r=>r.video_id==='r')).toMatchObject({slot:'today',day:'2026-11-15'});
});
it('fetchSubscriptions follows page tokens',async()=>{
 const f=jest.fn()
  .mockResolvedValueOnce({ok:true,json:async()=>({nextPageToken:'p2',items:[{snippet:{title:'A',resourceId:{channelId:'1'},thumbnails:{default:{url:'u1'}}}}]})})
  .mockResolvedValueOnce({ok:true,json:async()=>({items:[{snippet:{title:'B',resourceId:{channelId:'2'}}}]})});
 (global as any).fetch=f;
 const r=await fetchSubscriptions();
 expect(r).toEqual([{channelId:'1',title:'A',thumb:'u1'},{channelId:'2',title:'B',thumb:null}]);
 expect(f.mock.calls[0][0]).toContain('mine=true');
 expect(f.mock.calls[1][0]).toContain('pageToken=p2');
 expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
});
it('saveChannel sets registered_at only on first insert',async()=>{
 await saveChannel({channelId:'new',title:'N',thumb:null},true);
 expect(typeof mockDb.video_channels.find(r=>r.channel_id==='new')!.registered_at).toBe('string');
 await saveChannel({channelId:'c1',title:'Chan',thumb:null},false);
 const c1=mockDb.video_channels.find(r=>r.channel_id==='c1')!;
 expect(c1.registered_at).toBe('x');expect(c1.enabled).toBe(false);
});
it('invokes the server function',async()=>{
 await runCurate();await finishDay('2026-11-15');
 expect((supabase.functions.invoke as jest.Mock).mock.calls).toEqual([['video-curate',{body:{}}],['video-curate',{body:{action:'finish',day:'2026-11-15'}}]]);
});
it('loadVideo finds one card by id with its watch row, today slot first, null when missing',async()=>{
 mockDb.videos=[vid('a')];
 mockDb.video_items=[item('a',{slot:'review',reason:'overflow',day:'2026-11-14'}),item('a',{day:'2026-11-15'})];
 mockDb.video_watch=[{user_id:'u1',video_id:'a',status:'watching',position_s:42,watched_s:50}];
 expect(await loadVideo('a')).toMatchObject({videoId:'a',title:'Ta',slot:'today',day:'2026-11-15',status:'watching',positionS:42,watchedS:50});
 expect(await loadVideo('zz')).toBeNull();
});
it('moveToToday does not count a not_interested video toward the full check',async()=>{
 mockDb.video_items=[...Array.from({length:30},(_,i)=>item('n'+i,{ai_rank:i+1})),item('r',{slot:'review',reason:'uncertain',day:'2026-11-14',ai_rank:null})];
 mockDb.video_watch=[{user_id:'u1',video_id:'n5',status:'not_interested',position_s:0,watched_s:0}];
 await moveToToday('r',null,'2026-11-15');
 expect(mockDb.video_items.find(r=>r.video_id==='r')).toMatchObject({slot:'today',day:'2026-11-15'});
 expect(mockDb.video_items.filter(r=>r.slot==='review')).toHaveLength(0);
});

it('loadSummary reads one day, null when missing',async()=>{
 mockDb.video_summaries=[{user_id:'u1',day:'2026-11-15',stats:{normal:{done:1,total:1,watchedS:60},shorts:{done:0,watchedS:0},byCategory:{}},briefing:null,seen_at:null}];
 expect(await loadSummary('2026-11-15')).toMatchObject({day:'2026-11-15',briefing:null,seenAt:null,stats:{normal:{done:1}}});
 expect(await loadSummary('2026-11-14')).toBeNull();
});
it('markSummarySeen marks only that day; other unseen days stay for the next launch',async()=>{
 const st={normal:{done:0,total:0,watchedS:0},shorts:{done:0,watchedS:0},byCategory:{}};
 mockDb.video_summaries=[
  {user_id:'u1',day:'2026-11-12',stats:st,briefing:null,seen_at:'old'},
  {user_id:'u1',day:'2026-11-13',stats:st,briefing:null,seen_at:null},
  {user_id:'u1',day:'2026-11-14',stats:st,briefing:null,seen_at:null},
  {user_id:'u1',day:'2026-11-15',stats:st,briefing:null,seen_at:null},
 ];
 expect((await loadUnseenSummary())?.day).toBe('2026-11-15');
 await markSummarySeen('2026-11-14');
 const seen=Object.fromEntries(mockDb.video_summaries.map(r=>[r.day,r.seen_at]));
 expect(seen['2026-11-12']).toBe('old');
 expect(seen['2026-11-13']).toBeNull();
 expect(typeof seen['2026-11-14']).toBe('string');
 expect(seen['2026-11-15']).toBeNull();
 expect((await loadUnseenSummary())?.day).toBe('2026-11-15');
 await markSummarySeen('2026-11-15');
 expect((await loadUnseenSummary())?.day).toBe('2026-11-13');
 await markSummarySeen('2026-11-14');
 expect(mockDb.video_summaries.find(r=>r.day==='2026-11-14')!.seen_at).toBe(seen['2026-11-14']);
});
