// 한국어 라디오 서버(배포 전): _shared/koRadio.ts 규칙 + ai-helper ko_episode·ko_news·ko_link·radio_tts(lang ko)를 실제 함수 코드로(가짜 로그인·집계·네트워크).
import {cleanKoScript,decodeXml,KO_NEWS_SCHEMA,KO_SCRIPT_SCHEMA,newsPrompt,parseRss,pickNews,sourcesFor,splitKoSentences,topicPrompt,validAvoid,validCategories} from '../../supabase/functions/_shared/koRadio';
import {startMeter,type Rpc} from '../../supabase/functions/_shared/aiUsage';

const NOW=Date.parse('2026-11-20T09:00:00+09:00');
const YNA=`<?xml version="1.0" encoding="UTF-8"?><rss><channel><title><![CDATA[연합뉴스 경제]]></title>
<item><title><![CDATA[한국은행, 기준금리 동결]]></title><link>https://www.yna.co.kr/view/AKR1</link><pubDate>Fri, 20 Nov 2026 07:00:00 +0900</pubDate><description><![CDATA[(서울=연합뉴스) 홍길동 기자 = 한국은행이 기준금리를 연 2.5%로 묶었다.]]></description></item>
<item><title><![CDATA[물가 &quot;안정&quot; 흐름]]></title><link>https://www.yna.co.kr/view/AKR2</link><pubDate>Thu, 19 Nov 2026 20:00:00 +0900</pubDate><description><![CDATA[소비자물가가 두 달째 2%대.]]></description></item>
<item><title><![CDATA[오래된 소식]]></title><link>https://www.yna.co.kr/view/AKR3</link><pubDate>Mon, 16 Nov 2026 08:00:00 +0900</pubDate></item>
<item><title><![CDATA[링크 없음]]></title><link>javascript:alert(1)</link><pubDate>Fri, 20 Nov 2026 07:00:00 +0900</pubDate></item>
</channel></rss>`;
const GOOGLE=`<rss><channel><item><title>AI 반도체 수출 늘어 - 한국경제</title><link>https://news.google.com/rss/articles/abc?oc=5</link><pubDate>Thu, 19 Nov 2026 23:50:33 GMT</pubDate><description>&lt;a href="https://news.google.com/rss/articles/abc"&gt;AI 반도체 수출 늘어&lt;/a&gt;&amp;nbsp;&lt;font color="#6f6f6f"&gt;한국경제&lt;/font&gt;</description><source url="https://www.hankyung.com">한국경제</source></item>
<item><title>한국은행, 기준금리 동결 - 다른신문</title><link>https://news.google.com/rss/articles/dup</link><pubDate>Fri, 20 Nov 2026 06:00:00 GMT</pubDate></item></channel></rss>`;
const GNEWS='https://news.google.com/rss/search?q=x';

