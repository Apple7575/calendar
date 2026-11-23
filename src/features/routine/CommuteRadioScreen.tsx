import React,{useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {Pressable,ScrollView,Switch,Text,View} from 'react-native';
import {RADIO_CONTENTS,RADIO_CONTENT_LABEL,type RadioContent,radioCanStart,radioHomeLine,radioNotes} from '../../lib/commuteRadio';
import {RADIO_DECK_HINT,RADIO_DECK_IDS,RADIO_DECK_LABEL,radioDeckCounts,radioDeckQueue,type RadioDeckId} from '../../lib/radioDecks';
import {addBadAudio,badAudioNoteIds,removeBadAudio,setCommuteRadioDeck,useCommuteRadioPrefs,type BadAudioWord} from '../../lib/commuteRadioStore';
import {RADIO_RATES,setRadioRate,setRadioRepeat,pauseRadio,radioState,resumeRadio,seekRadio,skipRadioNote,startRadio,stopRadio,subscribeRadio} from '../../lib/commuteRadioPlayer';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {control,radii,space,type} from '../../theme/tokens';
import {tapLight} from '../../lib/haptics';
import {noteTap,tapName} from '../../lib/trail';
import {stopLongRadio} from '../../lib/longRadioPlayer';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {RootScreenProps} from '../../navigation/types';
import {useTrailView} from './useTrailView';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {MenuRow} from './experience';
import {CardView,Copy,Icon,IconAction,Link,Notice,Page} from './ui';
import {FocusMenuCard} from './FocusParking';
import type {FocusMenuColors} from './FocusMenu';
import {InfoTip} from './InfoTip';
import {GlassPopover,usePopoverAnchor} from './radio/GlassPopover';
import {FEATURE_COLORS,stdType} from '../../theme/standard';

/**
 * 통근 라디오 1단계 (BL-77, 결정 #53 A). 오늘 복습 카드의 일본어 녹음만 단어 → 예문으로 이어 튼다.
 * 잠금 화면 버튼은 없다: 앱에서 시작하고, 멈추려면 앱을 연다. 기록·보상에 아무것도 남기지 않는다.
 */
const useRadio=()=>useSyncExternalStore(subscribeRadio,radioState,radioState);

/** 학습 홈 단어 칸의 한 줄. 들을 카드가 없으면 숨는다. 스위치·FeatureBoundary는 부르는 쪽(StudyHomeScreen)이 감싼다. */
export function CommuteRadioHomeLine({onOpen}:{onOpen:()=>void}){
 const {data,dayKey}=useRoutine(),radio=useRadio(),prefs=useCommuteRadioPrefs(),line=useMemo(()=>radioHomeLine(data,dayKey,badAudioNoteIds(prefs)),[data,dayKey,prefs]);
 if(!line&&radio.status==='idle')return null;
 return <MenuRow title={radio.status==='idle'?line!:radio.status==='playing'?'듣는 중 · 통근 라디오':'멈춤 · 통근 라디오'} subtitle="일본어 녹음을 단어 → 예문으로 이어 들어요" icon="headset-outline" onPress={onOpen}/>;
}

/** 화면 없이 도는 부분: 공부 타이머가 집중을 시작하거나 스위치가 꺼지면 라디오를 멈춘다(집중 소리와 겹치지 않게). NextStudyGate 옆에 둔다. */
export function CommuteRadioGuard(){
 const {data}=useRoutine(),on=useFeatureSwitches().commuteRadio,canPlay=radioCanStart(data);
 useEffect(()=>{if(!on||!canPlay)void stopRadio();},[on,canPlay]);
 useEffect(()=>()=>{void stopRadio();},[]); // 로그아웃 등으로 저장이 바뀌면 멈춘다
 return null;
}

export function CommuteRadioScreen(props:RootScreenProps<'CommuteRadio'>){
 const switches=useFeatureSwitches(),close=<Link label="닫기" onPress={()=>props.navigation.goBack()}/>;
 const rest=<Page title="통근 라디오" right={close}><CardView><Copy>통근 라디오를 잠시 쉬어요. 단어장과 복습 기록은 그대로예요.</Copy></CardView></Page>;
 if(!switches.commuteRadio)return rest;
 return <FeatureBoundary name="commute-radio" fallback={rest}><CommuteRadioBody close={close}/></FeatureBoundary>;
}

/** 큰 동그라미 조작 버튼(C안). 걸으면서 한눈에 누르도록 재생·멈춤은 크게, 이전·다음은 작게 둔다. */
function RoundControl({icon,label,onPress,disabled=false,size,primary=false,testID}:{icon:React.ComponentProps<typeof Icon>['name'];label:string;onPress:()=>void;disabled?:boolean;size:number;primary?:boolean;testID?:string}){
 const theme=useTheme(),{colors:c}=theme,role=colorRoles(theme);
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={()=>{tapLight();noteTap(tapName('RoundControl',icon));onPress();}}
  style={({pressed})=>({width:size,height:size,borderRadius:size/2,alignItems:'center',justifyContent:'center',backgroundColor:primary?role.primary.fill:c.inputBg,opacity:disabled?.35:pressed?.75:1})}>
  <Icon name={icon} size={Math.round(size*.4)} color={primary?role.primary.on:c.text}/>
 </Pressable>;
}

/**
 * 듣기 설정 카드 (#DZRN6). 집중 타이머 ⋯ 메뉴와 같은 카드(FocusMenuCard)·같은 줄 모양을 쓰되, 색은 이 화면 테마를 따른다.
 * 바탕을 누르거나 뒤로 가기로 닫힌다. 고르는 동작은 화면에 있던 버튼과 똑같다(들을 내용은 멈춘 동안만 바꿀 수 있다).
 */
function RadioSettingsCard({open,close,idle,content,onContent,rate,repeat,showKorean,onKorean,flagWord,onFlag,bad,onRestore}:{open:boolean;close:()=>void;idle:boolean;content:RadioContent;onContent:(v:RadioContent)=>void;rate:number;repeat:boolean;showKorean:boolean;onKorean:(v:boolean)=>void;/** 지금 보이는 단어(없으면 거르기 줄이 꺼진다) */flagWord:string|null;onFlag:()=>void;bad:readonly BadAudioWord[];onRestore:(noteId:string)=>void}){
 const theme=useTheme(),{colors:c}=theme,role=colorRoles(theme);
 const menu:FocusMenuColors={text:c.text,muted:c.textMuted,accent:c.primary,onAccent:role.primary.on,panel:c.card,cell:c.inputBg,line:c.border};
 const chip=(selected:boolean,disabled=false)=>({minHeight:control.touch,paddingHorizontal:space.sm,justifyContent:'center' as const,borderRadius:radii.chip,borderWidth:1,borderColor:selected?c.primary:c.border,backgroundColor:selected?c.primary:'transparent',opacity:disabled?.5:1});
 const chipText=(selected:boolean)=>({...type.caption,fontWeight:'700' as const,color:selected?role.primary.on:c.text});
 const heading=(label:string)=><Text style={{...type.caption,color:c.textMuted,paddingHorizontal:space.sm,paddingTop:space.xs}}>{label}</Text>;
 // #JHKTB: 거른 단어 목록은 같은 카드 안에서 바꿔 보여 준다. 카드를 닫으면 다시 설정부터.
 const [listOpen,setListOpen]=useState(false);
 useEffect(()=>{if(!open)setListOpen(false)},[open]);
 const row=(icon:React.ComponentProps<typeof Icon>['name'],label:string,onPress:()=>void,disabled=false,hint?:string)=><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{disabled}} disabled={disabled} onPress={()=>{tapLight();noteTap(tapName('RadioSettings',icon));onPress();}} style={({pressed})=>({minHeight:48,flexDirection:'row',alignItems:'center',gap:space.sm,paddingHorizontal:space.sm,borderTopWidth:1,borderColor:c.border,opacity:disabled?.4:pressed?.6:1})}>
  <Icon name={icon} size={20}/><Text style={{...stdType.strong,color:c.text,flex:1}}>{label}</Text>
 </Pressable>;
 if(listOpen)return <FocusMenuCard open={open} close={close} colors={menu} inverted={false} landscape={false} surface={c.card} testID="radio-bad-list">
  <View style={{minHeight:control.touch,flexDirection:'row',alignItems:'center',gap:space.xs,paddingHorizontal:space.sm}}>
   <Pressable accessibilityRole="button" accessibilityLabel="듣기 설정으로 돌아가기" onPress={()=>setListOpen(false)} hitSlop={10} style={{minHeight:control.touch,justifyContent:'center'}}><Icon name="chevron-back" size={20}/></Pressable>
   <Text accessibilityRole="header" style={{...type.label,color:c.text,flex:1}}>거른 단어 {bad.length}개</Text>
  </View>
  <Text style={{...stdType.caption,color:c.textMuted,paddingHorizontal:space.sm,paddingBottom:space.xs}}>{bad.length?'음성이 이상하다고 표시한 단어예요. 단어 라디오에서만 빠지고, 단어 공부에는 그대로 나와요.':'거른 단어가 없어요.'}</Text>
  {bad.length?<ScrollView style={{maxHeight:320}}>{bad.map(b=><View key={b.noteId} style={{minHeight:56,flexDirection:'row',alignItems:'center',gap:space.sm,paddingHorizontal:space.sm,paddingVertical:6,borderTopWidth:1,borderColor:c.border}}>
   <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{...stdType.strong,color:c.text}}>{b.front||'이름 없는 단어'}</Text>{b.meaning?<Text numberOfLines={1} style={{...stdType.caption,color:c.textMuted}}>{b.meaning}</Text>:null}</View>
   <Pressable accessibilityRole="button" accessibilityLabel={`${b.front} 다시 넣기`} onPress={()=>{tapLight();onRestore(b.noteId);}} style={({pressed})=>({minHeight:control.touch,paddingHorizontal:12,borderRadius:8,justifyContent:'center',backgroundColor:c.inputBg,opacity:pressed?.6:1})}><Text style={{...stdType.caption,fontWeight:'600',color:c.text}}>다시 넣기</Text></Pressable>
  </View>)}</ScrollView>:null}
 </FocusMenuCard>;
 return <FocusMenuCard open={open} close={close} colors={menu} inverted={false} landscape={false} surface={c.card} testID="radio-settings">
  <View style={{minHeight:control.touch,justifyContent:'center',paddingHorizontal:space.sm}}><Text accessibilityRole="header" style={{...type.label,color:c.text}}>듣기 설정</Text></View>
  {heading('들을 내용')}
  <View accessibilityRole="radiogroup" style={{flexDirection:'row',flexWrap:'wrap',gap:space.xs,paddingHorizontal:space.sm,paddingVertical:space.xs}}>{RADIO_CONTENTS.map(value=><Pressable key={value} accessibilityRole="radio" aria-checked={content===value} accessibilityLabel={RADIO_CONTENT_LABEL[value]} accessibilityState={{checked:content===value,disabled:!idle}} disabled={!idle} onPress={()=>onContent(value)} style={chip(content===value,!idle)}><Text style={chipText(content===value)}>{RADIO_CONTENT_LABEL[value]}</Text></Pressable>)}</View>
  {!idle?<Text style={{...type.caption,color:c.textMuted,paddingHorizontal:space.sm}}>들을 내용을 바꾸려면 먼저 그만 듣기를 눌러 주세요.</Text>:null}
  {heading('재생 속도')}
  <View accessibilityRole="radiogroup" style={{flexDirection:'row',flexWrap:'wrap',gap:space.xs,paddingHorizontal:space.sm,paddingVertical:space.xs}}>{RADIO_RATES.map(value=><Pressable key={value} accessibilityRole="radio" aria-checked={rate===value} accessibilityLabel={value+'배속'} accessibilityState={{checked:rate===value}} onPress={()=>void setRadioRate(value)} style={chip(rate===value)}><Text style={chipText(rate===value)}>{value}×</Text></Pressable>)}</View>
  <View style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:space.sm,paddingHorizontal:space.sm,borderTopWidth:1,borderColor:c.border,marginTop:space.xs}}>
   <Icon name="language-outline" size={20}/>
   <Text style={{...type.label,color:c.text,flex:1}}>한국어 표시</Text>
   <Text style={{...type.caption,color:c.textMuted}}>{showKorean?'켜짐':'꺼짐'}</Text>
   <Switch accessibilityLabel="한국어 표시" value={showKorean} onValueChange={onKorean} trackColor={{true:c.primary,false:c.border}}/>
  </View>
  {row('repeat-outline',`무한 반복 · ${repeat?'켜짐':'꺼짐'}`,()=>setRadioRepeat(!repeat),false,'목록 끝에서 첫 녹음으로 돌아가요.')}
  {row('volume-mute-outline','이 단어 음성이 이상해요',onFlag,!flagWord,flagWord?`${flagWord} 단어를 단어 라디오에서 빼요. 단어 공부에는 그대로 나와요.`:undefined)}
  {row('list-outline',`거른 단어 ${bad.length}개 보기`,()=>setListOpen(true))}
 </FocusMenuCard>;
}

