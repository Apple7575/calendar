import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,AppState,View,type GestureResponderEvent} from 'react-native';
import {usePreventRemove} from '@react-navigation/native';
import {RootScreenProps} from '../../navigation/types';
import {getScreenTimeStatus,runScreenTimeAction,startScreenTimePass,type ScreenTimeStatus} from '../../lib/screenTime';
import {gateView,gateWords,HOLD_SECONDS,loadPassMinutes,onPassMinutes,passMinutes} from '../../lib/useGate';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {UseGateModes} from './UseGateModes';
import {Action,Copy,Link,Notice,Page} from './ui';
import {InfoTip} from './InfoTip';
import {HoldSlots,PassTicket,TicketCard,TicketTear} from './GateTicket';

const TITLE='입장 체크';
const RULES:[string,string]=['남은 총시간 안에서만 쓸 수 있어요.','쓴 만큼 남은 시간에서 빠지고, 다 쓰면 다시 잠겨요.'];

type Mode='hold'|'words';
type Disclosure={revision:ReturnType<typeof useRoutine>['data']['words'];id:string;front:string;back:string};

/** A ten-second hold or a look at studied words. This screen never grades, saves a review or grants rewards. */
export function UseGateScreen({navigation,route}:RootScreenProps<'UseGate'>){
 const {data,native,refreshNative,accountId,dayKey}=useRoutine(),{colors:c}=useTheme();
 const words=useMemo(()=>gateWords(data,Date.now()),[data.words]);
 const [mode,setMode]=useState<Mode>('hold'),[minutes,setMinutes]=useState(passMinutes());
 const [fingers,setFingers]=useState(0),[heldFrom,setHeldFrom]=useState<number|null>(null),[now,setNow]=useState(Date.now());
 const [shown,setShown]=useState(0),[flipped,setFlipped]=useState<Disclosure|null>(null);
 const [busy,setBusy]=useState(false),[done,setDone]=useState<number|null>(null),[error,setError]=useState('');
 const [refreshError,setRefreshError]=useState(false);
 const passed=useRef(false),inFlight=useRef(false),live=useRef(true);
 const home=useRef(route.params?.homeUse?{...route.params.homeUse,generation:0}:null),homePassOpened=useRef(false),restoring=useRef(false);
 const identity=useRef({accountId,dayKey,generation:0});identity.current={accountId,dayKey,generation:identity.current.generation+(identity.current.accountId!==accountId||identity.current.dayKey!==dayKey?1:0)};
 const [restored,setRestored]=useState(false);
 const ownsHome=!!home.current&&home.current.accountId===accountId&&home.current.day===dayKey&&home.current.generation===identity.current.generation;
 const [homeNative,setHomeNative]=useState<{source:ScreenTimeStatus|null;value:ScreenTimeStatus|null}>();
 useEffect(()=>{
  if(!ownsHome)return;let current=true;const generation=identity.current.generation;
  void getScreenTimeStatus().then(value=>{if(current&&live.current&&identity.current.generation===generation){setHomeNative({source:native,value});if(!value)setError('기기 상태를 확인하지 못했어요. 다시 확인해 주세요.');}}).catch(()=>{if(current&&live.current&&identity.current.generation===generation){setHomeNative({source:native,value:null});setError('기기 상태를 확인하지 못했어요. 다시 확인해 주세요.');}});
  return()=>{current=false};
 },[ownsHome]);
 usePreventRemove(ownsHome&&home.current?.restoreOff===true&&!homePassOpened.current&&!restored,({data:exit})=>{
  // A native pass already in flight cannot be cancelled. Stay until it settles, then let the user leave.
  if(inFlight.current||restoring.current)return;
  restoring.current=true;setBusy(true);setError('');
  void (async()=>{
   try{
    const current=await getScreenTimeStatus(),owner=home.current;
    const owns=()=>!!owner&&identity.current.accountId===owner.accountId&&identity.current.dayKey===owner.day&&identity.current.generation===owner.generation;
    if(owner&&owns()&&current?.day===owner.day){
     if(typeof current.usingRewards!=='boolean'||typeof current.locked!=='boolean')throw new Error('기기 사용 설정을 확인하지 못했어요. 다시 닫아 주세요.');
     // A pass/open state created elsewhere is authoritative; do not pause it as a cancelled preparation.
     if(current.usingRewards===true&&current.locked===true&&!((current.passMinutesLeft??0)>0)){
      await runScreenTimeAction('pauseRewardUse');
      const after=await getScreenTimeStatus();
      if(!after||after.day!==owner.day||after.usingRewards!==false)throw new Error('시간 사용 설정을 복원하지 못했어요. 다시 닫아 주세요.');
     }
    }else if(owns()&&!current)throw new Error('기기 상태를 확인하지 못했어요. 다시 닫아 주세요.');
    if(owner&&!owns())return;await refreshNative();if(!live.current||owner&&!owns())return;setRestored(true);navigation.dispatch(exit.action);
   }catch(e){if(live.current)setError(e instanceof Error?e.message:'시간 사용 설정을 복원하지 못했어요.');}
   finally{restoring.current=false;if(live.current)setBusy(false);}
  })();
 });
 const foreground=useRef(AppState.currentState==null||AppState.currentState==='active'),focused=useRef(true);
 const holdStart=useRef<number|null>(null),touchCount=useRef(0);
 const resetHold=useCallback(()=>{holdStart.current=null;touchCount.current=0;setHeldFrom(null);setFingers(0);setNow(Date.now());},[]);
 const view=gateView(homeNative&&homeNative.source===native?homeNative.value:native),total=words.length,word=words[shown];
 // A passive reset runs after commit: gate the meaning against the exact revealed revision during render.
 const meaningVisible=!!word&&flipped!==null&&flipped.revision===data.words&&flipped.id===word.id&&flipped.front===word.front&&flipped.back===word.back;

 useEffect(()=>{live.current=true;return()=>{live.current=false;holdStart.current=null;touchCount.current=0}},[]);
 useEffect(()=>{const off=onPassMinutes(setMinutes);void loadPassMinutes().then(n=>{if(live.current)setMinutes(n)});return off;},[]);
 useEffect(()=>{if(heldFrom===null)return;const id=setInterval(()=>setNow(Date.now()),100);return()=>clearInterval(id);},[heldFrom]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{foreground.current=state==='active';if(!foreground.current){resetHold();setFlipped(null)}});
  const blur=navigation.addListener?.('blur',()=>{focused.current=false;resetHold();setFlipped(null)});
  const focus=navigation.addListener?.('focus',()=>{focused.current=true;resetHold()});
  return()=>{sub.remove();blur?.();focus?.()};
 },[navigation,resetHold]);
 useEffect(()=>{if(!view.active)resetHold();},[view.active,resetHold]);
 useEffect(()=>{setShown(0);setFlipped(null);if(!words.length){setMode('hold');resetHold()}},[words,resetHold]);
 useEffect(()=>{
  if(mode==='words'&&word&&foreground.current&&focused.current)AccessibilityInfo.announceForAccessibility?.(`${shown+1}번째, 전체 ${total}장, ${word.front}, 한국어 뜻 숨김`);
 },[mode,shown,total,word?.id]);

 const pass=async(source:Mode)=>{
  if(restoring.current||passed.current||inFlight.current||!live.current||!foreground.current||!focused.current||!view.active||home.current&&(home.current.accountId!==identity.current.accountId||home.current.day!==identity.current.dayKey||home.current.generation!==identity.current.generation))return;
  if(source==='hold'&&(holdStart.current===null||touchCount.current<2||Date.now()-holdStart.current<HOLD_SECONDS*1000))return;
  // Both the interval and the last-word button can fire twice before React renders busy.
  passed.current=true;inFlight.current=true;setBusy(true);setError('');setRefreshError(false);resetHold();
  let opened=false;
  try{await startScreenTimePass(minutes);opened=true;homePassOpened.current=true;if(live.current)setDone(minutes)}
  catch(e){passed.current=false;if(live.current)setError((e instanceof Error?e.message:'입장권을 받지 못했어요.')+(source==='hold'?' 손을 뗀 뒤 다시 눌러 주세요.':' 다시 시도해 주세요.'))}
  finally{
   // Refresh failure must never turn a successful native pass into a retry that opens it twice.
   try{await refreshNative()}catch{if(live.current&&opened)setRefreshError(true)}
   inFlight.current=false;if(live.current)setBusy(false);
  }
 };

 const touches=(e:GestureResponderEvent,starting=false)=>{
  const n=e.nativeEvent.touches?.length??0;
  if(mode!=='hold'||inFlight.current||passed.current||!foreground.current||!focused.current){resetHold();return}
  if(n<2){resetHold();return}
  // A move after cancel/background/failure cannot silently restart the hold: a new touch starts it.
  if(!starting&&holdStart.current===null)return;
  touchCount.current=n;setFingers(n);
  if(holdStart.current===null){holdStart.current=Date.now();setHeldFrom(holdStart.current)}
  setNow(Date.now());
 };
 const held=heldFrom===null?0:Math.max(0,Math.min(HOLD_SECONDS,(now-heldFrom)/1000));
 useEffect(()=>{if(mode==='hold'&&held>=HOLD_SECONDS&&done===null)void pass('hold');},[held,mode,done]);
 const chooseMode=(next:Mode)=>{if(inFlight.current||passed.current)return;setMode(next);setFlipped(null);setError('');resetHold()};
 const nextWord=()=>{if(inFlight.current||passed.current||!foreground.current||!focused.current||!word)return;if(shown+1>=total){void pass('words');return}setShown(shown+1);setFlipped(null);setError('')};
 const reveal=()=>{if(inFlight.current||!word)return;setFlipped({revision:data.words,id:word.id,front:word.front,back:word.back});AccessibilityInfo.announceForAccessibility?.('한국어 뜻을 공개했어요')};
 const close=<Link label="닫기" disabled={busy} onPress={()=>{resetHold();navigation.goBack()}}/>;

 if(done!==null)return <Page title={TITLE} right={close} footer={<Action label="돌아가기" onPress={()=>navigation.goBack()}/>}>
  <Copy variant="section">{`${done}분 입장권이 나왔어요`}</Copy>
  <PassTicket minutes={done} rules={RULES}/>
  {refreshError?<Notice>입장권은 나왔지만 남은 시간을 새로 확인하지 못했어요. 다시 열지 말고 돌아가서 확인해 주세요.</Notice>:null}
 </Page>;
 if(!view.active)return <Page title={TITLE} right={close}><Notice tone="warning">{home.current&&error?error:'시간 사용을 켜야 입장 체크를 할 수 있어요.'}</Notice><Action label="돌아가기" onPress={()=>navigation.goBack()}/></Page>;

 const wordActions=mode==='words'&&word?<View style={{gap:space.xs}}>
  {meaningVisible?<Copy variant="caption" muted>한국어 뜻을 보고 있어요</Copy>:<Action secondary label="한국어 뜻 보기" disabled={busy} onPress={reveal}/>}
  <Action label={busy?'입장권 받는 중…':error?`다시 시도 · ${minutes}분 열기`:shown+1>=total?`다 봤어요 · ${minutes}분 열기`:'다음 단어'} disabled={busy} loading={busy} onPress={nextWord}/>
 </View>:undefined;
 return <Page title={TITLE} right={close} scrollEnabled={mode!=='hold'} footer={wordActions}>
  <View style={{flexDirection:'row',alignItems:'center',gap:2}}><View style={{flexShrink:1}}><Copy>{`체크하면 최대 ${minutes}분 입장권을 받아요.`}</Copy></View><InfoTip text={['남은 총시간 범위에서만 쓸 수 있어요.','쓴 만큼 남은 시간에서 빠져요.','채점·보상은 없어요.']} label="입장권 도움말"/></View>
  {view.passLeft>0?<Notice tone="info">{`지금 입장권이 ${view.passLeft}분 남아 있어요.`}</Notice>:null}
  {total?<UseGateModes value={mode} disabled={busy} onChange={chooseMode} items={[{id:'hold',label:`두 손가락 ${HOLD_SECONDS}초`},{id:'words',label:`단어 ${total}장 보기`}]}/>:<Notice>{`아직 본 단어가 없어요. 두 손가락 ${HOLD_SECONDS}초로 체크할 수 있어요.`}</Notice>}
  {error?<Notice tone="error">{error}</Notice>:null}
  {mode==='hold'?<View testID="gate-hold-area" accessible accessibilityLabel={`두 손가락으로 ${HOLD_SECONDS}초 누르기, ${Math.ceil(HOLD_SECONDS-held)}초 남음`} accessibilityValue={{min:0,max:HOLD_SECONDS,now:Math.floor(held),text:`${Math.ceil(HOLD_SECONDS-held)}초 남음`}} onTouchStart={e=>touches(e,true)} onTouchMove={e=>touches(e)} onTouchEnd={e=>touches(e)} onTouchCancel={resetHold}
   style={{minHeight:300}}>
   <TicketCard highlight={fingers>=2} style={{flexGrow:1}}>
    <View style={{minHeight:170,alignItems:'center',justifyContent:'center',gap:4}}>
     <Copy variant="caption" muted weight="800" style={{letterSpacing:1}}>입장 체크</Copy>
     <Copy size={busy?28:60} weight="800" style={{lineHeight:busy?40:66,fontVariant:['tabular-nums']}}>{busy?'입장권 받는 중…':`${Math.ceil(HOLD_SECONDS-held)}초`}</Copy>
     <Copy muted>{fingers>=2?'그대로 두세요':'두 손가락을 대고 있어요'}</Copy>
    </View>
    <TicketTear inset={22}/>
    <View style={{gap:space.xs,paddingTop:space.xs}}>
     <HoldSlots filled={Math.floor(held)} total={HOLD_SECONDS}/>
     <Copy variant="caption" muted>{fingers>=2?'손을 떼면 처음부터예요.':`${HOLD_SECONDS}칸이 다 차면 입장권이 나와요.`}</Copy>
    </View>
   </TicketCard>
  </View>:null}
  {mode==='words'&&word?<View style={{gap:space.sm}}>
   <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:space.xs}}><Copy variant="label">{`${shown+1} / ${total}장`}</Copy><Copy variant="caption" muted>{meaningVisible?'한국어 뜻 공개됨':'단어'}</Copy></View>
   <View accessibilityRole="progressbar" accessibilityLabel="단어 보기 진행" accessibilityValue={{min:0,max:total,now:shown+1,text:`${shown+1} / ${total}장`}} style={{height:4,borderRadius:2,backgroundColor:c.border,overflow:'hidden'}}><View style={{height:4,width:`${((shown+1)/total)*100}%`,backgroundColor:c.primary}}/></View>
   <TicketCard>
    <Copy size={40} weight="800" style={{lineHeight:52}}>{word.front}</Copy>
    <TicketTear inset={22}/>
    {meaningVisible?<View style={{gap:space.xxs,paddingTop:space.xs}}><Copy variant="caption" muted>한국어 뜻</Copy><Copy size={24} weight="700" style={{lineHeight:34}}>{word.back.trim()||'등록된 한국어 뜻이 없어요.'}</Copy></View>:<Copy style={{paddingTop:space.xs}}>한국어 뜻을 가렸어요</Copy>}
   </TicketCard>
  </View>:null}
 </Page>;
}
