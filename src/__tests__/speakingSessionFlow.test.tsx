import React from 'react';
import {emptyData,routineDay} from '../lib/routineModel';
import {emptyArchive,questionKey,upsertAttempt} from '../lib/speakingArchive';
import {speakingRecords,spokenChars} from '../lib/speaking';
import {startSpeakingCapture} from '../lib/speakingCapture';
import {askModelAnswer,askTopicQuestion,coachSpeakingAnswer,checkSpeakingFollowUp} from '../lib/speakingApi';
import {keepAudio} from '../lib/speakingArchiveStore';
import {SpeakingSessionScreen} from '../features/routine/SpeakingSessionScreen';
const renderer=require('react-test-renderer');

const DAY=routineDay();
const mockStore:{data:any;listeners:Set<()=>void>}={data:null,listeners:new Set()};
const mockArchive:{a:any;hook?:any;listeners:Set<()=>void>}={a:null,listeners:new Set()};
const mockCalls={left:100,fail:false};
const mockKv=new Map<string,string>();
let mockSeq=0;
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockKv.get(k)??null,setItem:async(k:string,v:string)=>{mockKv.set(k,v)},removeItem:async(k:string)=>{mockKv.delete(k)}}}));
jest.mock('expo-crypto',()=>({randomUUID:()=>`rec-${++mockSeq}`}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:()=>{}}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('dark')}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children}:any)=><View>{children}</View>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../features/routine/ExperienceModal',()=>{const {View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible===false?null:<View>{children}</View>}});
jest.mock('../features/routine/InfoTip',()=>({InfoTip:()=>null}));
jest.mock('../features/routine/SpeakingHome',()=>({SpeakingProgress:()=>null}));
jest.mock('../features/routine/RoutineProvider',()=>{const React=require('react');return {useRoutine:()=>{
 const [,set]=React.useState(0);
 React.useEffect(()=>{const l=()=>set((n:number)=>n+1);mockStore.listeners.add(l);return ()=>{mockStore.listeners.delete(l)}},[]);
 return {data:mockStore.data,dayKey:require('../lib/routineModel').routineDay(),ready:true,update:async(fn:any)=>{if(mockCalls.fail){mockCalls.fail=false;throw new Error('x')}mockStore.data=fn(mockStore.data);mockStore.listeners.forEach(l=>l())}};
}}});
jest.mock('../lib/speakingArchiveStore',()=>{const React=require('react');return {
 loadArchive:async()=>mockArchive.a,
 updateArchive:async(fn:any)=>{mockArchive.a=fn(mockArchive.a);mockArchive.listeners.forEach(l=>l());return mockArchive.a},
 updateArchiveWith:async(recs:any,fn:any)=>{mockArchive.a=fn(jest.requireActual('../lib/speakingArchive').addMissingRecords(mockArchive.a,recs));mockArchive.listeners.forEach(l=>l());return mockArchive.a},
 ensureSpeakingArchiveMigrated:async()=>{},
 useSpeakingArchive:()=>{const [,set]=React.useState(0);React.useEffect(()=>{const l=()=>set((n:number)=>n+1);mockArchive.listeners.add(l);return ()=>{mockArchive.listeners.delete(l)}},[]);return {archive:mockArchive.hook??mockArchive.a,ready:!mockArchive.hook,update:async()=>{}}},
 keepAudio:jest.fn(async(id:string,day:string,uris:string[])=>uris.map((_u,i)=>({file:`녹음/${day}/${id}-${i+1}.wav`,bytes:10}))),
};});
jest.mock('../lib/speakingCapture',()=>({SPEAKING_SAMPLE:false,speakingCaptureAvailable:()=>true,startSpeakingCapture:jest.fn()}));
// 11/16 질문 읽어 주기: 서버·파일·소리는 lib 시험(questionVoice.test.ts)에서 보고, 여기서는 화면이 언제 읽고 멈추는지만 본다.
const mockVoice={plays:[] as string[][],stops:0,disposed:0,radio:false};
jest.mock('../lib/questionVoice',()=>({radioPlayingNow:()=>mockVoice.radio,createQuestionVoice:(_o:symbol,onState:(s:string)=>void)=>({play:async(t:string,l:string)=>{mockVoice.plays.push([t,l]);onState('playing')},stop:async()=>{mockVoice.stops++;onState('idle')},dispose:()=>{mockVoice.disposed++}})}));
jest.mock('../lib/speakingCalls',()=>({loadSpeakingCalls:async()=>{},speakingCallsLeft:()=>mockCalls.left}));
jest.mock('../lib/speakingApi',()=>({clipPrevious:(t:string)=>t,askTopicQuestion:jest.fn(),coachSpeakingAnswer:jest.fn(),askModelAnswer:jest.fn(),checkSpeakingFollowUp:jest.fn()}));
jest.mock('../features/routine/ui',()=>{
 const React=require('react'),{Text,View}=require('react-native');return {
 Icon:()=>null,Page:({children,right,footer}:any)=><View>{right}{children}{footer}</View>,CardView:({children}:any)=><View>{children}</View>,Copy:({children}:any)=><Text>{children}</Text>,Notice:({children}:any)=><Text>{children}</Text>,LoadingState:({label}:any)=><Text>{label}</Text>,
 Field:({label,value,onChangeText,helper}:any)=><View testID={label} value={value} onChangeText={onChangeText}><Text>{helper}</Text></View>,
 Action:({label,onPress,disabled,accessibilityLabel}:any)=><View testID={accessibilityLabel??label} onTouchEnd={disabled?undefined:onPress}><Text>{label}</Text></View>,Link:({label,onPress,disabled}:any)=><View testID={label} onTouchEnd={disabled?undefined:onPress}><Text>{label}</Text></View>,
};});

