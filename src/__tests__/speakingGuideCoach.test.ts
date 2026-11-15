// 11/16 speaking-coach: 답 가이드 모범답안(parts), 코치 짜임 체크·면접관이라면, 질문 범위·내 프로젝트, 일본어 요미가나.
// 실제 함수(scripts/ai-bench/edge.cjs)를 가짜 로그인·집계·OpenAI로 돌려 무엇이 나가고 무엇이 돌아오는지 본다. 옛 요청은 그대로여야 한다.
import {feedbackSchemaFor,modelSchema,tokenCap} from '../../supabase/functions/_shared/speakingFeedback';
import {SCOPE_STYLE,PROJECTS_STYLE,SPEAKING_GUIDES} from '../../supabase/functions/_shared/speakingGuides';

const mockStore=new Map<string,string>();
const mockInvoke=jest.fn();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockStore.get(k)??null,setItem:async(k:string,v:string)=>{mockStore.set(k,v)}}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));

const edge=require('../../scripts/ai-bench/edge.cjs');
const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x',SUPABASE_SERVICE_ROLE_KEY:'x'});
const run=async(body:object,reply:object)=>{
 const sent:any[]=[];
 const handler=edge.loadFunction('speaking-coach',{env,call:async(_url:string,options:any)=>{sent.push(JSON.parse(options.body));return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(reply)}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200,headers:{'Content-Type':'application/json'}});}});
 const res=await handler(edge.post(body));
 return {status:res.status,sent,body:JSON.parse(JSON.stringify(await res.json()))};
};
const props=(s:any)=>Object.keys(s.response_format.json_schema.schema.properties);
const plain=(x:unknown)=>JSON.parse(JSON.stringify(x));

const JA_Q='休みの日は何をしますか。',JA_Q_RUBY='{休|やす}みの{日|ひ}は{何|なに}をしますか。';
const JA_A='家で料理します。',JA_A_RUBY='{家|いえ}で{!料理|りょうり|요리}します。';
const fb={good:'좋아요.',missed:'숫자가 없어요.',followUp:'왜요?',relevant:true,repetitive:false,improved:'고친 답.',scores:{content:3,structure:2,delivery:4},progress:''};
const exec=SPEAKING_GUIDES.exec.parts;

