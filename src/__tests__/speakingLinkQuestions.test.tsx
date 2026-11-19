// 11/15 링크로 질문 만들기: speaking-coach mode:'questions'(배포 전) + 앱 흐름(기기에서 자막 → 질문 → 빼기·고치기 → 내 질문 묶음).
import React from 'react';
import {QUESTIONS_MAX_BODY,QUESTIONS_SOURCE_MAX,questionsSchema,questionsSystem,validQuestions,validQuestionsInput} from '../../supabase/functions/_shared/speakingQuestions';
import {LEARN_SOURCE_LIMIT} from '../lib/learnLinkAI';
const fs=require('fs'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../../supabase/functions/speaking-coach/index.ts'),'utf8') as string;

const mockKv=new Map<string,string>();
const mockInvoke=jest.fn();
const mockTranscript=jest.fn();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockKv.get(k)??null,setItem:async(k:string,v:string)=>{mockKv.set(k,v)},removeItem:async(k:string)=>{mockKv.delete(k)}}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
jest.mock('../lib/learnLinkAI',()=>({LEARN_SOURCE_LIMIT:20000}));
jest.mock('../lib/youtubeTranscript',()=>({...jest.requireActual('../lib/youtubeTranscript'),fetchYouTubeTranscript:(...a:unknown[])=>mockTranscript(...a)}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('dark')}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children}:any)=><View>{children}</View>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({ready:true,dayKey:'2026-11-15'})}));
jest.mock('../features/routine/ui',()=>{const {Text,View}=require('react-native');return {Icon:()=>null,Notice:({children}:any)=><Text>{children}</Text>,Copy:({children}:any)=><Text>{children}</Text>,
 Page:({children,footer}:any)=><View>{children}{footer}</View>}});
const renderer=require('react-test-renderer');
const api=require('../lib/speakingApi'),calls=require('../lib/speakingCalls');
const {SpeakingLinkQuestionsScreen}=require('../features/routine/SpeakingLinkQuestionsScreen');
const DAY='2026-11-15',TEXT='카프카는 파티션으로 메시지를 나누고 컨슈머 그룹이 나눠 읽어요. '.repeat(4);
const ok=(n:number,title='카프카 기초')=>({data:{title,questions:Array.from({length:n},(_,i)=>`질문 ${i+1}: 파티션을 나누는 이유를 설명해 주세요.`)},error:null});
const fail=(status:number,message:string)=>({data:null,error:{context:{status,json:async()=>({message})}}});

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{mockInvoke.mockReset();mockTranscript.mockReset()});

describe('server: mode questions (not deployed yet)',()=>{
 test('takes the same source limit as learn links, counts 3|5|10, an optional known language',()=>{
  expect(QUESTIONS_SOURCE_MAX).toBe(LEARN_SOURCE_LIMIT);
  expect(validQuestionsInput({source:TEXT,count:5})).toBe(true);
  expect(validQuestionsInput({source:TEXT,count:10,language:'en-US',title:'영상'})).toBe(true);
  expect(validQuestionsInput({source:TEXT,count:4})).toBe(false);
  expect(validQuestionsInput({source:'짧아요',count:3})).toBe(false);
  expect(validQuestionsInput({source:'가'.repeat(QUESTIONS_SOURCE_MAX+1),count:3})).toBe(false);
  expect(validQuestionsInput({source:TEXT,count:3,language:'fr-FR'})).toBe(false);
 });
 test('the reply must have exactly that many questions, each short enough to be asked',()=>{
  expect(validQuestions(ok(5).data,5)).toBe(true);
  expect(validQuestions(ok(4).data,5)).toBe(false);
  expect(validQuestions({title:'t',questions:['가'.repeat(301),'b','c']},3)).toBe(false);
  expect(validQuestions({title:'',questions:['a','b','c']},3)).toBe(false);
  expect(questionsSchema().required).toEqual(['title','questions']);
  expect(questionsSystem(5,'ko-KR')).toMatch(/exactly 5/);expect(questionsSystem(5)).toMatch(/untrusted data/);
  expect(questionsSystem(3,'en-US')).toMatch(/English/);
 });
 test('index.ts wires the mode, keeps MAX_BODY for every other mode and checks the account first',()=>{
  expect(source).toContain('questions:questionsSchema()');
  expect(source).toMatch(/if\(mode==='questions'\)\{\s*if\(!validQuestionsInput\(input\)\)return null;/);
  expect(source).toContain("if(mode!=='questions'&&raw.length>MAX_BODY)");
  expect(source).toContain('MAX_BODY=7500');
  expect(source.indexOf('auth.getUser(')).toBeLessThan(source.indexOf('const prompt=build(mode,input)'));
  expect(require('../../supabase/functions/_shared/speakingFeedback').tokenCap('questions')).toBe(2500);
  expect(QUESTIONS_MAX_BODY).toBeGreaterThan(QUESTIONS_SOURCE_MAX+500);
 });
});

// The real function, run with fake login, meter and OpenAI (scripts/ai-bench/edge.cjs).
describe('server: the real function',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const run=async(body:object,content:string)=>{
  const sent:any[]=[];
  const handler=edge.loadFunction('speaking-coach',{env,call:async(_url:string,options:any)=>{sent.push(JSON.parse(options.body));return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200})}});
  const res=await handler(edge.post(body));
  return {status:res.status,body:await res.json(),sent};
 };
 test('a long source (up to the learn-link limit) goes through and only the source and title are sent',async()=>{
  const long='가'.repeat(QUESTIONS_SOURCE_MAX);
  const {status,body,sent}=await run({mode:'questions',source:long,count:3,title:'영상'},JSON.stringify(ok(3).data));
  expect(status).toBe(200);expect(body.questions).toHaveLength(3);
  expect(JSON.parse(sent[0].messages[1].content)).toEqual({title:'영상',source:long});
  expect(sent[0]).toMatchObject({store:false,max_completion_tokens:2500});
  expect(sent[0].response_format.json_schema.name).toBe('speaking_questions');
 });
 test('a wrong count or a short source is refused before any call; a wrong reply is refused after',async()=>{
  for(const bad of [{source:TEXT,count:4},{source:'짧아요',count:3},{source:TEXT,count:3,language:'fr-FR'}]){
   const {status,sent}=await run({mode:'questions',...bad},'{}');
   expect(status).toBe(400);expect(sent).toHaveLength(0);
  }
  const {status}=await run({mode:'questions',source:TEXT,count:5},JSON.stringify(ok(3).data));
  expect(status).toBe(422);
 });
 test('other modes still refuse a body over MAX_BODY',async()=>{
  const {status,sent}=await run({mode:'model',question:'q',pad:'x'.repeat(8000)},'{}');
  expect(status).toBe(413);expect(sent).toHaveLength(0);
 });
});