type Cap={onText:(t:string)=>void;onStopped:(r:string)=>void;opts:any;text:string};
let caps:Cap[]=[];
const capture=startSpeakingCapture as jest.Mock,coach=coachSpeakingAnswer as jest.Mock,model=askModelAnswer as jest.Mock,followCheck=checkSpeakingFollowUp as jest.Mock;
const TOPIC='executive-interview',Q='협업에서 생긴 어려움을 해결한 경험이 있나요?',KEY=questionKey(TOPIC,Q);
const HEARD='오늘은 협업에서 생긴 어려움을 해결한 경험을 말씀드리겠습니다',EDITED='오늘은 다른 팀과 협업하며 생긴 일정 문제를 해결한 경험을 말씀드리겠습니다';
const IMPROVED='다른 팀과 일정을 맞추려고 매주 짧게 만났어요';
const MODEL='협업이 어려웠던 순간에 저는 먼저 서로의 목표를 정리했습니다';
const nav={replace:jest.fn(),goBack:jest.fn(),navigate:jest.fn()};

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{
 mockStore.data=emptyData();mockArchive.a=emptyArchive();mockArchive.hook=undefined;mockCalls.left=100;mockCalls.fail=false;mockKv.clear();require('../lib/speakingDraft').resetDraftCache();caps=[];mockSeq=0;mockVoice.plays=[];mockVoice.stops=0;mockVoice.disposed=0;mockVoice.radio=false;jest.clearAllMocks();
 capture.mockImplementation(async(_k:string,_l:string,onText:any,onStopped:any,_h:any,opts:any)=>{const c:Cap={onText,onStopped,opts,text:''};caps.push(c);return async()=>({text:c.text,audio:opts?.record?['file:///tmp/part-1.wav']:[]})});
 coach.mockResolvedValue({feedback:{good:'좋았어요',missed:'숫자가 없어요',followUp:'왜 그렇게 했나요?'},verdict:{relevant:true,repetitive:false},improved:IMPROVED,scores:{content:4,structure:3,delivery:5},progress:'지난번보다 구체적이에요'});
 model.mockResolvedValue({model:MODEL});
 followCheck.mockResolvedValue({relevant:true,repetitive:false});
});
let root:any;
afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined});

const flush=async()=>{for(let i=0;i<20;i++)await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))})};
async function mount(params:any){await renderer.act(async()=>{root=renderer.create(<SpeakingSessionScreen route={{key:'s',name:'SpeakingSession',params} as any} navigation={nav as any}/>)});await flush();}
const named=(id:string)=>(n:any)=>n.props.testID===id||n.props.accessibilityLabel===id;
const has=(id:string)=>root.root.findAll(named(id)).length>0;
/** The control with this name that can be pressed now (a disabled one has no handler). */
const tappable=(id:string)=>root.root.findAll((n:any)=>named(id)(n)&&(typeof n.props.onTouchEnd==='function'||typeof n.props.onPress==='function'))[0];
const tap=(b:any)=>(b.props.onTouchEnd??b.props.onPress)();
async function press(id:string){const b=tappable(id);expect(b).toBeDefined();await renderer.act(async()=>{tap(b)});await flush();}
async function say(text:string){const c=caps[caps.length-1];await renderer.act(async()=>{c.text=text;c.onText(text)});}
async function edit(text:string){const f=root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0];await renderer.act(async()=>{f.props.onChangeText(text)});}
const text=()=>JSON.stringify(root.toJSON());
const rec=()=>speakingRecords(mockStore.data)[0];
async function remount(params:any){await renderer.act(async()=>root.unmount());root=undefined;await mount(params);}
async function setData(fn:(d:any)=>any){await renderer.act(async()=>{mockStore.data=fn(mockStore.data);mockStore.listeners.forEach(l=>l())});}
const addDays=(day:string,n:number)=>{const [y,m,d]=day.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)};
async function answerAndSend(heard=HEARD,edited=EDITED){await press('말로 답하기');await say(heard);await press('다 말했어요');await edit(edited);await press('보내기');}