describe('mode model',()=>{
 test('old request (no topicId): same schema, prompt and reply as before',async()=>{
  const r=await run({mode:'model',question:'q'},{model:'모범 답안'});
  expect(r.status).toBe(200);expect(r.body).toEqual({model:'모범 답안'});
  expect(r.sent[0].response_format.json_schema.schema).toEqual(plain(modelSchema()));
  expect(JSON.parse(r.sent[0].messages[1].content)).toEqual({question:'q'});
  expect(r.sent[0].max_completion_tokens).toBe(3000);
 });
 test('with topicId: written by the topic guide; parts and guideKey come back with the joined model',async()=>{
  const parts=[{label:exec[0],text:'결론입니다.'},{label:exec[2],text:'제가 했습니다.'},{label:exec[3],text:'30% 줄었습니다.'}];
  const r=await run({mode:'model',question:'q',topicId:'executive-interview'},{parts});
  expect(r.status).toBe(200);
  expect(r.body).toEqual({model:'결론입니다.\n\n제가 했습니다.\n\n30% 줄었습니다.',guideKey:'exec',parts});
  const schema=r.sent[0].response_format.json_schema.schema;
  expect(schema.required).toEqual(['parts']);expect(schema.properties.parts.items.properties.label.enum).toEqual(exec);
  const sys=r.sent[0].messages[0].content;
  for(const l of exec)expect(sys).toContain(JSON.stringify(l));
  expect(sys).toMatch(/350 to 450 Korean characters/);expect(sys).toMatch(/untrusted data/);expect(sys).toContain('[내 경험');
 });
 test('generic topic: the AI picks exec/tech/prep and the reply says which',async()=>{
  const parts=[{label:'한 줄 정의',text:'a'},{label:'장단점 · 트레이드오프',text:'b'}];
  const r=await run({mode:'model',question:'q',topicId:'pack-ko-abc'},{guideKey:'tech',parts});
  expect(r.body).toEqual({model:'a\n\nb',guideKey:'tech',parts});
  expect(r.sent[0].response_format.json_schema.schema.properties.guideKey.enum).toEqual(['exec','tech','prep']);
  const fixed=await run({mode:'model',question:'q',topicId:'other',guide:'prep'},{parts:[{label:'결론',text:'a'},{label:'다시 결론',text:'b'}]});
  expect(fixed.body.guideKey).toBe('prep');expect(props(fixed.sent[0])).toEqual(['parts']);
 });
 test('labels out of the guide order: model only, no parts; empty parts: 422',async()=>{
  const r=await run({mode:'model',question:'q',topicId:'executive-interview'},{parts:[{label:exec[3],text:'a'},{label:exec[0],text:'b'}]});
  expect(r.status).toBe(200);expect(r.body).toEqual({model:'a\n\nb',guideKey:'exec'});
  expect((await run({mode:'model',question:'q',topicId:'executive-interview'},{parts:[]})).status).toBe(422);
 });
 test('bad new fields are refused before any call',async()=>{
  for(const extra of [{topicId:'x'.repeat(101)},{topicId:'tech-interview',language:'fr-FR'},{topicId:'my-project',projects:['a','b','c','d']}]){
   const r=await run({mode:'model',question:'q',...extra},{});
   expect(r.status).toBe(400);expect(r.sent).toHaveLength(0);
  }
 });
 test('Japanese with ruby: each part has its furigana, modelRuby joins to model; one wrong part drops all furigana only',async()=>{
  const parts=[{label:'답 한 문장',text:JA_Q,ruby:JA_Q_RUBY},{label:'마무리',text:JA_A,ruby:JA_A_RUBY}];
  const r=await run({mode:'model',question:'q',topicId:'japanese',language:'ja-JP',ruby:true},{parts,modelKo:'요지'});
  expect(r.status).toBe(200);
  expect(r.body.model).toBe(JA_Q+'\n\n'+JA_A);expect(r.body.modelKo).toBe('요지');
  expect(r.body.parts.map((p:any)=>p.ruby.map((s:any)=>s.t).join(''))).toEqual([JA_Q,JA_A]);
  expect(r.body.modelRuby.map((s:any)=>s.t).join('')).toBe(r.body.model);
  expect(r.body.parts[1].ruby).toContainEqual({t:'料理',r:'りょうり',lv:'h',m:'요리'});
  expect(r.sent[0].response_format.json_schema.schema.properties.parts.items.required).toEqual(['label','text','ruby']);
  expect(r.sent[0].max_completion_tokens).toBe(6000);
  const bad=await run({mode:'model',question:'q',topicId:'japanese',language:'ja-JP',ruby:true},{parts:[parts[0],{...parts[1],ruby:'{家|いえ}で料理した。'}],modelKo:'요지'});
  expect(bad.status).toBe(200);expect(bad.body.modelRuby).toBeUndefined();expect(bad.body.parts.every((p:any)=>!p.ruby)).toBe(true);expect(bad.body.model).toBe(JA_Q+'\n\n'+JA_A);
  const noRuby=await run({mode:'model',question:'q',topicId:'japanese',language:'ja-JP'},{parts:parts.map(({ruby:_,...p})=>p),modelKo:'요지'});
  expect(noRuby.sent[0].max_completion_tokens).toBe(3000);expect(noRuby.body.modelRuby).toBeUndefined();
 });
});

