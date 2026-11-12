import React,{useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {Pressable,Switch,Text,View} from 'react-native';
import {RADIO_CONTENTS,RADIO_CONTENT_LABEL,type RadioContent,radioCanStart,radioHomeLine,radioNotes,radioQueue} from '../../lib/commuteRadio';
import {RADIO_RATES,setRadioRate,pauseRadio,radioState,resumeRadio,seekRadio,startRadio,stopRadio,subscribeRadio} from '../../lib/commuteRadioPlayer';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {control,radii,space,type} from '../../theme/tokens';
import {tapLight} from '../../lib/haptics';
import {noteTap,tapName} from '../../lib/trail';
import {stopLongRadio} from '../../lib/longRadioPlayer';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {RootScreenProps} from '../../navigation/types';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {MenuRow} from './experience';
import {CardView,Copy,Icon,IconAction,Link,Notice,Page} from './ui';
import {FocusMenuCard} from './FocusParking';
import type {FocusMenuColors} from './FocusMenu';
import {InfoTip} from './InfoTip';

/**
 * 통근 라디오 1단계 (BL-77, 결정 #53 A). 오늘 복습 카드의 일본어 녹음만 단어 → 예문으로 이어 튼다.
 * 잠금 화면 버튼은 없다: 앱에서 시작하고, 멈추려면 앱을 연다. 기록·보상에 아무것도 남기지 않는다.
 */
const useRadio=()=>useSyncExternalStore(subscribeRadio,radioState,radioState);

/** 학습 홈 단어 칸의 한 줄. 들을 카드가 없으면 숨는다. 스위치·FeatureBoundary는 부르는 쪽(StudyHomeScreen)이 감싼다. */
export function CommuteRadioHomeLine({onOpen}:{onOpen:()=>void}){
 const {data,dayKey}=useRoutine(),radio=useRadio(),line=radioHomeLine(data,dayKey);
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
function RadioSettingsCard({open,close,idle,content,onContent,rate,showKorean,onKorean}:{open:boolean;close:()=>void;idle:boolean;content:RadioContent;onContent:(v:RadioContent)=>void;rate:number;showKorean:boolean;onKorean:(v:boolean)=>void}){
 const theme=useTheme(),{colors:c}=theme,role=colorRoles(theme);
 const menu:FocusMenuColors={text:c.text,muted:c.textMuted,accent:c.primary,onAccent:role.primary.on,panel:c.card,cell:c.inputBg,line:c.border};
 const chip=(selected:boolean,disabled=false)=>({minHeight:control.touch,paddingHorizontal:space.sm,justifyContent:'center' as const,borderRadius:radii.chip,borderWidth:1,borderColor:selected?c.primary:c.border,backgroundColor:selected?c.primary:'transparent',opacity:disabled?.5:1});
 const chipText=(selected:boolean)=>({...type.caption,fontWeight:'700' as const,color:selected?role.primary.on:c.text});
 const heading=(label:string)=><Text style={{...type.caption,color:c.textMuted,paddingHorizontal:space.sm,paddingTop:space.xs}}>{label}</Text>;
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
 </FocusMenuCard>;
}

/** C안 "화면은 가볍게": 지금 녹음 크게, 큰 재생 버튼, 다음 내용 살짝. 들을 내용·속도·한국어는 설정(⚙) 카드에, 안내 글은 ⓘ 말풍선에 둔다. */
function CommuteRadioBody({close}:{close:React.ReactNode}){
 const {data,dayKey}=useRoutine(),radio=useRadio(),{colors:c}=useTheme(),[content,setContent]=useState<RadioContent>(radio.content??'both'),[showKorean,setShowKorean]=useState(true);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const steps=useMemo(()=>radioQueue(data,dayKey,content),[data,dayKey,content]),cards=new Set(steps.map(s=>s.noteId)).size,canStart=radioCanStart(data);
 const start=()=>void stopLongRadio().then(()=>startRadio(steps,radioNotes(data,steps),undefined,{content})); // 긴 라디오와 한 번에 하나만
 const idle=radio.status==='idle',rate=radio.rate??1;
 // 듣기 전에는 첫 녹음을, 듣는 중에는 지금 녹음을 크게 보여 준다.
 const current=idle?steps[0]??null:radio.step;
 const kind=current?.kind==='sentence'?'예문':'단어';
 // 다음 내용은 화면이 만든 순서가 플레이어 순서와 같은 녹음을 가리킬 때만 보여 준다(그사이 카드가 바뀌었으면 숨김).
 const here=steps[radio.index],aligned=!idle&&!!radio.step&&here?.noteId===radio.step.noteId&&here?.kind===radio.step.kind;
 const next=idle?steps[1]:aligned?steps[radio.index+1]:undefined;
 const statusText=idle?(cards?'듣기 준비':'들을 카드 없음'):radio.loading?'녹음 준비 중':radio.status==='playing'?'듣는 중':'멈춤';
 const place=idle?(cards?`${cards}장 · ${RADIO_CONTENT_LABEL[content]}`:''):`${radio.card} / ${radio.cards}장 · ${kind}`;
 const nextRate=RADIO_RATES[(RADIO_RATES.indexOf(rate as typeof RADIO_RATES[number])+1)%RADIO_RATES.length];
 const divider=<View style={{height:1,backgroundColor:c.border}}/>;
 return <Page title="통근 라디오" right={close}>
  <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
   <View testID="radio-status" style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:5,borderRadius:999,backgroundColor:c.primarySoft}}>
    <View style={{width:7,height:7,borderRadius:4,backgroundColor:idle?c.textMuted:c.primary}}/><Copy variant="caption" weight="700">{statusText}</Copy>
   </View>
   <View style={{flex:1}}/>
   <InfoTip label="통근 라디오 안내 보기" text={['이미 배운 복습 카드의 일본어 녹음을 선택한 순서로 들어요.','한국어는 카드에 등록된 글만 보여 주며 음성으로 읽지 않아요.','화면 밖 재생을 유지하도록 요청하지만 기기 환경에 따라 끊길 수 있어요.','제어센터 재생·정지는 현재 지원하지 않아 앱에서 조작해 주세요.','듣기는 기록·보상에 들어가지 않아요.']}/>
   <IconAction icon="options-outline" label="듣기 설정 열기" onPress={()=>setSettingsOpen(true)}/>
  </View>
  <RadioSettingsCard open={settingsOpen} close={()=>setSettingsOpen(false)} idle={idle} content={content} onContent={setContent} rate={rate} showKorean={showKorean} onKorean={setShowKorean}/>
  {!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중 소리와 겹치지 않게, 집중이 끝나면 들을 수 있어요.</Notice>:null}
  {radio.error?<Notice tone="warning">{radio.error}</Notice>:null}
  {radio.keepFailed?<Notice tone="warning">화면을 끈 동안 재생이 끊길 수 있어요. 화면을 켜고 들어 주세요.</Notice>:null}
  {divider}
  <View testID="radio-now" style={{gap:6,minHeight:132}}>
   {place?<Copy variant="caption" muted>{place}</Copy>:null}
   {current?<Copy size={52} weight="800" numberOfLines={2}>{current.front}</Copy>:<Copy variant="heading">오늘 들을 복습 카드가 없어요</Copy>}
   {current?.kind==='sentence'&&current.sentence?<Copy size={19}>{current.sentence}</Copy>:null}
   {current&&showKorean?<><Copy muted>단어 뜻 · {current.wordMeaning?.trim()||'등록된 한국어 뜻이 없어요.'}</Copy>{current.kind==='sentence'?<Copy muted>예문 해석 · {current.sentenceMeaning?.trim()||'등록된 한국어 해석이 없어요.'}</Copy>:null}</>:null}
  </View>
  {divider}
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:8,paddingVertical:4}}>
   <RoundControl icon="play-skip-back" label="이전 녹음" size={60} disabled={idle||radio.index<=0} onPress={()=>void seekRadio(radio.index-1)}/>
   {idle?<RoundControl testID="radio-play" primary size={96} icon="play" label={cards?`듣기 시작 · ${cards}장`:'오늘 들을 복습 카드가 없어요'} disabled={!cards||!canStart} onPress={start}/>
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
  {next||aligned?<View testID="radio-next" style={{borderWidth:1,borderColor:c.border,borderRadius:16,padding:16,gap:4}}>
   <Copy variant="caption" muted>다음에 들을 내용</Copy>
   {next?<View style={{flexDirection:'row',alignItems:'baseline',gap:8}}><Copy weight="700">{next.front}</Copy><Copy variant="caption" muted>{next.kind==='sentence'?'예문':'단어'}</Copy></View>:<Copy muted>마지막 녹음이에요</Copy>}
  </View>:null}
 </Page>;
}