/** #HC56U 듣는 덱 고르기(유리 팝오버). 줄마다 단어 수를 보여 주고, 0개인 덱은 흐리게 두고 고를 수 없다. */
function RadioDeckPicker({open,onClose,anchor,deck,counts,onPick,listening}:{open:boolean;onClose:()=>void;anchor:React.ComponentProps<typeof GlassPopover>['anchor'];deck:RadioDeckId;counts:Record<RadioDeckId,number>;onPick:(deck:RadioDeckId)=>void;listening:boolean}){
 const FG='#FFFFFF',SUB='rgba(235,235,245,0.6)';
 return <GlassPopover open={open} onClose={onClose} anchor={anchor} place="below" align="left" width={300} height={listening?380:350} label="듣는 덱 고르기">
  <View accessibilityRole="radiogroup" style={{paddingVertical:6}}>
   {RADIO_DECK_IDS.map(id=>{const empty=!counts[id],selected=id===deck;
    return <Pressable key={id} testID={'radio-deck-'+id} accessibilityRole="radio" aria-checked={selected} accessibilityLabel={`${RADIO_DECK_LABEL[id]} ${counts[id]}개`} accessibilityHint={empty?'들을 단어가 없어서 고를 수 없어요':RADIO_DECK_HINT[id]} accessibilityState={{checked:selected,disabled:empty}} disabled={empty} onPress={()=>{tapLight();noteTap(tapName('RadioDeck',id));onPick(id);}} style={({pressed})=>({minHeight:60,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,opacity:empty?.35:pressed?.6:1})}>
     <View style={{flex:1,minWidth:0}}><Text style={{...stdType.strong,color:FG}}>{RADIO_DECK_LABEL[id]}</Text><Text numberOfLines={1} style={{...stdType.caption,color:SUB}}>{RADIO_DECK_HINT[id]}</Text></View>
     <Text style={{...stdType.body,color:selected?FEATURE_COLORS.radio:SUB,fontWeight:'600'}}>{counts[id]}개</Text>
     <View style={{width:20}}>{selected?<Icon name="checkmark" size={20} color={FEATURE_COLORS.radio}/>:null}</View>
    </Pressable>;})}
   {listening?<Text style={{...stdType.caption,color:SUB,paddingHorizontal:16,paddingVertical:8}}>다른 덱을 고르면 지금 듣던 것은 멈춰요.</Text>:null}
  </View>
 </GlassPopover>;
}