describe('speaking session flow',()=>{
 it('an AI-question topic restores its draft question and never fetches a new one',async()=>{
  mockKv.set('speaking.draft.v1',JSON.stringify({kind:'answer',heard:HEARD,text:EDITED,seconds:5,audio:[],topicId:'tech-interview',question:'복원된 질문?'}));
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:'새 질문?'});
  await mount({topicId:'tech-interview'});
  expect(askTopicQuestion).not.toHaveBeenCalled();
  expect(root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0].props.value).toBe(EDITED);
  await press('보내기');
  expect(coach.mock.calls[0][1]).toBe('복원된 질문?');
 });
 it('with no draft an AI-question topic still fetches its question once',async()=>{
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:'새 질문?'});
  await mount({topicId:'tech-interview'});
  expect(askTopicQuestion).toHaveBeenCalledTimes(1);expect(text()).toContain('새 질문?');
 });
 it('says so when some recordings could not be kept',async()=>{
  (keepAudio as jest.Mock).mockResolvedValueOnce([]);
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(text()).toContain('녹음 일부를 찾지 못했어요');
 });
 it('keeps the spoken answer on the phone until the save went through, and brings it back',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');await edit(EDITED);
  expect(JSON.parse(mockKv.get('speaking.draft.v1')!)).toMatchObject({kind:'answer',heard:HEARD,text:EDITED,topicId:TOPIC,question:Q,audio:['file:///tmp/part-1.wav']});
  await remount({topicId:TOPIC,question:Q});
  expect(root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0].props.value).toBe(EDITED);
  await press('보내기');
  expect(mockKv.has('speaking.draft.v1')).toBe(false);expect(rec()).toMatchObject({answer:EDITED});
 });
 it('a failed save brings the draft back instead of losing it',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');await edit(EDITED);
  mockCalls.fail=true;await press('보내기');
  expect(root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0].props.value).toBe(EDITED);
  expect(mockKv.has('speaking.draft.v1')).toBe(true);expect(speakingRecords(mockStore.data)).toHaveLength(0);
 });
 it('닫기 on the edit step asks first; 버리기 clears the draft',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');
  await press('닫기');expect(text()).toContain('말한 내용을 버릴까요?');expect(nav.goBack).not.toHaveBeenCalled();
  await press('계속 고치기');expect(text()).not.toContain('말한 내용을 버릴까요?');
  await press('닫기');await press('버리기');
  expect(nav.goBack).toHaveBeenCalled();expect(mockKv.has('speaking.draft.v1')).toBe(false);
 });
 it('다시 말하기 keeps the draft when the microphone will not start',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');
  capture.mockRejectedValue(new Error('no mic'));
  await press('다시 말하기');
  expect(root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0].props.value).toBe(HEARD);
  expect(mockKv.has('speaking.draft.v1')).toBe(true);
 });
 it('starts with the question param, hides 다른 질문, and saves the edited text while counting what was heard',async()=>{
  await mount({topicId:TOPIC,question:Q});
  expect(text()).toContain(Q);expect(has('다른 질문')).toBe(false);
  await press('말로 답하기');
  expect(capture.mock.calls[0][5]).toEqual({record:true});
  await say(HEARD);await press('다 말했어요');
  expect(root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0].props.value).toBe(HEARD);
  await edit(EDITED);await press('보내기');
  expect(rec()).toMatchObject({question:Q,answer:EDITED,answerChars:spokenChars(HEARD)});
  expect(coach).toHaveBeenCalledWith(DAY,Q,EDITED,expect.anything(),undefined);
  const t=mockArchive.a.attempts[0];
  expect(t).toMatchObject({id:rec().id,answer:EDITED,spoken:HEARD,answerChars:spokenChars(HEARD),improved:IMPROVED,scores:{content:4,structure:3,delivery:5}});
  expect(keepAudio).toHaveBeenCalledWith(rec().id,rec().day,['file:///tmp/part-1.wav']);
  expect(t.audio).toHaveLength(1);
  expect(text()).toContain('지난번보다 구체적이에요');
  expect(text()).not.toContain(IMPROVED);
  await press('고친 답');expect(text()).toContain(IMPROVED);
  await press('내 말');expect(text()).toContain(EDITED);
 });
 it('다시 말하기 drops the heard text and listens again',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');
  await press('다시 말하기');
  expect(capture).toHaveBeenCalledTimes(2);expect(has('받아 적은 글 고치기')).toBe(false);expect(text()).not.toContain(HEARD);
  expect(speakingRecords(mockStore.data)).toHaveLength(0);
 });
 it('passes the previous attempt answer to the coach',async()=>{
  mockArchive.a=upsertAttempt(emptyArchive(),{id:'old',at:'2026-11-01T00:00:00.000Z',day:'2026-11-01',topicId:TOPIC,topicTitle:'임원 면접',question:Q,answer:'지난번 답이에요',answerChars:7,seconds:30});
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(coach.mock.calls[0][4]).toBe('지난번 답이에요');
 });
 it('asks the model answer once per question and keeps it in the archive',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(model).toHaveBeenCalledTimes(1);expect(model.mock.calls[0][1]).toBe(Q);
  expect(mockArchive.a.questions[KEY].model).toBe(MODEL);await press('모범답안');expect(text()).toContain(MODEL);
  // A second answer to the same question, on a new screen, uses the kept model answer.
  await remount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(coach).toHaveBeenCalledTimes(2);expect(model).toHaveBeenCalledTimes(1);await press('모범답안');expect(text()).toContain(MODEL);
 });
 it('a double tap on 모범답안 다시 받기 asks only once',async()=>{
  model.mockRejectedValueOnce(new Error('x'));
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  let release!:(v:any)=>void;model.mockImplementationOnce(()=>new Promise(r=>{release=r}));
  await press('모범답안');
  const link=tappable('모범답안 다시 받기');
  await renderer.act(async()=>{tap(link);tap(link)});
  await flush();
  expect(model).toHaveBeenCalledTimes(2);expect(has('모범답안 다시 받기')).toBe(false);expect(text()).toContain('모범답안을 받고 있어요');
  await renderer.act(async()=>{release({model:MODEL})});await flush();
  expect(text()).toContain(MODEL);expect(model).toHaveBeenCalledTimes(2);
 });
 it('skips the automatic model answer when no AI calls are left',async()=>{
  coach.mockImplementationOnce(async()=>{mockCalls.left=0;return {feedback:{good:'좋았어요',missed:'m',followUp:'f?'},verdict:{relevant:true,repetitive:false}}});
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(text()).toContain('좋았어요');expect(model).not.toHaveBeenCalled();
 });
 it('does not ask for a model answer the archive already has',async()=>{
  let a=upsertAttempt(emptyArchive(),{id:'old',at:'2026-11-01T00:00:00.000Z',day:'2026-11-01',topicId:TOPIC,topicTitle:'임원 면접',question:Q,answer:'지난번 답',answerChars:5,seconds:30});
  a={...a,questions:{...a.questions,[KEY]:{...a.questions[KEY],model:'저장된 모범답안'}}};mockArchive.a=a;
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(model).not.toHaveBeenCalled();await press('모범답안');expect(text()).toContain('저장된 모범답안');
 });
 it('shows the feedback and a retry link when the model answer fails',async()=>{
  model.mockRejectedValueOnce(new Error('x'));
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(text()).toContain('좋았어요');await press('모범답안');expect(has('모범답안 다시 받기')).toBe(true);
  await press('모범답안 다시 받기');
  expect(model).toHaveBeenCalledTimes(2);expect(text()).toContain(MODEL);
 });
 it('reading aloud credits once per kind, with recording off',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  const before=caps.length;
  await press('고친 답');
  await press('고친 버전 소리 내어 따라 읽기');
  expect(caps.length).toBe(before+1);expect(caps[caps.length-1].opts).toEqual({record:false});
  await say(IMPROVED);await press('다 읽었어요');
  const first=rec().readAloud?.improved;
  expect(first?.chars).toBe(spokenChars(IMPROVED));
  expect(mockArchive.a.attempts[0].readAloud).toEqual({improved:100});
  expect(text()).toContain('100%');
  await press('고친 버전 소리 내어 따라 읽기');
  expect(text()).toContain('이번 회차에서 이미 인정됐어요');
  await say('다른 팀과');await press('다 읽었어요');
  expect(rec().readAloud?.improved).toEqual(first);
  expect(text()).toContain('이번 회차에서 이미 인정됐어요');
  expect(root.root.findAll((n:any)=>n.props.accessibilityRole==='tab'&&n.props.accessibilityLabel==='고친 답')[0].props.accessibilityValue).toEqual({text:'따라 읽기 인정됨'});
  await press('모범답안');
  await press('모범답안 소리 내어 따라 읽기');await say(MODEL);await press('다 읽었어요');
  expect(rec().readAloud?.model?.chars).toBe(spokenChars(MODEL));
  expect(mockArchive.a.attempts[0].readAloud.model).toBe(100);
 });
 it('read-aloud waits while the focus timer runs, like answering',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  await setData(d=>({...d,bookTimer:{phase:'focus'}}));
  const before=capture.mock.calls.length;
  await press('고친 답');
  expect(has('고친 버전 소리 내어 따라 읽기')).toBe(true);expect(tappable('고친 버전 소리 내어 따라 읽기')).toBeUndefined();
  expect(text()).toContain('공부 타이머가 진행 중이에요');
  expect(capture.mock.calls.length).toBe(before);
 });
 it('a double tap on read-aloud starts one capture',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  await press('고친 답');
  const before=capture.mock.calls.length,b=tappable('고친 버전 소리 내어 따라 읽기');
  await renderer.act(async()=>{tap(b);tap(b)});await flush();
  expect(capture.mock.calls.length).toBe(before+1);
 });
 it('a double tap on 말로 답하기 starts one capture',async()=>{
  await mount({topicId:TOPIC,question:Q});
  const b=tappable('말로 답하기');
  await renderer.act(async()=>{tap(b);tap(b)});await flush();
  expect(capture).toHaveBeenCalledTimes(1);
 });
 it('reads the recording setting from the store, not the hook default',async()=>{
  mockArchive.a={...emptyArchive(),settings:{record:false}};mockArchive.hook=emptyArchive();
  await mount({topicId:TOPIC,question:Q});await press('말로 답하기');
  expect(capture.mock.calls[0][5]).toEqual({record:false});
 });
 it('falls back to no recording when starting with recording fails',async()=>{
  capture.mockRejectedValueOnce(new Error('no recorder'));
  await mount({topicId:TOPIC,question:Q});await press('말로 답하기');
  expect(capture).toHaveBeenCalledTimes(2);
  expect(capture.mock.calls[0][5]).toEqual({record:true});expect(capture.mock.calls[1][5]).toEqual({record:false});
  expect(has('다 말했어요')).toBe(true);
 });
 it('does not record when the archive setting is off',async()=>{
  mockArchive.a={...emptyArchive(),settings:{record:false}};
  await mount({topicId:TOPIC,question:Q});await press('말로 답하기');
  expect(capture.mock.calls[0][5]).toEqual({record:false});
 });
 it('edits the follow-up too, settles, and offers the same question and the practice mark',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  const LONG=HEARD+' '+'가나다라'.repeat(65);
  await press('되묻는 질문에 답하기');await say(LONG);await press('다 말했어요');
  await edit('되묻는 질문에 고쳐 쓴 답변입니다 일정이 밀려서 그랬어요');await press('보내기');
  const r=rec();
  expect(r).toMatchObject({status:'settled',followUpAnswer:'되묻는 질문에 고쳐 쓴 답변입니다 일정이 밀려서 그랬어요',followUpChars:spokenChars(LONG)});
  expect(mockArchive.a.attempts[0]).toMatchObject({followUpAnswer:r.followUpAnswer,creditedChars:r.creditedChars,minutes:r.minutes});
  expect(nav.replace).toHaveBeenCalledWith('EarnedReward',expect.objectContaining({id:r.id,kind:'speaking'}));
  await press('다시 연습할래요');
  expect(mockArchive.a.questions[KEY]).toMatchObject({marked:true,reviewStage:0,dueDay:addDays(DAY,3)});
  await press('다시 연습 표시 풀기');
  expect(mockArchive.a.questions[KEY].marked).toBeUndefined();expect(mockArchive.a.questions[KEY].dueDay).toBeUndefined();
  await press('다시 연습할래요');
  await press('결과 메뉴');await press('같은 질문 다시 답하기');
  expect(nav.replace).toHaveBeenLastCalledWith('SpeakingSession',{topicId:TOPIC,question:Q});
 });
 it('finishing a due marked question moves it to the 7-day review',async()=>{
  const a=upsertAttempt(emptyArchive(),{id:'old',at:'2026-11-01T00:00:00.000Z',day:'2026-11-01',topicId:TOPIC,topicTitle:'임원 면접',question:Q,answer:'지난번 답',answerChars:5,seconds:30});
  mockArchive.a={...a,questions:{...a.questions,[KEY]:{...a.questions[KEY],marked:true,reviewStage:0,dueDay:addDays(DAY,-1)}}};
  await mount({topicId:TOPIC,question:Q});await answerAndSend();await press('건너뛰고 마치기');
  expect(rec().status).toBe('settled');
  expect(mockArchive.a.questions[KEY]).toMatchObject({marked:true,reviewStage:1,dueDay:addDays(DAY,7)});
 });
});