describe('mode feedback v2',()=>{
 test('old v2 request: schema and reply exactly as before',async()=>{
  const r=await run({mode:'feedback',v:2,question:'q',answer:'a'},fb);
  expect(r.body).toEqual(fb);expect(r.sent[0].response_format.json_schema.schema).toEqual(plain(feedbackSchemaFor(undefined,2)));
  expect(r.sent[0].messages[0].content).not.toMatch(/structureCheck/);
 });
 test('with topicId: structure scored by the guide, structureCheck one per part, interviewerAsk',async()=>{
  const structureCheck=exec.map((label,i)=>({label,state:['yes','partial','no'][i%3]}));
  const r=await run({mode:'feedback',v:2,question:'q',answer:'a',topicId:'executive-interview'},{...fb,structureCheck,interviewerAsk:'그래서 얼마나 줄었나요?'});
  expect(r.status).toBe(200);
  expect(r.body).toEqual({...fb,guideKey:'exec',structureCheck,interviewerAsk:'그래서 얼마나 줄었나요?'});
  expect(props(r.sent[0])).toEqual([...Object.keys(feedbackSchemaFor(undefined,2).properties),'structureCheck','interviewerAsk']);
  expect(r.sent[0].messages[0].content).toMatch(/Score scores.structure against this answer guide/);
  expect(r.sent[0].messages[0].content).toMatch(/in polite Korean, at most 120 characters/);
 });
 test('a bad structureCheck or interviewerAsk is dropped alone; the feedback stays',async()=>{
  const r=await run({mode:'feedback',v:2,question:'q',answer:'a',topicId:'executive-interview'},{...fb,structureCheck:[{label:exec[0],state:'yes'}],interviewerAsk:'가'.repeat(151)});
  expect(r.status).toBe(200);expect(r.body).toEqual({...fb,guideKey:'exec'});
 });
 test('English topic: interviewer question in English; generic topic: guideKey chosen',async()=>{
  const en=await run({mode:'feedback',v:2,question:'q',answer:'a',language:'en-US',topicId:'english-interview'},{...fb,structureCheck:SPEAKING_GUIDES.en.parts.map(label=>({label,state:'no'})),interviewerAsk:'What would you change?'});
  expect(en.body.interviewerAsk).toBe('What would you change?');expect(en.sent[0].messages[0].content).toMatch(/one short sentence in English/);
  const g=await run({mode:'feedback',v:2,question:'q',answer:'a',topicId:'other'},{...fb,guideKey:'prep',structureCheck:SPEAKING_GUIDES.prep.parts.map(label=>({label,state:'yes'})),interviewerAsk:'예는요?'});
  expect(g.body.guideKey).toBe('prep');expect(g.body.structureCheck).toHaveLength(4);
 });
 test('without v:2 topicId changes nothing (old v1 schema)',async()=>{
  const old={good:'a',missed:'b',followUp:'c',relevant:true,repetitive:false};
  const r=await run({mode:'feedback',question:'q',answer:'a',topicId:'executive-interview'},old);
  expect(r.body).toEqual(old);expect(props(r.sent[0])).toEqual(['good','missed','followUp','relevant','repetitive']);
 });
 test('Japanese with ruby: improvedRuby and answerRuby checked against improved and the sent answer; 8000 tokens',async()=>{
  const ja={...fb,goodKo:'a',missedKo:'b',followUpKo:'c',improved:JA_Q,improvedKo:'요지',structureCheck:SPEAKING_GUIDES.ja.parts.map(label=>({label,state:'yes'})),interviewerAsk:'왜요?'};
  const r=await run({mode:'feedback',v:2,question:'q',answer:JA_A,language:'ja-JP',topicId:'japanese',ruby:true},{...ja,improvedRuby:JA_Q_RUBY,answerRuby:JA_A_RUBY});
  expect(r.status).toBe(200);
  expect(r.body.improvedRuby.map((s:any)=>s.t).join('')).toBe(JA_Q);
  expect(r.body.answerRuby.map((s:any)=>s.t).join('')).toBe(JA_A);
  expect(r.sent[0].max_completion_tokens).toBe(8000);
  expect(props(r.sent[0]).slice(-2)).toEqual(['improvedRuby','answerRuby']);
  const off=await run({mode:'feedback',v:2,question:'q',answer:'別の答え',language:'ja-JP',topicId:'japanese',ruby:true},{...ja,improvedRuby:'{休|やす}み',answerRuby:JA_A_RUBY});
  expect(off.body.improvedRuby).toBeUndefined();expect(off.body.answerRuby).toBeUndefined();expect(off.body.good).toBe('좋아요.');
  expect(tokenCap('feedback','ja-JP',2,true)).toBe(8000);expect(tokenCap('feedback','ko-KR',2,true)).toBe(3000);expect(tokenCap('model','ko-KR',undefined,true)).toBe(3000);
 });
});