describe('shared rules',()=>{
 test('RSS: title, short description without the byline, link, press; google title suffix becomes the press',()=>{
  const y=parseRss(YNA,'economy','https://www.yna.co.kr/rss/economy.xml');
  expect(y.map(i=>i.title)).toEqual(['한국은행, 기준금리 동결','물가 "안정" 흐름','오래된 소식']);
  expect(y[0]).toMatchObject({description:'한국은행이 기준금리를 연 2.5%로 묶었다.',press:'연합뉴스',link:'https://www.yna.co.kr/view/AKR1',category:'economy'});
  const g=parseRss(GOOGLE,'it',GNEWS);
  expect(g[0]).toMatchObject({title:'AI 반도체 수출 늘어',press:'한국경제',description:''});
  expect(decodeXml('&lt;b&gt; &#39;a&#39; &#x41;')).toBe("<b> 'a' A");
 });
 test('pick: last ~30 hours only, same story once, categories take turns',()=>{
  const items=[...parseRss(YNA,'economy','https://www.yna.co.kr/rss/economy.xml'),...parseRss(GOOGLE,'it',GNEWS)];
  const picked=pickNews(items,NOW);
  expect(picked.map(i=>i.title)).toEqual(['AI 반도체 수출 늘어','한국은행, 기준금리 동결','물가 "안정" 흐름']); // newest first, categories take turns
  expect(sourcesFor(picked,[1,9])).toEqual([{title:'AI 반도체 수출 늘어',url:'https://news.google.com/rss/articles/abc?oc=5',press:'한국경제'}]);
  expect(sourcesFor(picked,[])).toHaveLength(3);
 });
 test('prompts: original words, no sources read aloud, no stock picks; avoid list goes to the user message',()=>{
  const n=newsPrompt('deep',pickNews(parseRss(YNA,'economy','https://www.yna.co.kr/rss/economy.xml'),NOW));
  expect(n.system).toMatch(/두 가지를 골라 깊게/);expect(n.system).toMatch(/너의 말로/);expect(n.system).toMatch(/출처는 읽지 마/);expect(n.system).toMatch(/종목 추천/);
  expect(n.user).toMatch(/^\[1\] \(경제·돈\) 한국은행/);
  expect(newsPrompt('headline',[]).system).toMatch(/다섯 가지/);
  const t=topicPrompt('money',15,['예산 세우기 — 50/30/20']);
  expect(t.system).toMatch(/3700자/);expect(t.system).toMatch(/종목·코인 추천/);expect(t.user).toContain('예산 세우기');
  expect(topicPrompt('habit',5,[]).system).toMatch(/1250자/);
 });
 test('strict schemas: every object closes extra keys, enum strings have no double quotes',()=>{
  const walk=(node:any)=>{if(!node||typeof node!=='object')return;if(node.type==='object'){expect(node.additionalProperties).toBe(false);expect(new Set(node.required)).toEqual(new Set(Object.keys(node.properties)))}
   if(node.enum)for(const v of node.enum)expect(String(v)).not.toContain('"');for(const v of Object.values(node))walk(v)};
  walk(KO_SCRIPT_SCHEMA.schema);walk(KO_NEWS_SCHEMA.schema);
 });
 test('script cleanup and input checks',()=>{
  expect(splitKoSentences('하나. 둘? 셋!')).toEqual(['하나.','둘?','셋!']);
  const lines=Array.from({length:6},(_,i)=>({speaker:i%2?'소라':'누구',text:`문장 ${i}.`}));
  const r=cleanKoScript({title:'',summary:['a'],lines,used:[1,1,'x',2]})!;
  expect(r.title).toBe('새 회차');expect(r.lines[0].speaker).toBe('하루');expect(r.used).toEqual([1,2]);
  expect(cleanKoScript({lines:lines.slice(0,3)})).toBeNull();
  expect(validAvoid(['  a ',3,'',...Array(50).fill('b')])).toHaveLength(40);
  expect(validCategories(['it','hack','it'])).toEqual(['it']);expect(validCategories([])).toHaveLength(5);
 });
 test('meter hard limit: the 11th news call of the day is blocked even without an ai_limits row',async()=>{
  const rpc=(used:number):Rpc=>async(fn)=>fn==='claim_ai_call'?{data:{allowed:true,used,limit:null},error:null}:{data:null,error:null};
  expect((await startMeter(rpc(10),'u','ko-news',{hardLimit:10})).blocked).toBeNull();
  const b=(await startMeter(rpc(11),'u','ko-news',{hardLimit:10})).blocked!;
  expect(b.status).toBe(429);expect(b.body.message).toBe('오늘 오늘 뉴스 만들기 10회를 모두 썼어요. 내일 다시 할 수 있어요.');
 });
});

