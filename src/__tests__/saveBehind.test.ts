// BL-130: a button that pays nothing shows its change at once and saves behind it. Real RoutineProvider, real rollback.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Alert} from 'react-native';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {saveBehind} from '../features/routine/saveBehind';
import {addDeck,emptyData,getDay,planStudy,routineDay} from '../lib/routineModel';
import {getScreenTimeStatus,syncRoutineRewards} from '../lib/screenTime';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})},Platform:{OS:'ios'},Alert:{alert:jest.fn()},View:'View',Text:'Text',Switch:'Switch'}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({})}));
jest.mock('expo-crypto',()=>({}));jest.mock('expo-document-picker',()=>({}));jest.mock('expo-file-system',()=>({File:class{}}));
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{}),adjustStudyRewards:jest.fn(async()=>{})}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:async()=>[]}));jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/routineBackup',()=>({isCloudAccount:()=>false,latestRoutineBackup:jest.fn(),uploadRoutineBackup:jest.fn()}));
jest.mock('../lib/streakWidgetStorage',()=>({writeStreakWidget:jest.fn()}));jest.mock('../lib/goalWidgetStorage',()=>({writeGoalWidget:jest.fn()}));jest.mock('../lib/appIconSync',()=>({syncAppIcon:jest.fn(async()=>{})}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false]}));
jest.mock('../features/routine/useHideLockSubject',()=>({useHideLockSubject:()=>[false,()=>{},true]}));
jest.mock('../features/routine/AccountConnection',()=>({AccountConnection:()=>null}));

const renderer=require('react-test-renderer'),uid='behind-test',storage=`routine.v1.${uid}`;
const g=globalThis as any,setItem=AsyncStorage.setItem as jest.Mock,realSetItem=setItem.getMockImplementation()!;
const gate={held:false,fail:false,waiting:[] as (()=>void)[]};
let value:ReturnType<typeof useRoutine>;
function Probe(){value=useRoutine();return null;}
function record(){const now=new Date();return planStudy(addDeck(emptyData(),'d',[{front:'a',back:'b'},{front:'c',back:'d'}],'d',now),routineDay(now));}
async function mount(){let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineProvider,{userId:uid,children:React.createElement(Probe)}));});return tree;}
const disk=async()=>JSON.parse((await AsyncStorage.getItem(storage))!);
const tick=()=>renderer.act(async()=>{jest.advanceTimersByTime(1);});
const release=()=>renderer.act(async()=>{const go=gate.waiting.splice(0);go.forEach(f=>f());});
const favorite=(s:any)=>({...s,words:s.words.map((w:any,i:number)=>i===0?{...w,favorite:!w.favorite}:w)});
const shownFavorite=()=>!!value.data.words[0].favorite;

beforeEach(async()=>{
 jest.useFakeTimers();jest.setSystemTime(Date.now()+60_000);await AsyncStorage.clear();jest.clearAllMocks();g.IS_REACT_ACT_ENVIRONMENT=true;
 gate.held=false;gate.fail=false;gate.waiting=[];
 setItem.mockImplementation((k:string,v:string)=>{if(gate.fail&&k===storage)return Promise.reject(new Error('disk full'));if(gate.held&&k===storage)return new Promise<void>(res=>gate.waiting.push(()=>{void realSetItem(k,v).then(()=>res());}));return realSetItem(k,v);});
 (getScreenTimeStatus as jest.Mock).mockResolvedValue({policyVersion:2,enabled:true,authorized:true,rewardMode:true});
 await realSetItem(storage,JSON.stringify(record()));
});
afterEach(()=>{setItem.mockImplementation(realSetItem);jest.useRealTimers();});

test('the change is on the screen while the disk has not moved, and reaches the disk after',async()=>{
 const tree=await mount();gate.held=true;
 let started=false;
 await renderer.act(async()=>{started=saveBehind(value.updateNow,favorite,'즐겨찾기를');});
 expect(started).toBe(true);
 expect(shownFavorite()).toBe(true);
 expect((await disk()).words[0].favorite).toBeUndefined();
 for(let i=0;i<3;i++){await tick();await release();}
 expect((await disk()).words[0].favorite).toBe(true);
 expect(Alert.alert).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('a failed save takes the change back, runs undo, and tells the learner once for three quick presses',async()=>{
 const tree=await mount();gate.fail=true;
 const undo=jest.fn();
 await renderer.act(async()=>{saveBehind(value.updateNow,favorite,'즐겨찾기를',undo);saveBehind(value.updateNow,favorite,'즐겨찾기를',undo);saveBehind(value.updateNow,favorite,'즐겨찾기를',undo);});
 expect(shownFavorite()).toBe(true);
 for(let i=0;i<3;i++)await tick();
 expect(shownFavorite()).toBe(false);
 expect(undo).toHaveBeenCalledTimes(3);
 expect(Alert.alert).toHaveBeenCalledTimes(1);
 expect((Alert.alert as jest.Mock).mock.calls[0][1]).toContain('되돌렸어요');
 await renderer.act(async()=>tree.unmount());
});

test('when the change is refused at once, the caller is told to stay and hears the real reason',async()=>{
 const tree=await mount();jest.advanceTimersByTime(3000);
 const undo=jest.fn();let started=true;
 await renderer.act(async()=>{started=saveBehind(value.updateNow,()=>{throw new Error('오늘 알림은 다 썼어요.');},'시각을',undo);});
 expect(started).toBe(false);
 expect(undo).toHaveBeenCalledTimes(1);
 expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe('오늘 알림은 다 썼어요.');
 await renderer.act(async()=>tree.unmount());
});

test('nothing goes to the phone from a change that is not on the disk yet',async()=>{
 const tree=await mount();await tick();
 (syncRoutineRewards as jest.Mock).mockClear();gate.held=true;
 const pay=(s:any)=>{const key=routineDay();const d=getDay(s,key);return {...s,days:{...s.days,[key]:{...d,paid:{...d.paid,gym:30}}}};};
 await renderer.act(async()=>{saveBehind(value.updateNow,pay,'테스트를');});
 await tick();
 expect(getDay(value.data,value.dayKey).paid.gym).toBe(30);
 const sent=(syncRoutineRewards as jest.Mock).mock.calls.filter(c=>c[1]?.gym===30);
 expect(sent).toEqual([]);
 await release();
 await renderer.act(async()=>tree.unmount());
});

// A new caller here is a decision: anything touching money or rewards needs its own review (decision #78 did, for two buttons, with updateNow directly).
test('only the screens that pay nothing use it, and none of those lines touches a reward',()=>{
 const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'../features/routine');
 const allowed=['FixedNotice','GoalHalfwayCard','GoalLinksForm','GuidedRoutineScreen','JapaneseQuizScreen','NextStudyScreen','NightReflectionScreen','SavedStudyScreen','StreetWordSearch','StudyCardMenu','StudyRecapButton','WordMemoEditor'];
 const users:string[]=fs.readdirSync(dir).filter((f:string)=>f.endsWith('.tsx')&&fs.readFileSync(path.join(dir,f),'utf8').includes('saveBehind(')).map((f:string)=>f.replace('.tsx',''));
 expect(users.sort()).toEqual(allowed);
 for(const name of users)for(const line of fs.readFileSync(path.join(dir,name+'.tsx'),'utf8').split('\n'))
  if(line.includes('saveBehind('))expect(line).not.toMatch(/rewardChange|checkMorning|\bearn\(|completeGuidedStep|answerRecall|money/i);
});