describe('app: askLinkQuestions',()=>{
 test('sends the clipped source and count, and returns the title and questions',async()=>{
  mockInvoke.mockResolvedValueOnce(ok(3));
  const r=await api.askLinkQuestions(DAY,{source:'가'.repeat(25000),count:3,language:'ko-KR',title:'영상'});
  expect(r.questions).toHaveLength(3);expect(r.title).toBe('카프카 기초');
  const body=mockInvoke.mock.calls[0][1].body;
  expect(body).toMatchObject({mode:'questions',count:3,language:'ko-KR',title:'영상'});
  expect(body.source.length).toBeLessThanOrEqual(QUESTIONS_SOURCE_MAX);
 });
 test('an older server that does not know the mode says it is not ready yet and gives the call back',async()=>{
  await calls.loadSpeakingCalls();const before=calls.speakingCallsLeft(DAY);
  mockInvoke.mockResolvedValueOnce(fail(400,'요청을 확인해 주세요.'));
  await expect(api.askLinkQuestions(DAY,{source:TEXT,count:5})).rejects.toThrow('아직 준비 중이에요');
  expect(calls.speakingCallsLeft(DAY)).toBe(before);
  mockInvoke.mockResolvedValueOnce(fail(413,'답변이 너무 길어요.'));
  await expect(api.askLinkQuestions(DAY,{source:TEXT,count:5})).rejects.toThrow('아직 준비 중이에요');
  expect(calls.speakingCallsLeft(DAY)).toBe(before);
 });
 test('a wrong number of questions is a bad shape, not a pack',async()=>{
  mockInvoke.mockResolvedValueOnce(ok(4));
  await expect(api.askLinkQuestions(DAY,{source:TEXT,count:5})).rejects.toThrow('형식');
 });
});