describe('speaking session · new design (11/15)',()=>{
 it('A안: 이어 말하기 adds to the fixed text in place; the reward still counts only what was heard',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');
  expect(text()).toContain('글자를 누르면 고쳐요');
  await edit(EDITED);
  await press('이어 말하기');
  expect(capture).toHaveBeenCalledTimes(2);
  // the stored draft stays until the new one replaces it
  expect(JSON.parse(mockKv.get('speaking.draft.v1')!)).toMatchObject({text:EDITED});
  expect(text()).toContain('다른 팀과 협업하며');
  await say('그래서 매주 만났습니다');await press('다 말했어요');
  const field=root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0];
  expect(field.props.value).toBe(EDITED+' 그래서 매주 만났습니다');
  await press('보내기');
  expect(rec()).toMatchObject({answer:EDITED+' 그래서 매주 만났습니다',answerChars:spokenChars(HEARD+' 그래서 매주 만났습니다')});
  expect(mockArchive.a.attempts[0].audio).toHaveLength(2);
 });
 it('잠시 멈춤 holds what was heard; the middle button carries on and 다 말했어요 still finishes',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);
  await press('잠시 멈춤');
  expect(text()).toContain('잠시 멈췄어요');expect(has('이어서 말하기')).toBe(true);
  await press('이어서 말하기');
  expect(capture).toHaveBeenCalledTimes(2);
  await say('더 말했어요');await press('다 말했어요');
  expect(root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0].props.value).toBe(HEARD+' 더 말했어요');
 });
 it('✕ while speaking asks first, then drops what was heard and leaves',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);
  await press('닫기');expect(text()).toContain('말한 내용을 버릴까요?');
  await press('계속 말하기');expect(text()).not.toContain('말한 내용을 버릴까요?');expect(nav.goBack).not.toHaveBeenCalled();
  await press('닫기');await press('버리기');
  expect(nav.goBack).toHaveBeenCalled();expect(mockKv.has('speaking.draft.v1')).toBe(false);expect(speakingRecords(mockStore.data)).toHaveLength(0);
 });
 it('the result opens on 코치 and shows one tab at a time; the first result animates, a reopened record does not',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  const tabs=()=>root.root.findAll((n:any)=>n.props.accessibilityRole==='tab'&&typeof n.props.onPress==='function').map((n:any)=>[n.props.accessibilityLabel,n.props.accessibilityState.selected]);
  expect(tabs()).toEqual([['코치',true],['고친 답',false],['모범답안',false],['내 말',false]]);
  expect(text()).toContain('왜 그렇게 했나요?');expect(text()).not.toContain(MODEL);
  const result=()=>root.root.findAll((n:any)=>typeof n.props.animate!=='undefined'&&n.props.earnText)[0];
  expect(result().props.animate).toBe(rec().id+':answered');
  // the hero counts what was heard, like the reward
  expect(result().props.earnText).toBe(spokenChars(HEARD).toLocaleString('ko-KR')+'자 말했어요');
  await press('모범답안');expect(text()).toContain(MODEL);expect(text()).not.toContain('왜 그렇게 했나요?');
  await remount({recordId:rec().id});
  expect(result().props.animate).toBeNull();
 });
 it('a double tap on 보내기 saves one answer and asks the coach once',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('말로 답하기');await say(HEARD);await press('다 말했어요');
  const b=tappable('보내기');
  await renderer.act(async()=>{tap(b);tap(b)});await flush();
  expect(speakingRecords(mockStore.data)).toHaveLength(1);expect(coach).toHaveBeenCalledTimes(1);
 });
 it('처음부터 restarts reading without crediting what was read so far',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  await press('고친 답');await press('고친 버전 소리 내어 따라 읽기');
  await say('다른 팀과');
  await press('처음부터');
  expect(caps.length).toBe(3);expect(rec().readAloud?.improved).toBeUndefined();
  await say(IMPROVED);await press('다 읽었어요');
  expect(rec().readAloud?.improved?.chars).toBe(spokenChars(IMPROVED));
 });
});

