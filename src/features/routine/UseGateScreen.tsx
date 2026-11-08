import React,{useEffect,useMemo,useRef,useState} from 'react';
import {View,type GestureResponderEvent} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {startScreenTimePass} from '../../lib/screenTime';
import {gateView,gateWords,HOLD_SECONDS,loadPassMinutes,onPassMinutes,passMinutes} from '../../lib/useGate';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Segments} from './experience';
import {Action,CardView,Copy,Link,Notice,Page} from './ui';

type Mode='hold'|'words';

/**
 * BL-55 (lead's decision #49): the gate before the limited apps open. Two fingers for 30 seconds, or a look at 10 cards
 * already studied. Passing gives a pass of N minutes of use (startPass). Nothing here grades a card, saves a review or pays
 * a reward; the balance, penalty and money rules stay as they are (use during the pass counts as before).
 */
export function UseGateScreen({navigation}:RootScreenProps<'UseGate'>){
 const {data,native,refreshNative}=useRoutine(),{colors:c}=useTheme();
 const words=useMemo(()=>gateWords(data,Date.now()),[data.words]); // eslint-disable-line react-hooks/exhaustive-deps
 const [mode,setMode]=useState<Mode>('hold'),[minutes,setMinutes]=useState(passMinutes());
 const [fingers,setFingers]=useState(0),[heldFrom,setHeldFrom]=useState<number|null>(null),[now,setNow]=useState(Date.now());
 const [shown,setShown]=useState(0),[flipped,setFlipped]=useState(false);
 const [busy,setBusy]=useState(false),[done,setDone]=useState<number|null>(null),[error,setError]=useState('');
 const passed=useRef(false);
 useEffect(()=>{const off=onPassMinutes(setMinutes);void loadPassMinutes().then(setMinutes);return off;},[]);
 useEffect(()=>{if(heldFrom===null)return;const id=setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(id);},[heldFrom]);
 const view=gateView(native);

 const pass=async()=>{
  if(passed.current)return;
  passed.current=true;setBusy(true);setError('');
  try{await startScreenTimePass(minutes);setDone(minutes);}
  catch(e){passed.current=false;setError(e instanceof Error?e.message:'통행권을 받지 못했어요. 다시 해 주세요.');}
  finally{await refreshNative();setBusy(false);}
 };

 // Two fingers held: the clock runs; lifting either finger starts it over.
 const touches=(e:GestureResponderEvent)=>{
  const n=e.nativeEvent.touches?.length??0;setFingers(n);
  if(n>=2){setHeldFrom(h=>h??Date.now());setNow(Date.now());}else setHeldFrom(null);
 };
 const held=heldFrom===null?0:Math.min(HOLD_SECONDS,(now-heldFrom)/1000);
 useEffect(()=>{if(mode==='hold'&&held>=HOLD_SECONDS&&!done)void pass();},[held,mode,done]); // eslint-disable-line react-hooks/exhaustive-deps

 const total=words.length,word=words[shown];
 const nextWord=()=>{if(shown+1>=total){void pass();return;}setShown(shown+1);setFlipped(false);};

 if(done!==null)return <Page title="앱 열기 전 관문"><CardView><Copy variant="section">{done}분 열렸어요</Copy><Copy muted>제한 앱을 {done}분 쓸 수 있어요. 쓴 만큼 남은 시간에서 빠지고, 다 쓰면 다시 잠겨요.</Copy></CardView><Action label="돌아가기" onPress={()=>navigation.goBack()}/></Page>;
 if(!view.active)return <Page title="앱 열기 전 관문"><Notice tone="warning">시간 사용을 켜야 관문을 지날 수 있어요.</Notice><Action label="돌아가기" onPress={()=>navigation.goBack()}/></Page>;
 return <Page title="앱 열기 전 관문" scrollEnabled={mode!=='hold'}>
  <Copy muted>{`관문을 지나면 제한 앱이 ${minutes}분 열려요. 쓴 만큼 남은 시간에서 빠져요. 보상은 없어요.`}</Copy>
  {view.passLeft>0?<Notice tone="info">{`지금 통행권이 ${view.passLeft}분 남아 있어요.`}</Notice>:null}
  {/* BL-57 (Diana): with no studied words there is only one way through, so no choice to show. */}
  {total?<Segments value={mode} onChange={m=>{if(!busy){setMode(m);setHeldFrom(null);}}} items={[{id:'hold' as const,label:`두 손가락 ${HOLD_SECONDS}초`},{id:'words' as const,label:`단어 ${total}장 보기`}]}/>:null}
  {error?<Notice tone="error">{error}</Notice>:null}
  {mode==='hold'?<View testID="gate-hold-area" accessible accessibilityLabel={`두 손가락으로 ${HOLD_SECONDS}초 누르기`} onTouchStart={touches} onTouchMove={touches} onTouchEnd={touches} onTouchCancel={()=>{setFingers(0);setHeldFrom(null);}}
   style={{minHeight:280,borderRadius:24,borderWidth:2,borderColor:fingers>=2?c.primary:c.border,backgroundColor:c.card,alignItems:'center',justifyContent:'center',gap:space.sm,padding:space.lg}}>
   <Copy size={44} weight="800">{Math.ceil(HOLD_SECONDS-held)}</Copy>
   <Copy muted>{fingers>=2?'그대로 두세요. 손을 떼면 처음부터예요.':'두 손가락을 여기에 대고 있어요.'}</Copy>
   <View style={{height:8,alignSelf:'stretch',borderRadius:4,backgroundColor:c.border,overflow:'hidden'}}><View style={{height:8,width:`${(held/HOLD_SECONDS)*100}%`,backgroundColor:c.primary}}/></View>
  </View>:null}
  {mode==='words'&&word?<CardView>
   <Copy muted size={12}>{`${shown+1}/${total} · 보기만 해요. 채점·보상은 없어요.`}</Copy>
   <Copy size={28} weight="800">{word.front}</Copy>
   {flipped?<Copy>{word.back}</Copy>:<View style={{alignSelf:'flex-start'}}><Link label="뜻 보기" onPress={()=>setFlipped(true)}/></View>}
   <Action label={shown+1>=total?`다 봤어요 · ${minutes}분 열기`:'다음'} disabled={busy} onPress={nextWord}/>
  </CardView>:null}
 </Page>;
}