describe('ai-helper (edge harness)',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const lines=(n:number)=>Array.from({length:n},(_,i)=>({speaker:i%2?'소라':'하루',text:`문장 ${i}입니다.`}));
 const openai=(content:object)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(content)}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200});
 function run(body:object,{feeds={} as Record<string,string|null>,content={} as object,meter=(_fn:string,_o:any)=>null as any}={}){
  const calls:{url:string;body?:any}[]=[];
  const handler=edge.loadFunction('ai-helper',{env,onMeter:meter,call:async(url:string,options:any)=>{
   calls.push({url,body:options?.body&&String(options.body).startsWith('{')?JSON.parse(options.body):undefined});
   if(url.includes('api.openai.com/v1/audio/speech'))return new Response(new Uint8Array([65,66,67]),{status:200});
   if(url.includes('api.openai.com'))return openai(content);
   const key=Object.keys(feeds).find(k=>url.includes(k));
   if(!key||feeds[key]===null)throw new Error('feed down');
   return new Response(feeds[key],{status:200});
  }});
  return {calls,res:handler(edge.post(body)) as Promise<Response>};
 }
 test('ko_episode: strict schema, store:false, avoid list in the user message, short script rejected',async()=>{
  const {calls,res}=run({task:'ko_episode',input:{topic:'dev',minutes:5,avoid:['코드 리뷰 받는 법']}},{content:{title:'첫 PR',summary:['요약'],lines:lines(8)}});
  const r=await res;expect(r.status).toBe(200);
  const out=(await r.json()).result;expect(out.lines).toHaveLength(8);expect(out.minutes).toBe(5);
  expect(calls[0].body).toMatchObject({store:false,response_format:{type:'json_schema',json_schema:{name:'ko_radio_script',strict:true}}});
  expect(calls[0].body.messages[1].content).toContain('코드 리뷰 받는 법');
  const bad=run({task:'ko_episode',input:{topic:'dev',minutes:15}},{content:{title:'x',summary:[],lines:lines(5)}});
  expect((await bad.res).status).toBe(502);
  expect((await run({task:'ko_episode',input:{topic:'stocks'}}).res).status).toBe(400);
 });
 test('ko_news: fetches RSS of chosen categories, keeps only used sources, one feed down is fine',async()=>{
  // the function runs in its own vm with the real clock: give the feeds fresh dates
  const fresh=(xml:string)=>xml.replace(/<pubDate>[^<]*<\/pubDate>/g,`<pubDate>${new Date(Date.now()-3600e3).toUTCString()}</pubDate>`);
  {
   const {calls,res}=run({task:'ko_news',input:{kind:'headline',categories:['economy','it']}},{
    feeds:{'yna.co.kr/rss/economy':fresh(YNA+YNA.replace(/AKR/g,'BKR').replace(/한국은행, 기준금리 동결/,'코스피 반등').replace(/물가 &quot;안정&quot; 흐름/,'환율 하락')),'hankyung.com/feed/it':null,'news.google.com':fresh(GOOGLE)},
    content:{title:'헤드라인',summary:['a'],lines:lines(8),used:[1,3]}});
   const r=await res;const body=await r.json();expect(r.status).toBe(200);
   const fetched=calls.filter(c=>!c.url.includes('openai')).map(c=>c.url);
   expect(fetched.some(u=>u.includes('yna.co.kr/rss/economy'))).toBe(true);expect(fetched.some(u=>u.includes('hankyung.com/feed/it'))).toBe(true);
   expect(fetched.some(u=>u.includes('society'))).toBe(false);
   expect(body.result.minutes).toBe(5);expect(body.result.sources).toHaveLength(2);expect(body.result.used).toBeUndefined();
   const prompt=calls.find(c=>c.url.includes('openai'))!.body.messages;
   expect(prompt[0].content).toMatch(/출처는 읽지 마/);expect(prompt[1].content).not.toMatch(/https?:/); // links never go to the model
  }
 });
 test('ko_news: all feeds down → 503 with a plain message, no model call; daily limit → 429',async()=>{
  const down=run({task:'ko_news',input:{kind:'deep'}},{feeds:{}});
  const r=await down.res;expect(r.status).toBe(503);expect((await r.json()).message).toMatch(/뉴스를 가져오지 못했어요/);
  expect(down.calls.some(c=>c.url.includes('openai'))).toBe(false);
  const limited=run({task:'ko_news',input:{kind:'deep'}},{meter:(fn,o)=>fn==='ko-news'&&o?.hardLimit===10?{status:429,body:{error:'daily_limit',message:'오늘 다 썼어요'}}:null});
  expect((await limited.res).status).toBe(429);expect(limited.calls).toHaveLength(0);
 });
 test('ko_link: needs source text; Korean script back',async()=>{
  expect((await run({task:'ko_link',input:{title:'t',sourceText:'짧음'}}).res).status).toBe(400);
  const {calls,res}=run({task:'ko_link',input:{title:'영상',sourceText:'이 영상은 아침 루틴에 대한 이야기입니다. '.repeat(3),minutes:15}},{content:{title:'아침 루틴',summary:[],lines:lines(10)}});
  expect((await res).status).toBe(200);expect(calls[0].body.messages[1].content).toMatch(/^제목: 영상/);
 });
 test('radio_tts lang ko: Korean reading instructions, same voices, up to 20 per call; Japanese stays 10',async()=>{
  const ko=run({task:'radio_tts',input:{lang:'ko',lines:Array.from({length:25},(_,i)=>({text:`문장 ${i}.`,speaker:i%2?'소라':'하루'}))}});
  const r=await ko.res;expect(r.status).toBe(200);expect((await r.json()).result.audio).toHaveLength(20);
  expect(ko.calls[0].body).toMatchObject({model:'gpt-4o-mini-tts',voice:'cedar'});expect(ko.calls[1].body.voice).toBe('marin');
  expect(ko.calls[0].body.instructions).toMatch(/한국어 라디오 진행자/);
  const ja=run({task:'radio_tts',input:{lines:Array.from({length:12},()=>({text:'文。',speaker:'하루'}))}});
  expect((await (await ja.res).json()).result.audio).toHaveLength(10);expect(ja.calls[0].body.instructions).toMatch(/日本語/);
  // 0.95배로 만들면 지글거린다(11/14 비교): 링크·한국어 라디오 모두 1배
  expect(ko.calls[0].body.speed).toBe(1);expect(ja.calls[0].body.speed).toBe(1);
 });
});
