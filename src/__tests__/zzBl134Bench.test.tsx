/* BL-134 측정 전용(커밋 안 함). 실제 MainTabs + 진짜 네 탭 + 2,400단어 가짜 기록. */
import React from 'react';
import fs from 'fs';
import {NavigationContainer,DefaultTheme,createNavigationContainerRef} from '@react-navigation/native';
import {addDeck,emptyData,planStudy,routineDay,getDay,type RoutineData} from '../lib/routineModel';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context',()=>require('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons',()=>{const R=jest.requireActual('react');const {Text}=jest.requireActual('react-native');const I=(p:any)=>R.createElement(Text,null,p.name);I.glyphMap={};return {Ionicons:I,MaterialCommunityIcons:I,Feather:I}});
jest.mock('expo-av',()=>({Audio:{Sound:{createAsync:async()=>({sound:{unloadAsync:async()=>{},playAsync:async()=>{}}})},setAudioModeAsync:async()=>{},Recording:class{},RecordingOptionsPresets:{}},Video:()=>null,ResizeMode:{}}));
jest.mock('../components/MicButton',()=>({MicButton:()=>null,default:()=>null}));
jest.mock('../hooks/useDayData',()=>({useDayData:()=>({localEvents:[],loading:false})}));
jest.mock('../hooks/useGoogleEvents',()=>({useGoogleEvents:()=>({events:[],error:null})}));
jest.mock('../lib/backup',()=>({maybeAutoBackup:async()=>{}}));
jest.mock('../lib/featureFlagsRemote',()=>({refreshRemoteSwitches:async()=>{}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:null}})}}}));
jest.mock('../lib/diary',()=>({listDiarySummaries:async()=>[]}));
jest.mock('../features/routine/Celebration',()=>({AchievementWatcher:()=>null,celebrate:jest.fn()}));
jest.mock('../features/routine/StreakRescue',()=>({StreakFireWatcher:()=>null}));
jest.mock('../features/routine/FeatureRest',()=>{
 const R=jest.requireActual('react');
 return {FeatureRest:()=>null,guardScreen:(name:string,Screen:any)=>{
  const Guarded=(props:any)=>R.createElement(R.Profiler,{id:name,onRender:(_:string,phase:string,actual:number)=>{const s=(globalThis as any).__tabs[name]??={mount:0,update:0,ms:0,commits:[]};s[phase==='mount'?'mount':'update']++;s.ms+=actual;s.commits.push(actual);}},R.createElement(Screen,props));
  return Guarded;
 }};
});
const realLottieStringify=JSON.stringify;
let lottie={count:0,ms:0};
jest.mock('lottie-react-native',()=>{
 const R=jest.requireActual('react');const {View}=jest.requireActual('react-native');
 return {__esModule:true,default:class Lottie extends R.Component<any>{pause(){}play(){}reset(){}
  render(){const t=performance.now();const s=JSON.stringify(this.props.source);(globalThis as any).__lottie.count++;(globalThis as any).__lottie.ms+=performance.now()-t;(globalThis as any).__lottie.bytes+=s.length;return R.createElement(View,{testID:'lottie'})}}};
});

const g=globalThis as any;
g.IS_REACT_ACT_ENVIRONMENT=true;
const renderer=require('react-test-renderer');
const {RoutineContext}=require('../features/routine/RoutineProvider');
const {MainTabs}=require('../navigation/PriorityTabs');
const {ThemeProvider}=require('../theme/ThemeContext');
const {MotionProvider}=require('../features/routine/motion');

const pad='뜻'.repeat(9);
export function bigRecord():RoutineData{
 const now=new Date(),key=routineDay(now);
 let d=addDeck(emptyData(),'d',Array.from({length:2400},(_,i)=>({front:`w${i}`,back:pad})),'d',now);
 d=planStudy(d,key);
 const words=d.words,days:RoutineData['days']={...d.days};
 for(let i=1;i<=150;i++){const k=new Date(now.getTime()-i*864e5).toISOString().slice(0,10),ids=words.slice(i,i+40).map(w=>w.id);days[k]={...getDay(d,k),plan:{ids,reviewIds:ids.slice(0,20),newLimit:20},complete:ids.slice(0,30),responses:40,studySeconds:900};}
 const reviewHistory=Array.from({length:150},(_,i)=>({id:`e${i}`,wordId:words[i%2400].id,deckId:'d',day:new Date(now.getTime()-(i%150)*864e5).toISOString().slice(0,10),at:now.toISOString(),grade:3,seconds:8,phase:'review',mode:'daily',before:words[i%2400].card,after:words[i%2400].card,completed:true}));
 return {...d,days,reviewHistory} as RoutineData;
}
const median=(a:number[])=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]??0};
const round=(n:number)=>Math.round(n*10)/10;
const act=renderer.act;
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const TABS=[['오늘','tab.today'],['학습','tab.study'],['목표','tab.goal'],['기록','tab.records']] as const;

