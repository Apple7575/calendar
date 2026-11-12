const mockExperience={show:jest.fn(()=>true),dismiss:jest.fn(),active:false,block:()=>()=>{}};
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../features/routine/ExperienceFeedbackProvider',()=>({useExperienceFeedback:()=>mockExperience}));
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Rating} from 'ts-fsrs';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {RoutineStudySessionScreen} from '../features/routine/StudyScreens';
import {addDeck,additionalPlan,answerWord,emptyData,getDay,planStudy,routineDay,startAdditionalStudy} from '../lib/routineModel';
import {getScreenTimeStatus,syncRoutineRewards} from '../lib/screenTime';

// BL-109 second round: the next card must not wait for the whole record to reach the disk.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})},Platform:{OS:'ios'},Alert:{alert:jest.fn()},View:'View',Text:'Text',Switch:'Switch'}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({}),useIsFocused:()=>true}));
jest.mock('expo-crypto',()=>({}));jest.mock('expo-document-picker',()=>({}));jest.mock('expo-file-system',()=>({File:class{}}));
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{}),adjustStudyRewards:jest.fn(async()=>{})}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:async()=>[]}));jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/routineBackup',()=>({isCloudAccount:()=>false,latestRoutineBackup:jest.fn(),uploadRoutineBackup:jest.fn()}));
jest.mock('../lib/streakWidgetStorage',()=>({writeStreakWidget:jest.fn()}));jest.mock('../lib/goalWidgetStorage',()=>({writeGoalWidget:jest.fn()}));jest.mock('../lib/appIconSync',()=>({syncAppIcon:jest.fn(async()=>{})}));
jest.mock('../lib/haptics',()=>({tapSuccess:jest.fn()}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false]}));
jest.mock('../features/routine/useHideLockSubject',()=>({useHideLockSubject:()=>[false,()=>{},true]}));
jest.mock('../features/routine/Celebration',()=>({celebrate:jest.fn()}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/AccountConnection',()=>({AccountConnection:()=>null}));
jest.mock('../features/routine/AdditionalStudyChooser',()=>({AdditionalStudyChooser:()=>null}));
jest.mock('../features/routine/AdditionalCompletionCard',()=>({AdditionalCompletionCard:()=>null}));
jest.mock('../features/routine/StudyFinishedCelebration',()=>({StudyFinishedCelebration:()=>null}));
jest.mock('../features/routine/WordRewardProgress',()=>({WordRewardProgress:()=>null}));
jest.mock('../features/routine/StudySettingsScreens',()=>({StudySettingsScreen:()=>null,StudyPreferencesScreen:()=>null}));
jest.mock('../features/routine/StudyHomeScreen',()=>({StudyHomeScreen:()=>null}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),T=({children}:any)=>R.createElement('Text',null,children);
 return {Page:({children,footer}:any)=>R.createElement('View',null,children,footer),Action:()=>null,CardView:({children}:any)=>R.createElement('View',null,children),Copy:T,Icon:()=>null,Link:()=>null,Mascot:()=>null,Progress:()=>null,u:{row:{},between:{}}};});
jest.mock('../features/routine/StudyCard',()=>{const R=require('react');return {StudyCard:({word,onUndo}:any)=>{(globalThis as any).shownWord=word.id;(globalThis as any).studyUndo=onUndo;return R.createElement('Text',null,word.id);}};});
jest.mock('../features/routine/StudyRatingBar',()=>({StudyRatingBar:(props:any)=>{(globalThis as any).ratingBar=props;return null;}}));

const renderer=require('react-test-renderer'),uid='instant-test',storage=`routine.v1.${uid}`;
const g=globalThis as any,setItem=AsyncStorage.setItem as jest.Mock,realSetItem=setItem.getMockImplementation()!;
const gate={held:false,fail:false,waiting:[] as (()=>void)[],writes:[] as string[]};
let value:ReturnType<typeof useRoutine>,renders=0;
function Probe(){value=useRoutine();renders++;return null;}
const pad='뜻'.repeat(35);
const screenProps=()=>({route:{params:{level:'full'}},navigation:{goBack:jest.fn(),replace:jest.fn(),setParams:jest.fn()}}) as any;

/** About the size of the real record: 2,400 words, 750KB when written. */
function bigRecord(){const now=new Date(),key=routineDay(now);return planStudy(addDeck(emptyData(),'d',Array.from({length:2400},(_,i)=>({front:`w${i}`,back:pad})),'d',now),key);}
async function seed(){await realSetItem(storage,JSON.stringify(bigRecord()));setItem.mockClear();gate.writes=[];}
async function mount(screen=true){let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineProvider,{userId:uid,children:screen?[React.createElement(Probe,{key:'p'}),React.createElement(RoutineStudySessionScreen,{key:'s',...screenProps()})]:React.createElement(Probe)}));});gate.writes=[];return tree;}
const disk=async()=>JSON.parse((await AsyncStorage.getItem(storage))!);
const tick=()=>renderer.act(async()=>{jest.advanceTimersByTime(1);});
const release=()=>renderer.act(async()=>{const go=gate.waiting.splice(0);go.forEach(f=>f());});
async function press(grade=Rating.Easy){await renderer.act(async()=>{jest.advanceTimersByTime(400);});await renderer.act(async()=>{g.ratingBar.onReveal();});await renderer.act(async()=>{g.ratingBar.onAnswer(grade);});}
const settle=async()=>{for(let i=0;i<4;i++){await tick();await release();}};