describe('speaking session · 질문 읽어 주기 (11/16)',()=>{
 it('reads a new question once by itself, in the topic language',async()=>{
  await mount({topicId:TOPIC,question:Q});
  expect(mockVoice.plays).toEqual([[Q,'ko-KR']]);
  expect(has('질문 듣기')).toBe(false); // while playing the button is the stop button
  expect(has('질문 읽기 멈추기')).toBe(true);expect(text()).toContain('읽는 중');
 });
 it('with 질문 읽어 주기 off it never reads by itself, but the speaker button still does',async()=>{
  mockArchive.a={...emptyArchive(),settings:{record:true,readQuestion:false}};
  await mount({topicId:TOPIC,question:Q});
  expect(mockVoice.plays).toEqual([]);
  await press('질문 듣기');
  expect(mockVoice.plays).toEqual([[Q,'ko-KR']]);
 });
 it('waits for the setting to load before reading, and skips while a radio is playing',async()=>{
  mockArchive.hook=emptyArchive(); // archive not ready yet
  await mount({topicId:TOPIC,question:Q});
  expect(mockVoice.plays).toEqual([]);
  await remount({topicId:TOPIC,question:Q});expect(mockVoice.plays).toEqual([]);
  mockVoice.radio=true;mockArchive.hook=undefined;
  await remount({topicId:TOPIC,question:Q});
  expect(mockVoice.plays).toEqual([]);expect(has('질문 듣기')).toBe(true);
 });
 it('tapping the mic ends the question voice (the capture also takes the audio lane first, see questionVoice.test)',async()=>{
  await mount({topicId:TOPIC,question:Q});
  expect(mockVoice.disposed).toBe(0);
  await press('말로 답하기');
  expect(caps.length).toBe(1);
  expect(mockVoice.disposed).toBe(1); // the question view is gone: its voice is stopped and released
  expect(has('질문 듣기')||has('질문 읽기 멈추기')).toBe(false);
 });
});