/** C안 "화면은 가볍게": 위에 듣는 덱, 지금 녹음 크게, 큰 재생 버튼. 들을 내용·속도·한국어·음성 거르기는 설정 카드에, 안내 글은 ⓘ 말풍선에 둔다. */
function CommuteRadioBody({close}:{close:React.ReactNode}){
 const {data,dayKey}=useRoutine(),radio=useRadio(),{colors:c}=useTheme(),[content,setContent]=useState<RadioContent>(radio.content??'both'),[showKorean,setShowKorean]=useState(true);
 const [settingsOpen,setSettingsOpen]=useState(false),[skipped,setSkipped]=useState<string|null>(null);
 const prefs=useCommuteRadioPrefs(),deck=prefs.deck,excluded=useMemo(()=>badAudioNoteIds(prefs),[prefs]),picker=usePopoverAnchor();
 useTrailView('듣기 설정',settingsOpen);
 const steps=useMemo(()=>radioDeckQueue(data,dayKey,deck,content,excluded),[data,dayKey,deck,content,excluded]),cards=new Set(steps.map(s=>s.noteId)).size,canStart=radioCanStart(data);
 const counts=useMemo(()=>picker.open?radioDeckCounts(data,dayKey,content,excluded):null,[picker.open,data,dayKey,content,excluded]);
 const start=()=>{setSkipped(null);void stopLongRadio().then(()=>startRadio(steps,radioNotes(data,steps),undefined,{content}));}; // 긴 라디오와 한 번에 하나만
 const idle=radio.status==='idle',rate=radio.rate??1;
 // 듣기 전에는 첫 녹음을, 듣는 중에는 지금 녹음을 크게 보여 준다.
 const current=idle?steps[0]??null:radio.step;
 const place=idle?(cards?`${RADIO_CONTENT_LABEL[content]} ${cards}장`:''):`${radio.card} / ${radio.cards}장`;
 const empty=deck==='today'?'오늘 들을 복습 카드가 없어요':'이 덱에는 들을 단어가 없어요';
 const nextRate=RADIO_RATES[(RADIO_RATES.indexOf(rate as typeof RADIO_RATES[number])+1)%RADIO_RATES.length];
 const pickDeck=(next:RadioDeckId)=>{picker.close();if(next===deck)return;setSkipped(null);if(!idle)void stopRadio();void setCommuteRadioDeck(next);};
 // #JHKTB: 지금 단어를 '음성 이상' 목록에 넣고, 듣는 중이면 바로 다음 단어로 넘어간다. 학습 기록은 그대로다.
 const flag=()=>{
  if(!current)return;
  void addBadAudio({noteId:current.noteId,wordId:current.wordId,front:current.front,...(current.wordMeaning?.trim()?{meaning:current.wordMeaning.trim()}:{})});
  void skipRadioNote(current.noteId);setSkipped(current.front);setSettingsOpen(false);
 };
 const divider=<View style={{height:1,backgroundColor:c.border}}/>;
 // 재생 버튼 줄은 하단에 고정한다. 예문·해석이 나타나고 사라져도 버튼이 위아래로 움직이지 않게.
 const controls=<View style={{gap:4}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:8,paddingVertical:4}}>
   <RoundControl icon="play-skip-back" label="이전 녹음" size={60} disabled={idle||radio.index<=0} onPress={()=>void seekRadio(radio.index-1)}/>
   {idle?<RoundControl testID="radio-play" primary size={96} icon="play" label={cards?`듣기 시작 · ${cards}장`:empty} disabled={!cards||!canStart} onPress={start}/>
    :radio.status==='playing'?<RoundControl testID="radio-play" primary size={96} icon="pause" label="일시정지" onPress={()=>void pauseRadio()}/>
    :<RoundControl testID="radio-play" primary size={96} icon="play" label="이어 듣기" disabled={!canStart} onPress={()=>void resumeRadio()}/>}
   <RoundControl icon="play-skip-forward" label="다음 녹음" size={60} disabled={idle||radio.index>=radio.total-1} onPress={()=>void seekRadio(radio.index+1)}/>
  </View>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <Pressable accessibilityRole="switch" aria-checked={showKorean} accessibilityLabel="한국어 뜻과 예문 해석 보기" accessibilityState={{checked:showKorean}} onPress={()=>setShowKorean(v=>!v)} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:8,paddingRight:4}}>
    <View style={{width:36,height:22,borderRadius:11,padding:2,backgroundColor:showKorean?c.primary:c.border,alignItems:showKorean?'flex-end':'flex-start'}}><View style={{width:18,height:18,borderRadius:9,backgroundColor:c.surface}}/></View>
    <Text style={{color:c.text,fontWeight:'700'}}>한국어</Text>
   </Pressable>
   <View style={{flex:1,alignItems:'center'}}>
    <Pressable accessibilityRole="button" accessibilityLabel={`재생 속도 ${rate}배속`} accessibilityHint={`누르면 ${nextRate}배속으로 바꿔요`} onPress={()=>void setRadioRate(nextRate)} style={{minHeight:44,minWidth:72,paddingHorizontal:12,borderRadius:12,borderWidth:1,justifyContent:'center',alignItems:'center',borderColor:c.border,backgroundColor:c.inputBg}}><Text style={{color:c.text,fontWeight:'700'}}>{rate}×</Text></Pressable>
   </View>
   {!idle?<Link muted label="그만 듣기" onPress={()=>void stopRadio()}/>:<View style={{minWidth:72}}/>}
  </View>
  </View>;
 return <Page title="통근 라디오" right={close} footer={controls}>
  <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
   <View ref={picker.ref} collapsable={false} style={{flexShrink:1}}>
    <Pressable testID="radio-deck" accessibilityRole="button" accessibilityLabel={`듣는 덱 ${RADIO_DECK_LABEL[deck]}`} accessibilityHint="누르면 들을 덱을 골라요" onPress={()=>{tapLight();noteTap(tapName('RadioDeck','open'));picker.show();}} style={({pressed})=>({minHeight:44,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:14,borderRadius:22,backgroundColor:c.inputBg,opacity:pressed?.7:1})}>
     <Text numberOfLines={1} style={{...stdType.strong,color:c.text,flexShrink:1}}>{RADIO_DECK_LABEL[deck]}</Text><Icon name="chevron-down" size={16} color={c.textMuted}/>
    </Pressable>
   </View>
   <View style={{flex:1}}/>
   <InfoTip label="통근 라디오 안내 보기" text={['이미 배운 단어의 일본어 녹음을 고른 덱 순서로 들어요.','한국어는 카드에 등록된 글만 보여 주며 음성으로 읽지 않아요.','음성이 이상한 단어는 듣기 설정에서 뺄 수 있어요.','화면 밖 재생을 유지하도록 요청하지만 기기 환경에 따라 끊길 수 있어요.','제어센터 재생·정지는 현재 지원하지 않아 앱에서 조작해 주세요.','듣기는 기록·보상에 들어가지 않아요.']}/>
   <IconAction icon="options-outline" label="듣기 설정 열기" onPress={()=>setSettingsOpen(true)}/>
  </View>
  {counts?<RadioDeckPicker open={picker.open} onClose={picker.close} anchor={picker.anchor} deck={deck} counts={counts} onPick={pickDeck} listening={!idle}/>:null}
  <RadioSettingsCard open={settingsOpen} close={()=>setSettingsOpen(false)} idle={idle} content={content} onContent={setContent} rate={rate} repeat={radio.repeat} showKorean={showKorean} onKorean={setShowKorean} flagWord={current?.front??null} onFlag={flag} bad={prefs.badAudio} onRestore={id=>void removeBadAudio(id)}/>
  {!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중 소리와 겹치지 않게, 집중이 끝나면 들을 수 있어요.</Notice>:null}
  {radio.error?<Notice tone="warning">{radio.error}</Notice>:null}
  {radio.keepFailed?<Notice tone="warning">화면을 끈 동안 재생이 끊길 수 있어요. 화면을 켜고 들어 주세요.</Notice>:null}
  {divider}
  {/* #KFFQU: 라벨·가운뎃점 없이 줄과 글자 크기·색으로만 나눈다. 단어(크게) 아래 뜻, 예문 아래 해석. */}
  <View testID="radio-now" style={{gap:4,minHeight:132}}>
   {place?<Copy variant="caption" muted>{place}</Copy>:null}
   {current?<Copy size={52} weight="800" numberOfLines={2}>{current.front}</Copy>:<Copy variant="heading">{empty}</Copy>}
   {current&&showKorean?(current.wordMeaning?.trim()?<Copy size={19} muted>{current.wordMeaning.trim()}</Copy>:<Copy variant="caption" muted>등록된 한국어 뜻이 없어요.</Copy>):null}
   {current?.kind==='sentence'&&current.sentence?<View style={{gap:4,marginTop:14}}>
    <Copy size={19}>{current.sentence}</Copy>
    {showKorean?(current.sentenceMeaning?.trim()?<Copy muted>{current.sentenceMeaning.trim()}</Copy>:<Copy variant="caption" muted>등록된 한국어 해석이 없어요.</Copy>):null}
   </View>:null}
  </View>
  {skipped?<Text testID="radio-skipped" accessibilityLiveRegion="polite" style={{...stdType.caption,color:c.textMuted}}>{`'${skipped}' 단어를 뺐어요. 듣기 설정의 거른 단어 보기에서 다시 넣을 수 있어요.`}</Text>:null}
 </Page>;
}