beforeEach(async()=>{jest.useFakeTimers();await AsyncStorage.clear();jest.clearAllMocks();g.IS_REACT_ACT_ENVIRONMENT=true;
 gate.held=false;gate.fail=false;gate.waiting=[];gate.writes=[];renders=0;
 setItem.mockImplementation((k:string,v:string)=>{if(k===storage)gate.writes.push(v);if(gate.fail&&k===storage)return Promise.reject(new Error('disk full'));if(gate.held&&k===storage)return new Promise<void>(res=>gate.waiting.push(()=>{void realSetItem(k,v).then(()=>res());}));return realSetItem(k,v);});
 (getScreenTimeStatus as jest.Mock).mockResolvedValue({policyVersion:2,enabled:true,authorized:true,rewardMode:true});await seed();});
afterEach(()=>{setItem.mockImplementation(realSetItem);jest.useRealTimers();});

test('the test record is as big as the real one',()=>{const size=Buffer.byteLength(JSON.stringify(bigRecord()));expect(size).toBeGreaterThan(700_000);expect(size).toBeLessThan(800_000);});

test('the next card shows at once while the save is still stuck',async()=>{
 const tree=await mount();const first=g.shownWord;gate.held=true;
 await press();
 expect(g.shownWord).not.toBe(first);
 expect(value.data.days[value.dayKey].responses).toBe(1);
 expect(getDay(await disk(),value.dayKey).responses).toBe(0);
 await settle();expect(getDay(await disk(),value.dayKey).responses).toBe(1);
 await renderer.act(async()=>tree.unmount());
});

test('fast presses are saved in order and merged into the latest record',async()=>{
 const tree=await mount(),key=value.dayKey;gate.held=true;
 await press();await tick();
 expect(gate.writes).toHaveLength(1);
 await press();await press();await press();await tick();
 expect(gate.writes).toHaveLength(1);
 await settle();
 expect(gate.writes).toHaveLength(2);
 expect(gate.writes.map(w=>getDay(JSON.parse(w),key).responses)).toEqual([1,4]);
 expect(getDay(await disk(),key).responses).toBe(4);
 await renderer.act(async()=>tree.unmount());
});