describe('speaking session · 답 가이드·질문 범위·요미가나 (11/16)',()=>{
 const switchTo=async(id:string,on:boolean)=>{const sw=root.root.findAll((n:any)=>n.props.testID===id&&typeof n.props.onValueChange==='function')[0];expect(sw).toBeDefined();await renderer.act(async()=>{sw.props.onValueChange(on)});await flush();};
 const JA_Q='週末はどう過ごしますか。',JA_RUBY=[{t:'週末',r:'しゅうまつ',lv:'h',m:'주말'},{t:'はどう'},{t:'過',r:'す',lv:'h',m:'보내다'},{t:'ごしますか。'}];
 it('shows the structure chips under the question, hides them while speaking, and the ⋯ menu turns them off',async()=>{
  await mount({topicId:TOPIC,question:Q});
  expect(has('structure-chips')).toBe(true);
  expect(text()).toContain('경험 하나');expect(text()).toContain('1분~1분 30초');
  expect(has('말하기 도움말')).toBe(false);
  await press('질문 메뉴');
  expect(text()).toContain('답 가이드 보기');expect(text()).not.toContain('질문 범위 바꾸기');expect(text()).not.toContain('요미가나');
  await switchTo('짜임 칩 보이기',false);
  expect(mockArchive.a.settings.structureChips).toBe(false);expect(has('structure-chips')).toBe(false);
  await switchTo('짜임 칩 보이기',true);
  expect(has('structure-chips')).toBe(true);
  await switchTo('질문 읽어 주기',false);
  expect(mockArchive.a.settings.readQuestion).toBe(false);
  await press('질문 메뉴 닫기');
  await press('말로 답하기');
  expect(has('structure-chips')).toBe(false);
 });
 it('the ⋯ menu opens the answer guide sheet and keeps the old help lines',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('질문 메뉴');await press('답 가이드 보기');
  expect(text()).toContain('임원 면접 답 가이드');expect(text()).toContain('길이 1분~1분 30초(약 350~450자).');
  await press('답 가이드 닫기');
  await press('질문 메뉴');await press('말하기 도움말');
  expect(text()).toContain('정답 여부로 깎지 않아요.');
 });
 it('an AI topic sends its topic id and the saved scope (with recent questions), shows it on the card, and the ⋯ menu changes it',async()=>{
  const {setTopicScope}=require('../lib/speakingSettings');
  mockArchive.a=upsertAttempt(setTopicScope(emptyArchive(),'tech-interview',{chips:['네트워크','데이터베이스'],level:'신입'}),{id:'old',at:'2026-11-01T01:00:00.000Z',day:'2026-11-01',topicId:'tech-interview',topicTitle:'기술 면접',question:'TCP와 UDP의 차이는?',answer:'답',answerChars:10,seconds:5});
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:'인덱스의 원리는?'});
  await mount({topicId:'tech-interview'});
  expect((askTopicQuestion as jest.Mock).mock.calls[0][1]).toMatchObject({topicId:'tech-interview',topic:'기술 면접',scope:{chips:['네트워크','데이터베이스'],level:'신입',avoid:['TCP와 UDP의 차이는?']}});
  expect(text()).toContain('범위: 네트워크 · 데이터베이스 · 신입');
  await press('질문 메뉴');await press('질문 범위 바꾸기');
  await press('보안');
  expect(require('../lib/speakingSettings').topicScopeSetting(mockArchive.a,'tech-interview').chips).toEqual(['네트워크','데이터베이스','보안']);
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:'XSS를 막는 법은?'});
  await press('이 범위로 새 질문 받기');
  expect(askTopicQuestion).toHaveBeenCalledTimes(2);
  expect((askTopicQuestion as jest.Mock).mock.calls[1][1]).toMatchObject({avoid:'인덱스의 원리는?',scope:{chips:['네트워크','데이터베이스','보안']}});
  expect(text()).toContain('XSS를 막는 법은?');
 });
 it('내 프로젝트 설명 asks only with saved project notes, and sends them',async()=>{
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:'왜 Supabase를 골랐나요?'});
  await mount({topicId:'my-project'});
  expect(askTopicQuestion).not.toHaveBeenCalled();expect(text()).toContain('프로젝트 메모를 먼저 적어 주세요');
  await renderer.act(async()=>root.unmount());root=undefined;
  mockArchive.a=require('../lib/speakingSettings').setTopicProjects(emptyArchive(),'my-project',['가게 예약 앱']);
  await mount({topicId:'my-project'});
  expect((askTopicQuestion as jest.Mock).mock.calls[0][1]).toMatchObject({topicId:'my-project',projects:['가게 예약 앱']});
 });
 it('Japanese: the question has furigana (hard kanji only by default), a tapped word shows its meaning, the level is in the ⋯ menu, and the question ruby is kept',async()=>{
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:JA_Q,questionRuby:JA_RUBY});
  await mount({topicId:'japanese'});
  expect((askTopicQuestion as jest.Mock).mock.calls[0][1]).toMatchObject({topicId:'japanese',language:'ja-JP'});
  expect(has('question-ruby')).toBe(true);expect(text()).toContain('しゅうまつ');
  await press('ruby-word:週末');
  expect(has('ruby-bubble')).toBe(true);expect(text()).toContain('주말');
  await press('단어 뜻 닫기');
  await press('질문 메뉴');
  expect(text()).toContain('요미가나');
  await press('요미가나 끄기');
  expect(mockArchive.a.settings.furigana).toBe('off');expect(has('ruby-word:週末')).toBe(false);expect(has('question-ruby')).toBe(true);
  await press('질문 메뉴 닫기');
  await answerAndSend('週末はたいてい家で料理をしたり友達と映画を見たりします','週末はたいてい家で料理をしたり友達と映画を見たりします');
  const key=questionKey('japanese',JA_Q);
  expect(mockArchive.a.questions[key].questionRuby).toEqual(JA_RUBY);
  expect(coach.mock.calls[0][3]).toMatchObject({language:'ja-JP',topicId:'japanese'});
 });
 it('furigana is never drawn for a non-Japanese topic, even if ruby came',async()=>{
  coach.mockResolvedValue({feedback:{good:'좋았어요',missed:'숫자가 없어요',followUp:'왜?'},verdict:{relevant:true,repetitive:false},improved:IMPROVED,improvedRuby:[{t:IMPROVED,r:'かな',lv:'h'}]});
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  await press('고친 답');
  expect(text()).toContain(IMPROVED);expect(text()).not.toContain('かな');
 });
 it('result: structure check and 면접관이라면 on top of the coach tab; labelled model parts with what the interviewer looks for',async()=>{
  coach.mockResolvedValue({feedback:{good:'좋았어요',missed:'숫자가 없어요',followUp:'왜 그렇게 했나요?'},verdict:{relevant:true,repetitive:false},improved:IMPROVED,scores:{content:4,structure:3,delivery:5},
   guideKey:'exec',structureCheck:[{label:'결론 한 문장',state:'yes'},{label:'경험 하나: 상황·과제',state:'yes'},{label:'내가 한 일',state:'partial'},{label:'결과(숫자)',state:'no'},{label:'배운 점 · 직무 연결',state:'yes'}],interviewerAsk:'일정이 실제로 얼마나 당겨졌나요?'});
  model.mockResolvedValue({model:'결론입니다.\n\n제가 한 일입니다.',guideKey:'exec',parts:[{label:'결론 한 문장',text:'결론입니다.'},{label:'내가 한 일',text:'제가 한 일입니다.'}]});
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(coach.mock.calls[0][3]).toMatchObject({topicId:TOPIC});
  expect(has('structure-check')).toBe(true);
  expect(text()).toContain('✓ 결론 한 문장');expect(text()).toContain('△ 내가 한 일');expect(text()).toContain('✕ 결과(숫자)');
  expect(has('결과(숫자) 없음')).toBe(true);
  expect(text()).toContain('면접관이라면');expect(text()).toContain('일정이 실제로 얼마나 당겨졌나요?');
  const checkAt=text().indexOf('답 짜임 체크'),coachAt=text().indexOf('잘한 점');expect(checkAt).toBeGreaterThan(-1);expect(checkAt).toBeLessThan(coachAt);
  expect(mockArchive.a.attempts[0]).toMatchObject({guideKey:'exec',interviewerAsk:'일정이 실제로 얼마나 당겨졌나요?'});
  await press('모범답안');
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='model-part').length).toBe(2);
  expect(text()).toContain('결론 한 문장');expect(text()).toContain('제가 한 일입니다.');
  expect(has('model-looks')).toBe(true);expect(text()).toContain('면접관이 보는 것');expect(text()).toContain('상대를 탓하지 않는지');
  expect(mockArchive.a.questions[KEY]).toMatchObject({guideKey:'exec',parts:[{label:'결론 한 문장',text:'결론입니다.'},{label:'내가 한 일',text:'제가 한 일입니다.'}]});
  expect(model.mock.calls[0][2]).toMatchObject({topicId:TOPIC});
 });
 it('an old server (no parts, no check) shows the result as before',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(has('structure-check')).toBe(false);expect(has('interviewer-ask')).toBe(false);
  await press('모범답안');
  expect(text()).toContain(MODEL);
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='model-part').length).toBe(0);expect(has('model-looks')).toBe(false);
 });
 it('기타: the coach picks the guide, the model answer asks with the same one, and the result says which guide it used',async()=>{
  coach.mockResolvedValue({feedback:{good:'좋았어요',missed:'숫자가 없어요',followUp:'왜?'},verdict:{relevant:true,repetitive:false},guideKey:'exec'});
  model.mockResolvedValue({model:'결론입니다.\n\n제가 한 일입니다.',guideKey:'exec',parts:[{label:'결론 한 문장',text:'결론입니다.'},{label:'내가 한 일',text:'제가 한 일입니다.'}]});
  await mount({topicId:'other',question:Q});await answerAndSend();
  expect(coach.mock.calls[0][3]).toMatchObject({topicId:'other'});expect(coach.mock.calls[0][3].guide).toBeUndefined();
  expect(model.mock.calls[0][2]).toMatchObject({topicId:'other',guide:'exec'});
  await press('모범답안');
  expect(text()).toContain('임원 면접 가이드로 썼어요');
 });
 it('삶과 생각 calls its model tab 예시 답',async()=>{
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:'행복이란 무엇일까요?'});
  await mount({topicId:'life'});await answerAndSend();
  const tabs=root.root.findAll((n:any)=>n.props.accessibilityRole==='tab'&&typeof n.props.onPress==='function').map((n:any)=>n.props.accessibilityLabel);
  expect(tabs).toEqual(['코치','고친 답','예시 답','내 말']);
 });
});