function makeValue(data:RoutineData,now=new Date()){return {accountId:'u',data,ready:true,error:null,native:null,refreshNative:async()=>{},dayKey:routineDay(now),now,update:async()=>{},updateNow:async()=>{},readSaved:()=>data,undoStudy:async()=>{},retryStudyAdjustment:()=>{},syncingDecks:false,deckError:null,syncDecks:async()=>0,backupState:{busy:false,lastAt:null,error:null},backupNow:async()=>{},restoreBackup:async()=>{},restoreSetAside:async()=>({back:0,stay:0})};}
let setValue:(v:any)=>void=()=>{};
const navRef=createNavigationContainerRef<any>();
const {createNativeStackNavigator}=require('@react-navigation/native-stack');
const Stack=createNativeStackNavigator();
const Dummy=()=>null;
function RootLike(){return <Stack.Navigator screenOptions={{headerShown:false}}><Stack.Screen name="Main" component={MainTabs}/>{Array.from({length:84},(_,i)=><Stack.Screen key={i} name={'S'+i} component={Dummy}/>)}</Stack.Navigator>;}
const APP_FIX=process.env.BL134_APPFIX==='1';
const stableRoot=<RootLike/>;
const stableTheme={...DefaultTheme,colors:{...DefaultTheme.colors}};
/** App.tsx와 같은 모양: 화면이 바뀌면 screen 상태가 바뀌고 navTheme을 새로 만든다. */
function Harness({data}:{data:RoutineData}){
 const [value,set]=React.useState(()=>makeValue(data));setValue=set;
 const [,setScreen]=React.useState<string|null>(null);
 const see=()=>setScreen(navRef.getCurrentRoute()?.name??null);
 const navTheme=APP_FIX?stableTheme:{...DefaultTheme,colors:{...DefaultTheme.colors}};
 return <RoutineContext.Provider value={value}><NavigationContainer ref={navRef} theme={navTheme} onReady={see} onStateChange={see}>{APP_FIX?stableRoot:<RootLike/>}</NavigationContainer></RoutineContext.Provider>;
}
const resetProbes=()=>{g.__tabs={};g.__lottie={count:0,ms:0,bytes:0};};
async function mount(data:RoutineData){let tree:any;await act(async()=>{tree=renderer.create(<ThemeProvider><MotionProvider><Harness data={data}/></MotionProvider></ThemeProvider>);await wait(1400);});return tree;}
function tabButton(tree:any,label:string){return tree.root.findAll((n:any)=>n.props.accessibilityRole==='tab'&&n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];}
/** 탭을 누른 순간부터 그 렌더가 끝날 때까지(act 안 동기 시간) */
async function press(tree:any,label:string){const t=performance.now();let end=0;await act(async()=>{tabButton(tree,label).props.onPress();end=performance.now();});const syncMs=end-t;const flushed=performance.now()-t;await act(async()=>{await wait(170);});return {syncMs,flushed};}