test('the phone reward waits for the disk, so an unsaved answer never pays',async()=>{
 const tree=await mount(),key=value.dayKey;gate.held=true;(syncRoutineRewards as jest.Mock).mockClear();
 for(let i=0;i<10;i++){await press();await tick();}
 expect(getDay(value.data,key).paid.words).toBe(5);
 expect((syncRoutineRewards as jest.Mock).mock.calls.every(([,paid])=>paid.words===0)).toBe(true);
 await settle();
 expect(getDay(await disk(),key).paid.words).toBe(5);
 expect((syncRoutineRewards as jest.Mock).mock.calls.at(-1)[1].words).toBe(5);
 await renderer.act(async()=>tree.unmount());
});

test('closing the app before the save loses only unsaved answers and pays nothing twice',async()=>{
 let tree=await mount(),key=value.dayKey;
 for(let i=0;i<9;i++){await press();await settle();}
 const saved=await disk();expect(getDay(saved,key).complete).toHaveLength(9);expect(getDay(saved,key).paid.words).toBe(0);
 gate.held=true;await press();expect(getDay(value.data,key).paid.words).toBe(5);
 await renderer.act(async()=>tree.unmount());gate.waiting=[];gate.held=false;(syncRoutineRewards as jest.Mock).mockClear();
 tree=await mount();
 expect(getDay(value.data,key).complete).toHaveLength(9);expect(getDay(value.data,key).paid.words).toBe(0);
 expect((syncRoutineRewards as jest.Mock).mock.calls.every(([,paid])=>paid.words===0)).toBe(true);
 await press();await settle();
 expect(getDay(await disk(),key).paid.words).toBe(5);
 expect((syncRoutineRewards as jest.Mock).mock.calls.at(-1)[1].words).toBe(5);
 await renderer.act(async()=>tree.unmount());
});

test('a failed save tells the learner and puts record and reward back',async()=>{
 const tree=await mount(),key=value.dayKey;
 for(let i=0;i<9;i++){await press();await settle();}
 (syncRoutineRewards as jest.Mock).mockClear();gate.fail=true;
 await press();expect(getDay(value.data,key).paid.words).toBe(5);
 await settle();
 expect(getDay(value.data,key).complete).toHaveLength(9);expect(getDay(value.data,key).paid.words).toBe(0);
 expect(JSON.stringify(tree.toJSON())).toContain('저장하지 못해');
 expect((syncRoutineRewards as jest.Mock).mock.calls.every(([,paid])=>paid.words===0)).toBe(true);
 gate.fail=false;await press();await settle();
 expect(getDay(await disk(),key).complete).toHaveLength(10);expect(getDay(await disk(),key).paid.words).toBe(5);
 await renderer.act(async()=>tree.unmount());
});

test('another save running at the same moment keeps both changes',async()=>{
 const tree=await mount(),key=value.dayKey;gate.held=true;let other!:Promise<void>;
 await renderer.act(async()=>{other=value.update(s=>({...s,decks:s.decks.map(d=>({...d,name:'changed'}))}));});
 await press();
 expect(getDay(value.data,key).responses).toBe(1);
 await settle();await renderer.act(async()=>{await other;});await settle();
 const saved=await disk();expect(getDay(saved,key).responses).toBe(1);expect(saved.decks[0].name).toBe('changed');
 expect(value.data.decks[0].name).toBe('changed');expect(getDay(value.data,key).responses).toBe(1);
 await renderer.act(async()=>tree.unmount());
});

test('the normal update still waits for the disk before it shows',async()=>{
 const tree=await mount(false);gate.held=true;let done=false,work!:Promise<void>;
 await renderer.act(async()=>{work=value.update(s=>({...s,decks:s.decks.map(d=>({...d,name:'x'}))})).then(()=>{done=true;});});
 expect(done).toBe(false);expect(value.data.decks[0].name).toBe('d');
 await release();await renderer.act(async()=>{await work;});
 expect(done).toBe(true);expect(value.data.decks[0].name).toBe('x');
 await renderer.act(async()=>tree.unmount());
});

