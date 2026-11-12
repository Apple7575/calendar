import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Rating} from 'ts-fsrs';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {ExperienceFeedbackRoot} from '../features/routine/ExperienceFeedbackProvider';
import {FocusStart} from '../features/routine/FocusRampStart';
import {FocusTimerScreen} from '../features/routine/FocusTimerScreen';
import {RoutineStudySessionScreen} from '../features/routine/StudyScreens';
import {addDeck,emptyData,getDay,planStudy,routineDay,type RoutineData} from '../lib/routineModel';
import {saveFocusPlan,startBookTimer} from '../lib/bookStudy';

// Real leaves -> real RoutineProvider save queue -> real feedback host. Only platform/visual dependencies are fake.
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})},Platform:{OS:'ios'},Alert:{alert:jest.fn()},View:'View',Text:'Text',Switch:'Switch',ActivityIndicator:'spinner',StyleSheet:{create:(v:any)=>v},useWindowDimensions:()=>({width:390,height:844,fontScale:1})}));
const mockNav={navigate:jest.fn(),replace:jest.fn(),popTo:jest.fn(),goBack:jest.fn(),setParams:jest.fn()};
jest.mock('@react-navigation/native',()=>({NavigationContainerRefContext:require('react').createContext(null),useNavigation:()=>mockNav,useIsFocused:()=>true}));
let mockSequence=0,mockClock:any,mockRating:any;
jest.mock('expo-crypto',()=>({randomUUID:()=>`flow-${++mockSequence}`}));
jest.mock('expo-status-bar',()=>({StatusBar:()=>null}));
jest.mock('expo-document-picker',()=>({}));jest.mock('expo-file-system',()=>({File:class{}}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:{text:'#111',background:'#fff',primary:'#365',border:'#ccc',card:'#eee'}})}));
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(async()=>null),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{}),adjustStudyRewards:jest.fn(async()=>{})}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:async()=>[]}));jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/routineBackup',()=>({isCloudAccount:()=>false,latestRoutineBackup:jest.fn(),uploadRoutineBackup:jest.fn()}));
jest.mock('../lib/streakWidgetStorage',()=>({writeStreakWidget:jest.fn()}));jest.mock('../lib/goalWidgetStorage',()=>({writeGoalWidget:jest.fn()}));jest.mock('../lib/appIconSync',()=>({syncAppIcon:jest.fn(async()=>{})}));
jest.mock('../lib/haptics',()=>({tapSuccess:jest.fn()}));
jest.mock('../lib/focusQuestions',()=>({loadFocusQuestions:async()=>{},takeFocusQuestion:()=>null}));
jest.mock('../lib/focusNoiseScreen',()=>({setFocusTimerInFront:()=>{}}));
jest.mock('../lib/restAlarmState',()=>({stopRingingRestAlarm:()=>{}}));
jest.mock('../lib/useGate',()=>({...jest.requireActual('../lib/useGate'),gateTimerButton:()=>null,loadPassMinutes:async()=>{},onPassMinutes:()=>()=>{},passMinutes:()=>0}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false,()=>{}]}));
jest.mock('../features/routine/useHideLockSubject',()=>({useHideLockSubject:()=>[false,()=>{},true]}));
jest.mock('../features/routine/useRestAlarmRinging',()=>({useRestAlarmRinging:()=>false}));
jest.mock('../features/routine/useTimerScreenHold',()=>({useTimerScreenHold:()=>({rotate:()=>{},leave:(fn:any)=>fn()})}));
jest.mock('../features/routine/RewardUseToggle',()=>({useRewardUse:()=>({busy:false,on:false,wallet:{balance:0},native:null,change:async()=>{}})}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/FocusClock',()=>({FocusClock:(p:any)=>{mockClock=p;return null;}}));
jest.mock('../features/routine/FocusMascot',()=>({FocusMascot:()=>null}));
jest.mock('../features/routine/ExperienceOverlay',()=>({ExperienceOverlay:(p:any)=>require('react').createElement('overlay',p)}));
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:any)=>children}));
jest.mock('../features/routine/FocusParking',()=>({ParkingStudyCard:()=>null}));
jest.mock('../features/routine/DeskPhoto',()=>({DeskPhotoMorningRow:()=>null}));
jest.mock('../features/routine/MascotBubble',()=>({MascotBubble:()=>null}));
jest.mock('../features/routine/AccountConnection',()=>({AccountConnection:()=>null}));
jest.mock('../features/routine/AdditionalStudyChooser',()=>({AdditionalStudyChooser:()=>null}));
jest.mock('../features/routine/AdditionalCompletionCard',()=>({AdditionalCompletionCard:()=>null}));
jest.mock('../features/routine/WordRewardProgress',()=>({WordRewardProgress:()=>null}));
jest.mock('../features/routine/StudySettingsScreens',()=>({StudySettingsScreen:()=>null,StudyPreferencesScreen:()=>null}));
jest.mock('../features/routine/StudyHomeScreen',()=>({StudyHomeScreen:()=>null}));
jest.mock('../features/routine/Celebration',()=>({celebrate:jest.fn()}));
jest.mock('../features/routine/StudyCard',()=>({StudyCard:()=>null}));
jest.mock('../features/routine/StudyRatingBar',()=>({StudyRatingBar:(p:any)=>{mockRating=p;return null;}}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),Box=({children,footer}:any)=>R.createElement('View',null,children,footer);return {Page:Box,CardView:Box,Copy:Box,Notice:Box,Action:(p:any)=>R.createElement('Action',p),Field:(p:any)=>R.createElement('Field',p),Link:(p:any)=>R.createElement('Link',p),CharacterPeek:()=>null,Choice:()=>null,Icon:()=>null,Mascot:()=>null,Progress:()=>null,u:{row:{},between:{}}};});