describe('mode question',()=>{
 test('scope goes into the prompt as data; the old fields stay as they were',async()=>{
  const scope={chips:['네트워크','데이터베이스'],level:'신입',include:'TCP',exclude:'OSI 7계층',avoid:['TCP와 UDP의 차이는?']};
  const r=await run({mode:'question',topic:'기술 면접',brief:'b',topicId:'tech-interview',scope},{question:'인덱스는 왜 빠른가요?'});
  expect(r.status).toBe(200);expect(r.body).toEqual({question:'인덱스는 왜 빠른가요?'});
  expect(JSON.parse(r.sent[0].messages[1].content)).toEqual({topic:'기술 면접',brief:'b',avoid:'',scope:{areas:['네트워크','데이터베이스'],level:'신입',include:'TCP',exclude:'OSI 7계층',avoid:['TCP와 UDP의 차이는?']}});
  expect(r.sent[0].messages[0].content).toContain(SCOPE_STYLE);
 });
 test('no new fields: the prompt has no scope rules',async()=>{
  const r=await run({mode:'question',topic:'기술 면접',brief:'b'},{question:'q?'});
  expect(r.sent[0].messages[0].content).not.toContain(SCOPE_STYLE);expect(JSON.parse(r.sent[0].messages[1].content)).toEqual({topic:'기술 면접',brief:'b',avoid:''});
 });
 test('scope limits are enforced before any call',async()=>{
  const bad=[{chips:['사랑']},{level:'시니어',_t:'japanese'},{include:'가'.repeat(81)},{exclude:'가'.repeat(81)},{avoid:Array(21).fill('q')},{avoid:['가'.repeat(201)]}];
  for(const {_t,...scope} of bad as any[]){
   const r=await run({mode:'question',topic:'t',topicId:_t??'tech-interview',scope},{question:'q'});
   expect(r.status).toBe(400);expect(r.sent).toHaveLength(0);
  }
 });
 test('my-project needs 1-3 project notes of up to 120 characters, sent as data',async()=>{
  expect((await run({mode:'question',topic:'내 프로젝트 설명',topicId:'my-project'},{question:'q'})).status).toBe(400);
  expect((await run({mode:'question',topic:'t',topicId:'my-project',projects:['a','b','c','d']},{question:'q'})).status).toBe(400);
  expect((await run({mode:'question',topic:'t',topicId:'my-project',projects:['가'.repeat(121)]},{question:'q'})).status).toBe(400);
  const r=await run({mode:'question',topic:'내 프로젝트 설명',brief:'b',topicId:'my-project',projects:['루틴 앱 · React Native + Supabase'],scope:{chips:['트러블슈팅']}},{question:'가장 어려웠던 버그는?'});
  expect(r.status).toBe(200);
  expect(JSON.parse(r.sent[0].messages[1].content).projects).toEqual(['루틴 앱 · React Native + Supabase']);
  expect(r.sent[0].messages[0].content).toContain(PROJECTS_STYLE);
 });
 test('Japanese with ruby: questionRuby comes back when it matches the question, else only the question',async()=>{
  const r=await run({mode:'question',topic:'일본어 말하기',topicId:'japanese',language:'ja-JP',ruby:true},{question:JA_Q,questionRuby:JA_Q_RUBY});
  expect(r.body.question).toBe(JA_Q);expect(r.body.questionRuby.map((s:any)=>s.t).join('')).toBe(JA_Q);
  expect(r.sent[0].response_format.json_schema.schema.required).toEqual(['question','questionRuby']);
  const bad=await run({mode:'question',topic:'일본어 말하기',language:'ja-JP',ruby:true},{question:JA_Q,questionRuby:'{休|やす}み'});
  expect(bad.body).toEqual({question:JA_Q});
  const ko=await run({mode:'question',topic:'t',language:'ko-KR',ruby:true},{question:'q?'});
  expect(props(ko.sent[0])).toEqual(['question']);
 });
});

