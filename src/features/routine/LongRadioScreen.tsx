import React,{useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {resolveStudyAudio} from '../../lib/studyAudio';
import {radioCanStart} from '../../lib/commuteRadio';
import {stopRadio} from '../../lib/commuteRadioPlayer';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {LONG_RADIO_FAKE,longRadioHomeLine,longRadioPlace,longRadioPrograms,previewWords,type LongProgram,type PreviewWord} from '../../lib/longRadio';
import {fakeLongResolver,LONG_RATES,longRadioState,pauseLongRadio,playWordSound,realLongResolver,resumeLongRadio,seekLongRadio,setLongRate,startLongRadio,stopLongRadio,subscribeLongRadio} from '../../lib/longRadioPlayer';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {LongRadioTranscriptRow} from './LongRadioTranscriptRow';
import {LongRadioWordSheet} from './LongRadioWordSheet';
import type {RadioWordSource} from './longRadioWordCapture';
import {MenuRow} from './experience';
import {Action,CardView,Copy,Icon,Link,Notice,Page} from './ui';
import {InfoTip} from './InfoTip';

/**
 * 일본어 긴 라디오 (BL-124, Diana 시안 01~05). 듣기 전 단어 보기 → 듣기(소리만 / 글 함께 보기 / 걷는 중 큰 글자).
 * 문장을 누르면 그 자리부터, 이전·다음 문장, 속도 3단, 지금 문장 표시. 화면을 꺼도 계속 난다.
 * 단어 보기·듣기는 시험·점수·기록·보상 없이 보기만 한다(돈·스크린타임 규칙은 건드리지 않는다).
 */
const useLong=()=>useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
const resolver=LONG_RADIO_FAKE?fakeLongResolver:realLongResolver;
const firstProgram=():LongProgram|null=>longRadioPrograms()[0]??null;
type View3='sound'|'text'|'big';

/** 학습 홈 한 줄. 프로그램이 없으면 숨는다. 스위치·FeatureBoundary는 부르는 쪽이 감싼다. */
export function LongRadioHomeLine({onOpen}:{onOpen:()=>void}){
 const radio=useLong(),line=longRadioHomeLine(firstProgram());
 if(!line)return null;
 return <MenuRow title={radio.status==='idle'?line:radio.status==='playing'?'듣는 중 · 긴 라디오':'멈춤 · 긴 라디오'} subtitle="문장별 음성을 이어 듣고, 듣기 전에 낯선 단어를 봐요" icon="radio-outline" onPress={onOpen}/>;
}

/** 화면 없이 도는 부분: 스위치가 꺼지거나 공부 타이머가 집중을 시작하면 멈춘다(집중 소리와 겹치지 않게). */
export function LongRadioGuard(){
 const {data}=useRoutine(),on=useFeatureSwitches().longRadio,canPlay=radioCanStart(data);
 useEffect(()=>{if(!on||!canPlay)void stopLongRadio();},[on,canPlay]);
 useEffect(()=>()=>{void stopLongRadio();},[]);
 return null;
}

export function LongRadioScreen(props:RootScreenProps<'LongRadio'>){
 const switches=useFeatureSwitches(),close=<Link label="닫기" onPress={()=>props.navigation.goBack()}/>;
 const rest=<Page title="긴 라디오" right={close}><CardView><Copy>긴 라디오를 잠시 쉬어요. 단어장과 복습 기록은 그대로예요.</Copy></CardView></Page>;
 if(!switches.longRadio)return rest;
 return <FeatureBoundary name="long-radio" fallback={rest}><LongRadioBody close={close}/></FeatureBoundary>;
}

const whyLabel=(w:PreviewWord)=>w.why==='weak'?'자주 틀려요':'처음 봐요';

function LongRadioBody({close}:{close:React.ReactNode}){
 const {data}=useRoutine(),radio=useLong(),canStart=radioCanStart(data),programs=useMemo(()=>longRadioPrograms(),[]);
 const [selectedId,setSelectedId]=useState(()=>firstProgram()?.id),[picking,setPicking]=useState(false);
 // A playing queue survives leaving this screen: restore its program rather than showing ep01 over N2 audio.
 const active=radio.status==='idle'?undefined:programs.find(p=>p.sentences.some(s=>s.audio&&s.audio===radio.sentence?.audio));
 const program=active??programs.find(p=>p.id===selectedId)??programs[0]??null;
 const [sheet,setSheet]=useState<{list:boolean;word:PreviewWord|null}|null>(null);
 const words=useMemo(()=>program?previewWords(data,program):[],[data,program]);
 if(picking&&radio.status==='idle')return <Page title="이야기 고르기" right={<Link label="돌아가기" onPress={()=>setPicking(false)}/>}>
  <Copy muted>N2 목표 이야기 10편과 기존 아침 산책을 골라 들어요.</Copy>
  {programs.map(p=><MenuRow key={p.id} title={p.title} subtitle={[p.subtitle,p.durationSeconds?`${Math.floor(p.durationSeconds/60)}분 ${Math.round(p.durationSeconds%60)}초`:null].filter(Boolean).join(' · ')} icon="radio-outline" onPress={()=>{setSelectedId(p.id);setSheet(null);setPicking(false);}}/>)}
 </Page>;
 if(!program)return <Page title="긴 라디오" right={close}><CardView><Copy>아직 들을 긴 글이 없어요.</Copy></CardView></Page>;
 const start=async(from:number)=>{await stopRadio();await startLongRadio(program.sentences,resolver,from);}; // 통근 라디오와 한 번에 하나만
 // 단어 '소리 듣기': 덱에 이미 번들된 단어 음성이 있을 때만(새로 만들지 않음). 라디오가 도는 동안은 겹치지 않게 뺀다.
 const wordSound=(w:PreviewWord)=>radio.status!=='idle'?null:resolveStudyAudio(data.words.find(x=>x.fields?.Word===w.word&&resolveStudyAudio(x.fields,'word')!==null)?.fields,'word');
 const sheetEl=<WordSheet program={program} words={words} state={sheet} onChange={setSheet} soundFor={wordSound}/>;
 if(radio.status==='idle')return <>{<Preview program={program} words={words} canStart={canStart} close={close} onChoose={()=>setPicking(true)} onStart={()=>void start(0)} onWord={w=>setSheet({list:false,word:w})}/>}{sheetEl}</>;
 return <>{<Player program={program} words={words} canStart={canStart} close={close} onList={()=>setSheet({list:true,word:null})}/>}{sheetEl}</>;
}

/** 듣기 전에 단어 보기 (시안 01·05). */
function Preview({program,words,canStart,close,onStart,onChoose,onWord}:{program:LongProgram;words:PreviewWord[];canStart:boolean;close:React.ReactNode;onStart:()=>void;onChoose:()=>void;onWord:(w:PreviewWord)=>void}){
 const {colors:c}=useTheme(),fresh=words.filter(w=>w.why==='new').length,weak=words.length-fresh;
 const footer=<View style={{gap:8}}>
  <Action label="듣기 시작" icon="play" disabled={!canStart||!program.sentences.length} onPress={onStart}/>
 </View>;
 return <Page title="듣기 전에 단어 보기" right={close} footer={footer}>
  {!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.</Notice>:null}
  <CardView>
   <View style={{flexDirection:'row',alignItems:'center',gap:2}}><View style={{flexShrink:1}}><Copy weight="800">{program.title}</Copy></View><InfoTip text="단어 보기와 듣기는 기록·보상에 들어가지 않아요." label="긴 라디오 도움말" style={{marginVertical:-6}}/></View>
   {program.subtitle?<Copy muted size={13}>{program.subtitle}</Copy>:null}
   <Copy muted size={13}>{program.sentences.length}{program.unit??'문장'}{program.durationSeconds?` · 약 ${Math.round(program.durationSeconds/60)}분`:''}</Copy>
   <Link label="이야기 고르기" onPress={onChoose}/>
  </CardView>
  {words.length?<>
   <Notice tone="info">이 이야기에서 낯선 단어 {words.length}개만 먼저 볼게요. 안 배운 단어 {fresh}개{weak?` · 많이 틀린 단어 ${weak}개`:''}</Notice>
   {words.map(w=><Pressable key={w.word} accessibilityRole="button" accessibilityLabel={`${w.word} 뜻 보기`} onPress={()=>onWord(w)} style={{padding:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.card,gap:2}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}>
     <Text style={{color:c.text,fontSize:20,fontWeight:'800',flexShrink:1,minWidth:0}}>{w.word} <Text style={{fontSize:13,fontWeight:'400',color:c.textMuted}}>{w.reading}</Text></Text>
     <Text numberOfLines={1} style={{color:w.why==='weak'?c.text:c.primary,fontSize:12,fontWeight:'700',flexShrink:0}}>{whyLabel(w)}</Text> {/* 한 줄로 두고 줄어들지 않게: '자주 틀려/요'로 끊기던 것(June) */}
    </View>
    <Text style={{color:c.textMuted,fontSize:14}}>{w.meaning}{w.why==='weak'?` · ${w.lapses}번 틀렸어요`:''}</Text>
   </Pressable>)}
  </>:<Notice tone="info">오늘은 따로 익힐 단어가 없어요. 안 배운 단어도, 자주 틀린 단어도 나오지 않아요. 바로 들어도 돼요.</Notice>}
 </Page>;
}

/** 단어 시트 (시안 05): 읽기·뜻·이 이야기 속 문장. 목록(낯선 단어 다시 보기)에서도 같은 시트로 간다. */
function WordSheet({program,words,state,onChange,soundFor}:{soundFor:(w:PreviewWord)=>number|null;program:LongProgram;words:PreviewWord[];state:{list:boolean;word:PreviewWord|null}|null;onChange:(s:{list:boolean;word:PreviewWord|null}|null)=>void}){
 const {colors:c}=useTheme();
 if(!state)return null;
 const w=state.word,line=w?program.sentences[w.sentence]?.ja:undefined;
 return <Modal supportedOrientations={['portrait','landscape']} transparent animationType="slide" onRequestClose={()=>onChange(null)}>
  <Pressable accessibilityLabel="시트 닫기" onPress={()=>onChange(null)} style={{flex:1,backgroundColor:'rgba(0,0,0,0.45)',justifyContent:'flex-end'}}>
   <Pressable accessible={false} style={{backgroundColor:c.surface,borderTopLeftRadius:20,borderTopRightRadius:20,padding:20,gap:12,maxHeight:'80%'}}>
    {w?<>
     <Text style={{color:c.text,fontSize:30,fontWeight:'800'}}>{w.word} <Text style={{fontSize:15,fontWeight:'400',color:c.textMuted}}>{w.reading}</Text></Text>
     <Text style={{color:c.text,fontSize:17}}>{w.meaning}</Text>
     {line?<View style={{padding:12,borderRadius:12,backgroundColor:c.card,gap:4}}><Text style={{color:c.textMuted,fontSize:12}}>이 이야기에서</Text><Text style={{color:c.text,fontSize:17}}>{line}</Text></View>:null}
     {soundFor(w)!==null?<Action label="소리 듣기" icon="volume-high" secondary onPress={()=>void playWordSound(soundFor(w)!)}/>:null}
     {state.list?<Link label="목록으로" onPress={()=>onChange({list:true,word:null})}/>:null}
    </>:<ScrollView contentContainerStyle={{gap:8}}>
     <Text style={{color:c.text,fontSize:18,fontWeight:'800'}}>낯선 단어 {words.length}개</Text>
     {words.map(x=><Pressable key={x.word} accessibilityRole="button" onPress={()=>onChange({list:true,word:x})} style={{padding:12,borderRadius:12,borderWidth:1,borderColor:c.border}}>
      <Text style={{color:c.text,fontSize:17,fontWeight:'700'}}>{x.word} <Text style={{fontSize:13,fontWeight:'400',color:c.textMuted}}>{x.reading} · {x.meaning}</Text></Text>
     </Pressable>)}
    </ScrollView>}
    <Action label="닫기" onPress={()=>onChange(null)}/>
   </Pressable>
  </Pressable>
 </Modal>;
}

/** 이전 / 멈춤·이어 듣기 / 다음 (시안 02·04). 큰 글자 보기에서는 높이 84. */
function Controls({big,canStart,place,total,unit='문장'}:{big:boolean;canStart:boolean;place:number;total:number;unit?:'문장'|'구간'}){
 const theme=useTheme(),{colors:c}=theme,radio=useLong(),playing=radio.status==='playing';
 // Same on-fill contrast pair as the existing primary Action component.
 const onPrimary=theme.isDark?c.background:c.white;
 const btn=(label:string,icon:React.ComponentProps<typeof Icon>['name'],onPress:()=>void,primary=false,disabled=false)=>
  <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
   style={{flex:primary?1.6:1,minWidth:0,minHeight:big?84:primary?64:48,paddingVertical:10,paddingHorizontal:4,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:primary?c.primary:c.primarySoft,opacity:disabled?0.4:1}}>
   <Icon name={icon} size={big?28:24} color={primary?onPrimary:c.text}/>
   <Text style={{color:primary?onPrimary:c.text,fontSize:14,marginTop:4,textAlign:'center',flexShrink:1}}>{label}</Text>
  </Pressable>;
 return <View style={{gap:10}}>
  {big?null:<View accessibilityLabel={`${place} / ${total}${unit}`}><View style={{height:6,borderRadius:3,backgroundColor:c.border,overflow:'hidden'}}><View style={{height:6,width:`${total?Math.round(place/total*100):0}%`,backgroundColor:c.primary}}/></View></View>}
  <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
   {btn(`이전 ${unit}`,'chevron-back',()=>void seekLongRadio(Math.max(0,radio.index-1)),false,!canStart||radio.index===0)}
   {playing?btn('일시정지','pause',()=>void pauseLongRadio(),true):btn('이어 듣기','play',()=>void resumeLongRadio(),true,!canStart)}
   {btn(`다음 ${unit}`,'chevron-forward',()=>void seekLongRadio(radio.index+1),false,!canStart||radio.index>=total-1)}
  </View>
  {big?null:<Text style={{color:c.textMuted,fontSize:13,textAlign:'center'}}>{place} / {total}{unit}</Text>}
 </View>;
}

/** 듣는 중. 소리만(시안 02) · 글 함께 보기(03) · 걷는 중 큰 글자(04). 글 함께 보기는 꺼짐이 기본. */
function Player({program,words,canStart,close,onList}:{program:LongProgram;words:PreviewWord[];canStart:boolean;close:React.ReactNode;onList:()=>void}){
 const unit=program.unit??'문장';
 const {colors:c}=useTheme(),radio=useLong(),{place,total}=longRadioPlace(program.sentences.length,radio.index);
 const [view,setView]=useState<View3>('sound'),[showKo,setShowKo]=useState(false),[showReading,setShowReading]=useState(false),[follow,setFollow]=useState(true);
 const [capture,setCapture]=useState<RadioWordSource|null>(null);
 const [largePinned,setLargePinned]=useState<number|null>(null);
 const scroll=useRef<ScrollView>(null),ys=useRef<Record<number,number>>({});
 const jumpToCurrent=()=>{const y=ys.current[radio.index];if(y!==undefined)scroll.current?.scrollTo({y:Math.max(0,y-60),animated:false})};
 useEffect(()=>{if(view==='text'&&follow)jumpToCurrent();},[radio.index,view,follow]);
 const tap=(i:number)=>{if(canStart)void seekLongRadio(i);};
 const notices=<>
  {radio.stalled?<Notice tone="warning">소리가 끊겨서 멈췄어요(전화·알람 뒤일 수 있어요). 이어 듣기를 누르면 이 문장부터 다시 들려요.</Notice>:null}
  {radio.keepFailed?<Notice tone="warning">화면을 끄면 소리가 끊길 수 있어요. 화면을 켜 둔 채 들어 주세요.</Notice>:null}
  {!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.</Notice>:null}
 </>;
 const footer=<Controls big={view==='big'} canStart={canStart} place={place} total={total} unit={unit}/>;
 const chip=(label:string,on:boolean,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected:on}} onPress={onPress} style={{paddingHorizontal:14,minHeight:44,justifyContent:'center',borderRadius:22,backgroundColor:on?c.primarySoft:c.card,borderWidth:1,borderColor:on?c.primary:c.border}}><Text style={{color:c.text,fontSize:14,fontWeight:on?'800':'400'}}>{label}</Text></Pressable>;
 const openCapture=(index:number)=>{setFollow(false);setCapture({program,index})};
 const captureSheet=capture?<LongRadioWordSheet source={capture} onClose={()=>setCapture(null)}/>:null;
 const heading=<View style={{gap:4}}><Text style={{color:c.text,fontSize:22,lineHeight:30,fontWeight:'800'}}>{program.title}</Text>{program.subtitle?<Copy muted>{program.subtitle}</Copy>:null}<Copy muted>{radio.status==='playing'?'재생 중':'일시정지'} · {unit} {place} / {total}</Copy></View>;
 const modes=<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{chip('소리만',view==='sound',()=>setView('sound'))}{chip('대본',view==='text',()=>setView('text'))}</View>;

 if(view==='big'){
  const largeIndex=largePinned??radio.index,largeSentence=program.sentences[largeIndex];
  const near=(d:number)=>program.sentences[largeIndex+d]?.ja;
  return <Page title="걷는 중" showHeader={false} scrollable={false} footer={footer}>
   {captureSheet}
   <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingTop:12}}>
    <View style={{paddingHorizontal:12,minHeight:36,justifyContent:'center',borderRadius:18,backgroundColor:c.primarySoft}}><Text style={{color:c.text,fontSize:14,fontWeight:'700'}}>걷는 중 · {place} / {total}</Text></View>
    {chip('작게',false,()=>{setLargePinned(null);setView('text')})}
   </View>
   {notices}
   <ScrollView onScrollBeginDrag={()=>setFollow(false)} contentContainerStyle={{flexGrow:1,justifyContent:'center',gap:14,paddingVertical:16}}>
    {near(-1)?<Text numberOfLines={1} style={{color:c.textMuted,fontSize:17}}>{near(-1)}</Text>:null}
    <View onTouchStart={()=>{setFollow(false);setLargePinned(largeIndex)}}><Text selectable accessibilityLabel={largePinned===null?`지금 ${unit}`:`살펴보는 ${unit}`} style={{color:c.text,fontSize:unit==='구간'?28:30,fontWeight:'800',lineHeight:unit==='구간'?40:45}}>{largeSentence?.ja}</Text></View>
    {showKo&&largeSentence?.ko?<Text style={{color:c.textMuted,fontSize:19}}>{largeSentence.ko}</Text>:null}
    {near(1)?<Text numberOfLines={1} style={{color:c.textMuted,fontSize:17}}>{near(1)}</Text>:null}
    {largeSentence?<Action compact secondary label="이 원문에서 단어 저장" onPress={()=>openCapture(largeIndex)}/>:null}
    {largePinned!==null?<Action compact secondary label={`지금 ${unit}으로`} onPress={()=>setLargePinned(null)}/>:null}
   </ScrollView>
  </Page>;
 }

 if(view==='text'){
  return <Page title="일본어 긴 라디오" right={close} scrollable={false} footer={footer}>
   {captureSheet}
   {notices}
   <View style={{flex:1}}>
    <ScrollView ref={scroll} onScrollBeginDrag={()=>setFollow(false)} contentContainerStyle={{gap:12,paddingBottom:24}}>
     {heading}{modes}
     <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
      {chip('뜻 보기',showKo,()=>setShowKo(v=>!v))}{program.sentences.some(s=>s.reading)?chip('읽기 보기',showReading,()=>setShowReading(v=>!v)):null}{chip('큰 글자',false,()=>setView('big'))}{chip('글 끄기',false,()=>setView('sound'))}{chip('그만 듣기',false,()=>void stopLongRadio())}
      <InfoTip text={['원문을 길게 눌러 선택할 수 있어요.',`${unit} 이동은 ‘여기서 듣기’, 단어 입력·저장은 ‘단어 저장’을 눌러요.`]} label="대본 도움말" style={{alignSelf:'center'}}/>
     </View>
     {program.sentences.map((s,i)=>{
      const now=i===radio.index;
      return <LongRadioTranscriptRow key={String(s.id)} sentence={s} index={i} unit={unit} current={now} canSeek={canStart} onLayout={e=>{ys.current[i]=e.nativeEvent.layout.y}} onExplore={()=>setFollow(false)} onSeek={()=>tap(i)} onCapture={()=>openCapture(i)} showReading={showReading} showKo={showKo}/>;
     })}
    </ScrollView>
    {!follow?<Action compact secondary label={`지금 ${unit}으로`} onPress={()=>{setFollow(true);jumpToCurrent()}}/>:null}
   </View>
  </Page>;
 }

 return <Page title="일본어 긴 라디오" right={close} footer={footer}>
  {captureSheet}
  {notices}
  {heading}{modes}
  <View><View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy muted size={13}>말하는 속도</Copy><InfoTip text="대본을 열어도 재생 위치와 속도는 그대로예요." label="속도 도움말" style={{marginVertical:-8}}/></View>
   <View style={{flexDirection:'row',gap:6,marginTop:6}}>
    {LONG_RATES.map(r=><Pressable key={r} accessibilityRole="button" accessibilityLabel={`속도 ${r}배`} accessibilityState={{selected:radio.rate===r}} onPress={()=>void setLongRate(r)}
     style={{flex:1,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:radio.rate===r?c.primarySoft:c.card,borderWidth:1,borderColor:radio.rate===r?c.primary:c.border}}><Text style={{color:c.text,fontWeight:radio.rate===r?'800':'400'}}>{r.toFixed(1)}×</Text></Pressable>)}
   </View>
  </View>
  {words.length?<MenuRow title={`낯선 단어 ${words.length}개 다시 보기`} subtitle="뜻과 이 이야기 속 문장" icon="book-outline" onPress={onList}/>:null}
  <View style={{flexDirection:'row',alignItems:'center',gap:2}}><Link muted label="그만 듣기" onPress={()=>void stopLongRadio()}/><InfoTip text={['화면을 꺼도 계속 나고, 멈추려면 앱을 열어 주세요.','듣기는 기록·보상에 들어가지 않아요.']} label="듣기 도움말"/></View>
 </Page>;
}