const renderer=require('react-test-renderer'),uid='scene-integration-flow',key=`routine.v1.${uid}`;
const setItem=AsyncStorage.setItem as jest.Mock,write=setItem.getMockImplementation()!;
let routine:ReturnType<typeof useRoutine>,held=false,failed=false,pending:Array<()=>void>=[],trees:any[]=[];
const at=new Date(2026,10,11,9).getTime();
function Probe(){routine=useRoutine();return null}
async function mount(screen:React.ReactNode,data:RoutineData){
 await write(key,JSON.stringify(data));let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<RoutineProvider userId={uid}><ExperienceFeedbackRoot><Probe/>{screen}</ExperienceFeedbackRoot></RoutineProvider>)});
 trees.push(tree);return tree;
}
const overlays=(tree:any)=>tree.root.findAllByType('overlay');
const disk=async()=>JSON.parse((await AsyncStorage.getItem(key))!) as RoutineData;
async function flush(){for(let n=0;n<4;n++)await renderer.act(async()=>{pending.splice(0).forEach(fn=>fn());await jest.advanceTimersByTimeAsync(1)})}
const plan=()=>saveFocusPlan(emptyData(),'plan','일본어','기출 한 문제',at);
beforeEach(async()=>{
 jest.useFakeTimers();jest.setSystemTime(at);(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;await AsyncStorage.clear();jest.clearAllMocks();held=false;failed=false;pending=[];mockSequence=0;
 setItem.mockImplementation((k:string,v:string)=>k!==key?write(k,v):failed?Promise.reject(new Error('disk full')):held?new Promise<void>((resolve)=>pending.push(()=>{void write(k,v).then(()=>resolve())})):write(k,v));
});
afterEach(async()=>{await renderer.act(async()=>trees.splice(0).forEach(t=>t.unmount()));setItem.mockImplementation(write);jest.useRealTimers()});
async function closeUnchanged(tree:any){const saved=JSON.stringify(await disk()),writes=setItem.mock.calls.length;await renderer.act(async()=>overlays(tree)[0].props.onClose());expect(overlays(tree)[0].props.visible).toBe(false);await renderer.act(async()=>overlays(tree)[0].props.onDismiss());await flush();expect(overlays(tree)).toHaveLength(0);expect(JSON.stringify(await disk())).toBe(saved);expect(setItem.mock.calls.length).toBe(writes)}

test('focus start button reaches the real host only after the timer is on disk, and closes without writes',async()=>{
 const tree=await mount(<FocusStart/>,plan());held=true;
 const button=tree.root.findAllByType('Action').find((n:any)=>n.props.label.includes('집중 시작'));
 await renderer.act(async()=>button.props.onPress());expect(tree.root.findAllByType('Action').find((n:any)=>n.props.label.includes('집중 시작')).props.loading).toBe(true);expect(overlays(tree)).toHaveLength(0);expect((await disk()).bookTimer).toBeUndefined();
 await flush();expect(overlays(tree)).toHaveLength(1);expect(overlays(tree)[0].props.event).toMatchObject({kind:'focus-start',key:'focus-start:'+routine.readSaved().bookTimer!.id});
 expect((await disk()).bookTimer?.phase).toBe('focus');held=false;await closeUnchanged(tree);
});
test('earned rest button and priced finish retain both conflict sides and produce actual saved results',async()=>{
 const data=startBookTimer(plan(),'timer','일본어',at,120,'output');jest.setSystemTime(at+121000);
 let tree=await mount(<FocusTimerScreen navigation={mockNav as any} route={{} as any}/>,data);held=true;
 await renderer.act(async()=>mockClock.onBreak());expect(overlays(tree)).toHaveLength(0);await flush();
 expect(overlays(tree)[0].props.event.kind).toBe('focus-rest');expect((await disk()).bookTimer?.phase).toBe('break');held=false;await closeUnchanged(tree);await renderer.act(async()=>tree.unmount());
 jest.setSystemTime(at+90000);tree=await mount(<FocusTimerScreen navigation={mockNav as any} route={{} as any}/>,data);held=true;
 expect(mockClock.quitPenalty).toContain('10분');await renderer.act(async()=>mockClock.onFinish());expect(overlays(tree)).toHaveLength(0);await flush();
 const receipt=overlays(tree)[0].props.event.receipt,rows=(await disk()).focusPenalties!;
 expect(overlays(tree)[0].props.event.kind).toBe('penalty');expect(rows).toHaveLength(1);expect(receipt).toMatchObject({key:'focus:'+rows[0].id,minutes:rows[0].minutes,won:0});
 held=false;await closeUnchanged(tree);await renderer.act(async()=>mockClock.onFinish());await flush();expect((await disk()).focusPenalties).toHaveLength(1);expect(overlays(tree)).toHaveLength(0);
});
test('final review answer reaches the real host from the persisted optimistic queue; no legacy celebration or close write',async()=>{
 const data=planStudy(addDeck(emptyData(),'d',[{front:'朝',back:'아침'}],'d',new Date(at)),routineDay(new Date(at)));
 const tree=await mount(<RoutineStudySessionScreen route={{params:{level:'full'}} as any} navigation={mockNav as any}/>,data);held=true;
 await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(400)});await renderer.act(async()=>mockRating.onReveal());await renderer.act(async()=>mockRating.onAnswer(Rating.Easy));
 await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(1)});expect(overlays(tree)).toHaveLength(0);expect(getDay(await disk(),routine.dayKey).complete).toHaveLength(0);
 await flush();expect(overlays(tree)).toHaveLength(1);expect(overlays(tree)[0].props.event).toMatchObject({kind:'review-complete',result:'1장 학습 완료',detail:expect.stringContaining('朝')});expect(require('../features/routine/Celebration').celebrate).not.toHaveBeenCalled();
 held=false;await closeUnchanged(tree);
});
test('a real queue failure from the focus-start button leaves no timer or success overlay',async()=>{
 const tree=await mount(<FocusStart/>,plan());failed=true;
 await renderer.act(async()=>tree.root.findAllByType('Action').find((n:any)=>n.props.label.includes('집중 시작')).props.onPress());await flush();
 expect(overlays(tree)).toHaveLength(0);expect((await disk()).bookTimer).toBeUndefined();
});