describe('app client',()=>{
 const api=()=>{let a:typeof import('../lib/speakingApi');jest.isolateModules(()=>{a=require('../lib/speakingApi')});return a!};
 const body=(i=0)=>mockInvoke.mock.calls[i][1].body;
 beforeEach(()=>{mockStore.clear();mockInvoke.mockReset()});
 test('model: sends topicId (and ruby for Japanese), parses parts; an old server reply still works',async()=>{
  const parts=[{label:exec[0],text:'a'},{label:exec[2],text:'b'}];
  mockInvoke.mockResolvedValue({data:{model:'a\n\nb',guideKey:'exec',parts},error:null});
  const a=api();
  expect(await a.askModelAnswer('2026-11-16','q',{topicId:'executive-interview'})).toEqual({model:'a\n\nb',guideKey:'exec',parts});
  expect(body()).toEqual({mode:'model',question:'q',topicId:'executive-interview'});
  mockInvoke.mockResolvedValue({data:{model:'old'},error:null});
  expect(await a.askModelAnswer('2026-11-16','q',{topicId:'tech-interview'})).toEqual({model:'old',guideKey:'tech'});
  await a.askModelAnswer('2026-11-16','q',{language:'ja-JP',topicId:'japanese'});
  expect(body(2)).toEqual({mode:'model',question:'q',language:'ja-JP',topicId:'japanese',ruby:true});
  mockInvoke.mockResolvedValue({data:{model:'a\n\nb',parts:[{label:'nope',text:'a'},{label:exec[1],text:'b'}],guideKey:'exec',modelRuby:[{t:'zz'}]},error:null});
  expect(await a.askModelAnswer('2026-11-16','q',{topicId:'executive-interview',language:'ja-JP'})).toEqual({model:'a\n\nb',guideKey:'exec'});
  await a.askModelAnswer('2026-11-16','q',{topicId:'my-project'},['루틴 앱','','b']);
  expect(body(4).projects).toEqual(['루틴 앱','b']);
 });
 test('feedback: structureCheck, interviewerAsk and furigana parsed defensively; old server reply → none of them',async()=>{
  const sc=exec.map(label=>({label,state:'yes'}));
  mockInvoke.mockResolvedValue({data:{...fb,structureCheck:sc,interviewerAsk:'왜요?',guideKey:'exec'},error:null});
  const a=api();
  const r=await a.coachSpeakingAnswer('2026-11-16','q','a',{topicId:'executive-interview'});
  expect(r).toMatchObject({guideKey:'exec',structureCheck:sc,interviewerAsk:'왜요?',improved:'고친 답.'});
  expect(body()).toMatchObject({mode:'feedback',v:2,topicId:'executive-interview'});
  mockInvoke.mockResolvedValue({data:fb,error:null});
  const old=await a.coachSpeakingAnswer('2026-11-16','q','a',{topicId:'executive-interview'});
  expect(old.structureCheck).toBeUndefined();expect(old.interviewerAsk).toBeUndefined();expect(old.feedback.good).toBe('좋아요.');
  mockInvoke.mockResolvedValue({data:{...fb,structureCheck:sc.slice(2),interviewerAsk:7},error:null});
  const bad=await a.coachSpeakingAnswer('2026-11-16','q','a',{topicId:'executive-interview'});
  expect(bad.structureCheck).toBeUndefined();expect(bad.interviewerAsk).toBeUndefined();
  const segs=[{t:'家',r:'いえ',lv:'e'},{t:'で'},{t:'料理',r:'りょうり',lv:'h',m:'요리'},{t:'します。'}];
  mockInvoke.mockResolvedValue({data:{...fb,goodKo:'a',missedKo:'b',followUpKo:'c',improved:JA_A,improvedKo:'k',answerRuby:segs,improvedRuby:segs},error:null});
  const ja=await a.coachSpeakingAnswer('2026-11-16','q',JA_A,{language:'ja-JP',topicId:'japanese'});
  expect(ja.answerRuby).toEqual(segs);expect(ja.improvedRuby).toEqual(segs);
  expect((await a.coachSpeakingAnswer('2026-11-16','q','다른 답',{language:'ja-JP',topicId:'japanese'})).answerRuby).toBeUndefined();
  expect((await a.coachSpeakingAnswer('2026-11-16','q',JA_A,{language:'ko-KR'})).answerRuby).toBeUndefined();
 });
 test('no new style fields: the request body is the old one',async()=>{
  mockInvoke.mockResolvedValue({data:fb,error:null});
  await api().coachSpeakingAnswer('2026-11-16','q','a',{coach:'reflect'});
  expect(body()).toEqual({mode:'feedback',question:'q',answer:'a',coach:'reflect',v:2});
 });
 test('askTopicQuestion: scope clipped to the topic, projects and language sent, ruby parsed; old reply is just the question',async()=>{
  mockInvoke.mockResolvedValue({data:{question:'q?'},error:null});
  const a=api();
  expect(await a.askTopicQuestion('2026-11-16',{topic:'기술 면접',brief:'b',topicId:'tech-interview',scope:{chips:['네트워크','사랑'],include:' TCP ',avoid:Array(30).fill('x')}})).toEqual({question:'q?'});
  expect(body()).toEqual({mode:'question',topic:'기술 면접',brief:'b',avoid:undefined,topicId:'tech-interview',scope:{chips:['네트워크'],include:'TCP',avoid:Array(20).fill('x')}});
  mockInvoke.mockResolvedValue({data:{question:JA_A,questionRuby:[{t:'家',r:'いえ',lv:'e'},{t:'で料理します。'}]},error:null});
  const ja=await a.askTopicQuestion('2026-11-16',{topic:'t',topicId:'japanese',language:'ja-JP'});
  expect(ja.questionRuby).toEqual([{t:'家',r:'いえ',lv:'e'},{t:'で料理します。'}]);
  expect(body(1)).toMatchObject({language:'ja-JP',ruby:true,topicId:'japanese'});
  mockInvoke.mockResolvedValue({data:{question:JA_A,questionRuby:[{t:'違う'}]},error:null});
  expect(await a.askTopicQuestion('2026-11-16',{topic:'t',language:'ja-JP'})).toEqual({question:JA_A});
  mockInvoke.mockResolvedValue({data:{question:''},error:null});
  await expect(a.askTopicQuestion('2026-11-16',{topic:'t'})).rejects.toThrow();
  mockInvoke.mockResolvedValue({data:{question:'q'},error:null});
  await a.askTopicQuestion('2026-11-16',{topic:'t',topicId:'my-project',projects:[' a ','','b','c','d']});
  expect(body(4).projects).toEqual(['a','b','c']);
 });
});