describe('speaking session · 11/19 AI 실패·키보드 입력·요미가나',()=>{
 const FAIL='AI에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요. (400 invalid_request_error)';
 const {unsettledSpeaking}=require('../lib/speaking');
 it('#F69QP a failed coach call keeps the answer and says what can be done; it can be retried after leaving',async()=>{
  coach.mockRejectedValueOnce(new Error(FAIL));
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(rec().status).toBe('answered');expect(rec().feedback).toBeUndefined();expect(rec().answer).toBe(EDITED);
  expect(text()).toContain('(400 invalid_request_error)');
  expect(text()).toContain('나중에 다시 받거나');
  expect(tappable('AI 답변 없이 마치기')).toBeDefined();
  await remount({recordId:rec().id});
  await press('AI 답변 다시 받기');
  expect(rec().feedback?.good).toBe('좋았어요');
 });
 it('#F69QP finishing without the AI settles it (same rule as before), keeps the text, and frees the next answer',async()=>{
  coach.mockRejectedValue(new Error(FAIL));
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(unsettledSpeaking(mockStore.data)).toBeDefined();
  await press('AI 답변 없이 마치기');
  expect(rec().status).toBe('settled');expect(rec().answer).toBe(EDITED);
  expect(mockArchive.a.attempts.find((a:any)=>a.id===rec().id).answer).toBe(EDITED);
  expect(unsettledSpeaking(mockStore.data)).toBeUndefined();
 });
 it('#CJ6Y5 ⋯ 키보드로 입력: types the answer and the follow-up, sends them on, and counts no heard characters',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('질문 메뉴');await press('키보드로 입력');
  expect(capture).not.toHaveBeenCalled();
  expect(has('받아 적은 글 고치기')).toBe(true);
  expect(text()).toContain('키보드로 쓴 글은 글자 인정에 들어가지 않아요');
  await edit(EDITED);await press('보내기');
  expect(coach).toHaveBeenCalledTimes(1);expect(coach.mock.calls[0][2]).toBe(EDITED);
  expect(rec().answer).toBe(EDITED);expect(rec().answerChars).toBe(0);
  await press('결과 메뉴');await press('키보드로 답하기');
  expect(capture).not.toHaveBeenCalled();
  await edit('매주 짧게 만나서 서로 일정을 다시 맞추고 확인했습니다');await press('보내기');
  expect(followCheck).toHaveBeenCalledTimes(1);
  expect(rec().status).toBe('settled');expect(rec().followUpAnswer).toBe('매주 짧게 만나서 서로 일정을 다시 맞추고 확인했습니다');expect(rec().followUpChars).toBe(0);expect(rec().creditedChars).toBe(0);
 });
 it('#QW5ZK ⋯ AI 연결 상태 shows the last call result kept on the phone (no extra AI call)',async()=>{
  const st=require('../lib/speakingAiStatus');st.resetSpeakingAiStatus();
  st.recordSpeakingAi({ok:false,mode:'feedback',message:FAIL,status:502});
  await mount({topicId:TOPIC,question:Q});
  await press('질문 메뉴');await press('AI 연결 상태');
  expect(has('ai-status')).toBe(true);
  expect(text()).toContain('마지막 연결 실패');expect(text()).toContain('(400 invalid_request_error)');
  expect(coach).not.toHaveBeenCalled();expect(model).not.toHaveBeenCalled();
  st.resetSpeakingAiStatus();
 });
 it('#CJ6Y5 typed text is never dropped: carrying on by voice with only a little heard brings the typed text back',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('질문 메뉴');await press('키보드로 입력');
  expect(tappable('다시 말하기')).toBeUndefined();
  await edit(EDITED);
  await press('이어 말하기');await say('네');await press('다 말했어요');
  const f=root.root.findAll((n:any)=>n.props.testID==='받아 적은 글 고치기')[0];
  expect(f.props.value).toBe(EDITED+' 네');
 });
 it('follow-up as a conversation: read aloud once when it appears, replayable, and the mic answers it right away',async()=>{
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(mockVoice.plays.filter(p=>p[0]==='왜 그렇게 했나요?')).toEqual([['왜 그렇게 했나요?','ko-KR']]);
  expect(has('question-voice')).toBe(true);
  const disposed=mockVoice.disposed;
  await press('되묻는 질문에 답하기');
  expect(caps).toHaveLength(2);expect(mockVoice.disposed).toBeGreaterThan(disposed); // the follow-up voice is released when the mic opens
  expect(has('question-voice')).toBe(false);
 });
 it('follow-up voice follows 질문 읽어 주기 off (button only) and skips while a radio plays',async()=>{
  mockArchive.a={...emptyArchive(),settings:{...emptyArchive().settings,readQuestion:false}};
  await mount({topicId:TOPIC,question:Q});await answerAndSend();
  expect(mockVoice.plays.filter(p=>p[0]==='왜 그렇게 했나요?')).toHaveLength(0);
  await press('question-voice');
  expect(mockVoice.plays.filter(p=>p[0]==='왜 그렇게 했나요?')).toHaveLength(1);
  mockArchive.a={...mockArchive.a,settings:{...mockArchive.a.settings,readQuestion:true}};mockVoice.radio=true;mockVoice.plays=[];
  await remount({recordId:rec().id});
  expect(mockVoice.plays).toHaveLength(0);
 });
 it('#CJ6Y5 a typed answer that is too short is not sent',async()=>{
  await mount({topicId:TOPIC,question:Q});
  await press('질문 메뉴');await press('키보드로 입력');
  await edit('네');await press('보내기');
  expect(coach).not.toHaveBeenCalled();expect(speakingRecords(mockStore.data)).toHaveLength(0);
  expect(text()).toContain('조금 더 적어 주세요');
 });
 it('#9KUBV Japanese coach lines with readings in brackets show them small above the kanji, at the furigana level',async()=>{
  const JA_Q='週末はどう過ごしますか。';
  (askTopicQuestion as jest.Mock).mockResolvedValue({question:JA_Q});
  coach.mockResolvedValue({feedback:{good:'具体的（ぐたいてき）な例がよかったです。',missed:'理由（りゆう）がありません。',followUp:'料理(りょうり)は好きですか。'},verdict:{relevant:true,repetitive:false}});
  await mount({topicId:'japanese'});
  await answerAndSend('週末はたいてい家で料理をしたり友達と映画を見たりします','週末はたいてい家で料理をしたり友達と映画を見たりします');
  expect(text()).not.toContain('（ぐたいてき）');expect(text()).not.toContain('(りょうり)');
  expect(has('ruby-word:具体的')).toBe(true);expect(has('ruby-word:料理')).toBe(true);
  expect(text()).toContain('ぐたいてき');
  // 되묻는 질문에 답하는 중 위 카드도 요미가나
  await press('되묻는 질문에 답하기');
  expect(has('card-ruby')).toBe(true);
 });
 // 11/20 #5DSYE: 링크로 만든 묶음의 질문이면 답하기 전에 AI 정리를 다시 볼 수 있다. 다른 주제에는 버튼이 없다.
 it('a link-made pack question shows AI 정리 보기 before answering and opens the digest',async()=>{
  const packs=require('../lib/speakingPacks'),sets=require('../lib/speakingLinkSets');
  const digest={oneLine:'카프카가 처리량을 늘리는 방법이에요.',points:[{title:'파티션',body:'파티션을 나누면 여러 컨슈머가 나눠 읽어요.'}]};
  const made=await packs.addSpeakingPack({name:'카프카',language:'ko',text:'파티션을 왜 나누나요?'});
  expect(made.ok).toBe(true);
  sets.resetLinkSetsForTest();
  const set=await sets.addLinkSet({title:'카프카',language:'ko',questions:made.pack.questions,packId:made.pack.id,url:'https://youtu.be/abcdefghijk'});
  await mount({topicId:made.pack.id,question:'파티션을 왜 나누나요?'});
  expect(has('AI 정리 보기')).toBe(false); // 정리가 아직 없다
  await renderer.act(async()=>{await sets.setLinkSetDigest(set.id,digest)});await flush();
  await press('AI 정리 보기');
  expect(nav.navigate).toHaveBeenCalledWith('SpeakingLinkDigest',{title:'카프카',digest,url:'https://youtu.be/abcdefghijk'});
  await remount({topicId:TOPIC,question:Q});
  expect(has('AI 정리 보기')).toBe(false);
 });
});