test('a second tap on the same card counts once, and the tap after it does not open the next answer',async()=>{
 const tree=await mount(),key=value.dayKey;gate.held=true;
 await renderer.act(async()=>{g.ratingBar.onReveal();});
 await renderer.act(async()=>{const bar=g.ratingBar;bar.onAnswer(Rating.Easy);bar.onAnswer(Rating.Easy);});
 expect(getDay(value.data,key).responses).toBe(1);
 await renderer.act(async()=>{g.ratingBar.onReveal();});
 expect(g.ratingBar.revealed).toBe(false);
 await renderer.act(async()=>{jest.advanceTimersByTime(400);});
 await renderer.act(async()=>{g.ratingBar.onReveal();});
 expect(g.ratingBar.revealed).toBe(true);
 await settle();await renderer.act(async()=>tree.unmount());
});

test('undo right after a save that failed does not take back the answer before it',async()=>{
 const tree=await mount(),key=value.dayKey;
 await press();await settle();
 gate.fail=true;await press();
 let undo!:Promise<void>;await renderer.act(async()=>{undo=value.undoStudy().catch(()=>{});});
 await settle();await renderer.act(async()=>{await undo;});
 gate.fail=false;
 expect(getDay(value.data,key).responses).toBe(1);expect(value.data.reviewHistory?.at(-1)?.voidedAt).toBeUndefined();
 await renderer.act(async()=>tree.unmount());
});

test('saving does not redraw the screens a second time',async()=>{
 const tree=await mount(),key=value.dayKey;gate.held=true;
 await press();await tick();const before=renders;
 await settle();
 expect(getDay(await disk(),key).responses).toBe(1);expect(renders).toBe(before);
 await renderer.act(async()=>tree.unmount());
});

test('the same screen still gives the same reward as the plain rule',async()=>{
 const tree=await mount(),key=value.dayKey;const ids=[...getDay(value.data,key).plan!.ids];
 for(let i=0;i<10;i++){await press();await settle();}
 const saved=await disk();let plain=bigRecord();for(const id of ids)plain=answerWord(plain,key,id,Rating.Easy,new Date(),0,'full',undefined,0);
 expect(getDay(saved,key).paid.words).toBe(getDay(plain,key).paid.words);expect(getDay(saved,key).complete.length).toBe(10);
 await renderer.act(async()=>tree.unmount());
});

test('extra study cards move on at once too',async()=>{
 const now=new Date(),key=routineDay(now);await realSetItem(storage,JSON.stringify(startAdditionalStudy(bigRecord(),key,'new',10,now)));
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineProvider,{userId:uid,children:[React.createElement(Probe,{key:'p'}),React.createElement(RoutineStudySessionScreen,{key:'s',...screenProps(),route:{params:{level:'full',mode:'additional'}}} as any)]}));});
 const first=g.shownWord;gate.held=true;await press();
 expect(g.shownWord).not.toBe(first);
 expect(additionalPlan(value.data,key)?.responses).toBe(1);expect(additionalPlan(await disk(),key)?.responses).toBe(0);
 await settle();expect(additionalPlan(await disk(),key)?.responses).toBe(1);
 await renderer.act(async()=>tree.unmount());
});

test('a card brought back by undo can be graded again on the same screen',async()=>{
 const tree=await mount(),key=value.dayKey,first=g.shownWord;
 await press();await settle();expect(g.shownWord).not.toBe(first);
 await renderer.act(async()=>{g.studyUndo();});await settle();await settle();
 expect(g.shownWord).toBe(first);expect(getDay(await disk(),key).responses).toBe(0);
 await press();await settle();
 expect(getDay(await disk(),key).responses).toBe(1);
 await renderer.act(async()=>tree.unmount());
});