test('bench',async()=>{
 jest.setTimeout(600000);
 const data=bigRecord(),size=Buffer.byteLength(JSON.stringify(data));
 const out:string[]=[`기록 ${(size/1000).toFixed(0)}KB, 단어 ${data.words.length}, jitless=${process.execArgv.join(' ')||(process.env.NODE_OPTIONS??'')}`];
 const REPS=7;
 {const t=performance.now();let x=0;for(let i=0;i<3e7;i++)x+=i%7;out.push(`보정: 3천만 번 반복 ${Math.round(performance.now()-t)}ms (${x>0?'ok':''})`);}
 {const M=require('../lib/routineModel'),A=require('../lib/routineActivity'),L=require('../lib/lapseWords'),P=require('../lib/personalBests'),Mo=require('../lib/moneyRewards'),key=routineDay(new Date());
  const noPlan={...data,days:Object.fromEntries(Object.entries(data.days).filter(([k])=>k!==key))} as RoutineData;
  const time=(fn:()=>unknown)=>{const t=performance.now();for(let i=0;i<60;i++)fn();return Math.round((performance.now()-t)/60*100)/100;};
  const day=M.getDay(data,key);const month=key.slice(0,7);
  const rows:[string,()=>unknown][]=[['planStudy 계획 없을 때(하루 첫 진입)',()=>M.planStudy(noPlan,key)],['planStudy 계획 있을 때',()=>M.planStudy(data,key)],['학습 pending 필터(words×plan.includes)',()=>data.words.filter((w:any)=>M.canStudyWord(w,key)&&day.plan?.ids.includes(w.id)&&!day.complete.includes(w.id))],['lapseWords',()=>L.lapseWords(data)],['routineStreak',()=>A.routineStreak(data,key)],['moneySummary',()=>Mo.moneySummary(data)],['달력 월 활동(activityDays+routineActivities)',()=>A.activityDays(data).filter((k:string)=>k.startsWith(month)&&A.routineActivities(data,k).some(A.isActivityComplete))],['personalBests',()=>P.personalBests(data,Date.now())]];
  out.push('','| 순수 계산(60회 평균) | ms |','|---|---|');for(const [n,fn] of rows){try{out.push(`| ${n} | ${time(fn)} |`)}catch(e){out.push(`| ${n} | 실패 ${e} |`)}}
 }
 // 예열 1회 버림
 {resetProbes();const t=await mount(data);for(const [l] of TABS.slice(1))await press(t,l);await act(async()=>t.unmount());}
 const preload:Record<string,number[]>={};const first:Record<string,number[]>={};const firstTab:Record<string,number[]>={};const back:Record<string,number[]>={},backBy:Record<string,number[]>={},backCount:Record<string,number[]>={},tick:number[]=[];const tickBy:Record<string,number[]>={};let lottieFirst=0,lottieBack=0,lottieTick=0,lottieMs=0;
 for(let rep=0;rep<REPS;rep++){
  resetProbes();const tree=await mount(data);
  (first['오늘 (앱 시작)']??=[]).push(g.__tabs['tab.today']?.commits[0]??0);for(const [l,id] of TABS.slice(1))(preload[l]??=[]).push(g.__tabs[id]?.commits[0]??0);
  for(const [l,id] of TABS.slice(1)){resetProbes();const r=await press(tree,l);(first[l]??=[]).push(r.flushed);(firstTab[l]??=[]).push(g.__tabs[id]?.commits[0]??0);lottieFirst+=g.__lottie.count;lottieMs+=g.__lottie.ms;}
  // 네 탭 다 연 뒤 다시 돌아가기
  for(const [l] of [TABS[0],TABS[1],TABS[2],TABS[3],TABS[0]]){resetProbes();const r=await press(tree,l);(back[l]??=[]).push(r.flushed);lottieBack+=g.__lottie.count;for(const [,id] of TABS){const key=l+'|'+id;(backBy[key]??=[]).push(g.__tabs[id]?.ms??0);(backCount[key]??=[]).push((g.__tabs[id]?.commits.length)??0);}}
  // 15초 시계 한 번(RoutineProvider now만 바뀜), 지금 보는 탭은 오늘
  resetProbes();const t=performance.now();await act(async()=>{setValue(makeValue(data));});tick.push(performance.now()-t);lottieTick+=g.__lottie.count;
  for(const [,id] of TABS)(tickBy[id]??=[]).push(g.__tabs[id]?.ms??0);
  await act(async()=>tree.unmount());
 }
 out.push('',`| 측정(중앙값 ${REPS}회) | ms |`,'|---|---|');
 for(const k in first)out.push(`| 첫 진입 ${k} | ${round(median(first[k]))}${firstTab[k]?` (탭 자체 ${round(median(firstTab[k]))})`:''} |`);
 for(const k in back)out.push(`| 다시 진입 ${k} | ${round(median(back[k]))} |`);
 for(const k in back){const parts=TABS.map(([n,id])=>`${n} ${round(median(backBy[k+'|'+id]))}ms/${median(backCount[k+'|'+id])}회`).join(', ');out.push(`| └ ${k}로 돌아갈 때 탭별 렌더 | ${parts} |`);}
 out.push(`| 15초 시계 1회 전체 | ${round(median(tick))} |`);
 for(const [l,id] of TABS)out.push(`| └ 숨은/보는 탭 ${l} 렌더 | ${round(median(tickBy[id]))} |`);
 out.push('',`미리 그리기(앱 시작 뒤 한가할 때) ${Object.keys(preload).map(k=>k+' '+round(median(preload[k]))+'ms').join(', ')}`);
 out.push('',`Lottie 렌더(회차당) 첫 진입 ${lottieFirst/REPS}회 / 다시 진입 ${lottieBack/REPS}회 / 시계 ${lottieTick/REPS}회, 첫 진입 JSON.stringify 합 ${round(lottieMs/REPS)}ms`);
 fs.writeFileSync(process.env.BL134_OUT!,out.join('\n')+'\n');
},600000);
void realLottieStringify;void lottie;