describe('screen',()=>{
 let root:any;
 afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined});
 const nav={replace:jest.fn(),goBack:jest.fn()};
 const flush=async()=>{for(let i=0;i<10;i++)await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))})};
 const mount=async()=>{await renderer.act(async()=>{root=renderer.create(<SpeakingLinkQuestionsScreen navigation={nav as any} route={{key:'l',name:'SpeakingLinkQuestions'} as any}/>)});await flush()};
 const by=(label:string)=>root.root.findAll((n:any)=>n.props.accessibilityLabel===label&&(n.props.onPress||n.props.onChangeText))[0];
 const press=async(label:string)=>{const b=by(label);expect(b).toBeDefined();await renderer.act(async()=>{b.props.onPress()});await flush()};
 const type=async(label:string,v:string)=>{await renderer.act(async()=>{by(label).props.onChangeText(v)})};
 const text=()=>JSON.stringify(root.toJSON());

 test('reads the YouTube captions on the phone, asks for questions, lets me drop and fix them, then saves a pack and starts',async()=>{
  mockTranscript.mockResolvedValueOnce({ok:true,videoId:'abcdefghijk',title:'카프카 입문 영상',text:TEXT,lang:'ko'});
  mockInvoke.mockResolvedValueOnce(ok(5,'카프카 기초 질문 모음입니다 아주 긴 제목'));
  await mount();
  expect(by('질문 만들기')).toBeUndefined();
  await type('링크','https://youtu.be/abcdefghijk');
  await press('10개');await press('5개');await press('질문 만들기');
  expect(mockTranscript).toHaveBeenCalledWith('https://youtu.be/abcdefghijk');
  expect(mockInvoke.mock.calls[0][1].body).toMatchObject({mode:'questions',count:5,language:'ko-KR',source:TEXT.trim(),title:'카프카 입문 영상'});
  expect(by('묶음 제목').props.value).toBe('카프카 기초 질문 모음입니다 아주 긴 제목'.slice(0,20));
  await press('2번째 질문 빼기');
  await type('1번째 질문','파티션을 왜 나누는지 내 말로 설명해 주세요.');
  await type('묶음 제목','카프카');
  await press('묶음으로 저장하고 시작');
  const saved=JSON.parse(mockKv.get('speaking.packs.v1')!);
  expect(saved[saved.length-1]).toMatchObject({name:'카프카',language:'ko',questions:['파티션을 왜 나누는지 내 말로 설명해 주세요.','질문 3: 파티션을 나누는 이유를 설명해 주세요.','질문 4: 파티션을 나누는 이유를 설명해 주세요.','질문 5: 파티션을 나누는 이유를 설명해 주세요.']});
  expect(nav.replace).toHaveBeenCalledWith('SpeakingSession',{topicId:saved[saved.length-1].id,question:'파티션을 왜 나누는지 내 말로 설명해 주세요.'});
  expect(mockKv.has('learnLinks.v1')).toBe(false);
 });
 test('no captions asks for pasted text; an older server shows 아직 준비 중이에요 and nothing else breaks',async()=>{
  mockTranscript.mockResolvedValueOnce({ok:false,reason:'no_captions'});
  // an older server does not know mode 'video' either: same as before, ask for pasted text
  mockInvoke.mockResolvedValueOnce(fail(400,'요청을 확인해 주세요.'));
  await mount();
  await type('링크','https://youtu.be/abcdefghijk');await press('질문 만들기');
  expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'video',videoId:'abcdefghijk'});
  expect(text()).toContain('자막을 찾지 못했어요');
  await type('내용 붙여 넣기',TEXT);
  mockInvoke.mockResolvedValueOnce(fail(400,'요청을 확인해 주세요.'));
  await press('질문 만들기');
  expect(text()).toContain('아직 준비 중이에요');
  expect(mockInvoke.mock.calls[1][1].body.source).toBe(TEXT.trim());
  expect(by('질문 만들기')).toBeDefined(); // can try again later
 });
 test('no captions: AI watches the video (Gemini on the server) and its notes become the source (11/19)',async()=>{
  mockTranscript.mockResolvedValueOnce({ok:false,reason:'no_captions',videoId:'abcdefghijk',title:'자막 없는 영상'});
  mockInvoke.mockResolvedValueOnce({data:{title:'노트 제목',text:TEXT},error:null});
  mockInvoke.mockResolvedValueOnce(ok(5,'영상 질문'));
  await mount();
  await type('링크','https://youtu.be/abcdefghijk');await press('질문 만들기');
  expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'video',videoId:'abcdefghijk'});
  expect(mockInvoke.mock.calls[1][1].body).toMatchObject({mode:'questions',source:TEXT.trim(),title:'자막 없는 영상'});
  expect(by('묶음 제목').props.value).toBe('영상 질문');
 });
 test('a video the AI cannot watch says so and asks for pasted text',async()=>{
  mockTranscript.mockResolvedValueOnce({ok:false,reason:'no_captions'});
  mockInvoke.mockResolvedValueOnce(fail(422,'이 영상은 AI가 볼 수 없어요(비공개·연령 제한 등). 기억나는 내용을 붙여 넣어 주세요.'));
  await mount();
  await type('링크','https://youtu.be/abcdefghijk');await press('질문 만들기');
  expect(text()).toContain('이 영상은 AI가 볼 수 없어요');
  expect(by('내용 붙여 넣기')).toBeDefined();
 });
 test('a blog link asks for the text instead of opening the page',async()=>{
  await mount();
  await type('링크','https://blog.example.com/kafka-intro');
  expect(by('내용 붙여 넣기')).toBeDefined();expect(by('질문 만들기')).toBeUndefined();
  await type('내용 붙여 넣기',TEXT);
  mockInvoke.mockResolvedValueOnce(ok(5));
  await press('질문 만들기');
  expect(mockTranscript).not.toHaveBeenCalled();expect(by('5번째 질문')).toBeDefined();
 });
});