test('readSaved gives what is on the disk while the screen is ahead of it',async()=>{
 const tree=await mount(),key=value.dayKey;
 for(let i=0;i<9;i++){await press();await settle();}
 gate.held=true;await press();
 expect(getDay(value.data,key).paid.words).toBe(5);expect(getDay(value.readSaved(),key).paid.words).toBe(0);
 await settle();expect(getDay(value.readSaved(),key).paid.words).toBe(5);
 await renderer.act(async()=>tree.unmount());
});

test('the morning routine button pays from the saved record, not the screen',()=>{
 const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/GuidedRoutineScreen.tsx'),'utf8') as string;
 const call=src.slice(src.indexOf('syncRoutineRewards(dayKey,'),src.indexOf("runScreenTimeAction('startRewardUse')"));
 expect(call).toContain('...saved.paid');expect(call).not.toContain('day.paid');expect(call).not.toContain('day.bonus');
 expect(src).toContain('const saved=getDay(readSaved(),dayKey)');
});

test('a save finishing for one account never marks the next account answer as saved',async()=>{
 await realSetItem('routine.v1.other',JSON.stringify(bigRecord()));
 const rename=(name:string)=>(s:any)=>({...s,decks:s.decks.map((d:any)=>({...d,name}))});
 const el=(id:string)=>React.createElement(RoutineProvider,{userId:id,children:React.createElement(Probe)});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(el(uid));});gate.held=true;
 await renderer.act(async()=>{void value.updateNow(rename('A')).catch(()=>{});});await tick();expect(gate.waiting).toHaveLength(1);
 await renderer.act(async()=>tree.update(el('other')));await tick();await tick();
 expect(value.accountId).toBe('other');
 let b='';await renderer.act(async()=>{void value.updateNow(rename('B')).then(()=>{b='saved';},()=>{b='rejected';});});
 await tick();await settle();await settle();
 expect(b).toBe('saved');expect(JSON.parse((await AsyncStorage.getItem('routine.v1.other'))!).decks[0].name).toBe('B');expect(value.data.decks[0].name).toBe('B');
 await renderer.act(async()=>tree.unmount());
});


test('review completion waits for confirmed persistence, replaces old celebration, and closes without writes',async()=>{
 const now=new Date(),key=routineDay(now);await realSetItem(storage,JSON.stringify(planStudy(addDeck(emptyData(),'d',[{front:'朝',back:'아침'}],'d',now),key)));
 const tree=await mount();gate.held=true;await press();await tick();
 expect(mockExperience.show).not.toHaveBeenCalled();await release();await settle();
 expect(mockExperience.show).toHaveBeenCalledTimes(1);
 const event=(mockExperience.show.mock.calls as any)[0][0];expect(event).toMatchObject({kind:'review-complete',result:'1장 학습 완료',detail:expect.stringContaining('朝')});
 expect(require('../features/routine/Celebration').celebrate).not.toHaveBeenCalled();
 const saved=JSON.stringify(await disk()),writes=gate.writes.length;
 event.next.onPress();expect(mockExperience.dismiss).toHaveBeenCalled();expect(gate.writes.length).toBe(writes);expect(JSON.stringify(await disk())).toBe(saved);
 expect(tree.root.findAll((n:any)=>n.props.testID==='study-finished-celebration')).toHaveLength(0);
 await renderer.act(async()=>tree.unmount());
});
test('failed final answer and leaving before saved completion show no result',async()=>{
 const now=new Date(),key=routineDay(now),one=()=>planStudy(addDeck(emptyData(),'d',[{front:'朝',back:'아침'}],'d',now),key);
 await realSetItem(storage,JSON.stringify(one()));let tree=await mount();gate.fail=true;await press();await settle();expect(mockExperience.show).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
 gate.fail=false;await realSetItem(storage,JSON.stringify(one()));tree=await mount();gate.held=true;await press();await tick();await renderer.act(async()=>tree.unmount());await release();await settle();expect(mockExperience.show).not.toHaveBeenCalled();
});
