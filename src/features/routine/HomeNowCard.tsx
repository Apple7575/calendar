import React,{useContext,useEffect,useRef,useState} from 'react';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';
import {HomeBookmarkFriend} from './HomeBookmarkFriend';
import {Text,View,useWindowDimensions} from 'react-native';
import {useIsFocused,useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {FRIEND_TOP_CROP,HOME_CAT,homeNowCard,type NowCard,type NowStep,type NowTarget} from '../../lib/homeNowCard';
import {friendNudge} from '../../lib/friendNudge';
import {studiedToday} from '../../lib/routineActivity';
import {useRoutine} from './RoutineProvider';
import type {AnimalActionId} from './animalAssets';
import {radii,space,type} from '../../theme/tokens';
import {friendTile} from '../../theme/themes';
import {useTheme} from '../../theme/ThemeContext';
import {PriorityButton,usePriorityVisuals} from './PriorityUI';
import {PriorityMissionCard} from './PriorityMissionCard';
import {FriendNudgeBubble,useNudgeClosed} from './FriendNudgeBubble';
import {InfoTip} from './InfoTip';
import {StdButton,StdRow} from './std';

/** 11/19: 카드 칸마다 목록 줄 아이콘(Ionicons 외곽선). */
const KIND_ICON:Record<NowCard['kind'],React.ComponentProps<typeof StdRow>['icon']>={focusRun:'timer-outline',rest:'cafe-outline',morning:'sunny-outline',priority:'flag-outline',planFocus:'create-outline',focus:'timer-outline',words:'layers-outline',gym:'barbell-outline',book:'pencil-outline',evening:'moon-outline',done:'checkmark-circle-outline'};

/** 한 번 하는 행동을 보여 주는 시간. 그다음은 같은 친구의 반복 행동으로 바뀐다. */
const INTRO_MS=2600,NOD_MS=1600;

/** 맨 위 순서 막대: 내 실천 순서와 지금 칸. */
export function NowOrderBar({steps}:{steps:NowStep[]}){
 const p=usePriorityVisuals();
 if(!steps.length)return null;
 const done=steps.filter(s=>s.done).length;
 return <View testID="now-order-bar" accessibilityLabel={`오늘 순서 ${steps.length}칸 중 ${done}칸 끝`} style={{flexDirection:'row',gap:4}}>{steps.map(s=><View key={s.goal} style={{flex:1,minWidth:0,gap:3}}><View style={{height:6,borderRadius:3,backgroundColor:s.done?p.success:s.current?p.brand:p.line}}/><Text numberOfLines={1} style={[type.caption,{color:s.current?p.ink:p.muted,fontWeight:s.current?'700':'400',textAlign:'center'}]}>{s.done?'✓ ':''}{s.label}</Text></View>)}</View>;
}

/** 친구 행동: 장면이 바뀌면 처음 한 번 행동 → 반복 행동. 칸을 막 끝냈으면 끝낸 일의 친구가 먼저 끄덕인다(Diana 표 3장). */
function useFriendMotion(card:NowCard){
 const scene=card.kind+':'+card.character+':'+card.intro,last=useRef<{scene:string;card:NowCard}|null>(null);
 const [shown,setShown]=useState<{character:NowCard['character'];action:string}>({character:card.character,action:card.intro});
 useEffect(()=>{
  const prev=last.current;last.current={scene,card};
  if(prev?.scene===scene)return;
  const finished=prev&&prev.card.kind!==card.kind&&prev.card.kind!=='focusRun'&&prev.card.kind!=='rest'&&card.steps.some(s=>s.done&&prev.card.steps.some(o=>o.goal===s.goal&&o.current&&!o.done));
  const timers:ReturnType<typeof setTimeout>[]=[];
  if(finished){setShown({character:prev!.card.character,action:'A21'});timers.push(setTimeout(()=>setShown({character:card.character,action:card.intro}),NOD_MS));}
  else setShown({character:card.character,action:card.intro});
  if(card.loop!==card.intro)timers.push(setTimeout(()=>setShown({character:card.character,action:card.loop}),(finished?NOD_MS:0)+INTRO_MS));
  return()=>timers.forEach(clearTimeout);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[scene]);
 return shown;
}

function go(nav:NativeStackNavigationProp<RootStackParamList>,t:NowTarget){
 if(t.screen==='Study')return nav.navigate('Main',{screen:'Study'} as never);
 if(t.screen==='GuidedRoutine')return nav.navigate('GuidedRoutine',{slot:t.slot??'morning'});
 if(t.screen==='PriorityPlan')return nav.navigate('PriorityPlan',t.day?{day:t.day}:undefined);
 return nav.navigate(t.screen as 'FocusTimer');
}

/** 우선 공부가 아닌 칸의 카드. 크기는 지금 홈 친구와 같다. */
function PlainNowCard({card,clock}:{card:NowCard;clock:number}){
 const {compact}=useContext(HomeBookmarkPresentation),p=usePriorityVisuals(),{height,width}=useWindowDimensions(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,dayKey}=useRoutine();
 const {closed,close}=useNudgeClosed(dayKey),nudge=friendNudge({now:new Date(clock),dayKey,todayDone:studiedToday(data,dayKey),closed}); // S2-22: 공부했는지(PriorityMissionCard와 같음)
 const friend=useFriendMotion(card),isDark=useTheme().isDark,who=card.character===null?null:nudge?HOME_CAT:friend.character,small=compact||height<780||!!nudge,open=card.target?()=>go(nav,card.target!):undefined;
 const title=compact&&card.kind==='planFocus'?(card.subject??'첫 공부 준비하기'):card.title;
 /** 접힌 책갈피의 사용법 한 줄은 제목 옆 ⓘ로 뺀다(11/12 툴팁 정리). */
 const tip=compact&&card.kind==='planFocus'?'할 일을 한 줄만 정해요.':compact&&card.kind==='focus'?'계획 밖 공부 · 직접 시작해요.':null;
 const detail=tip?null:card.detail;
 const titleText=<Text testID="now-card-title" style={[type.title,{color:p.ink}]}>{title}</Text>;
 // 11/19 디자인 기준(A2): 홈 카드 안에서는 친구 그림 없이 목록 줄 하나 + 주 버튼(기능색). 가는 화면·말풍선은 그대로.
 if(compact)return <View testID="now-card">
  {nudge?<FriendNudgeBubble nudge={nudge} onClose={()=>close(nudge.slot)}/>:null}
  <StdRow icon={KIND_ICON[card.kind]} title={<Text testID="now-card-title" style={{fontSize:16,lineHeight:23,fontWeight:'600',letterSpacing:-0.2,color:p.ink}}>{title}</Text>} subtitle={card.kind==='done'?card.detail:detail??undefined} right={tip?<InfoTip text={tip} label={title+' 도움말'}/>:undefined}/>
  {open?<View style={{paddingHorizontal:16,paddingTop:4,paddingBottom:16}}><StdButton label={card.button} accessibilityLabel={card.title+' · '+card.button} icon={card.kind==='done'?'arrow-forward':'play'} onPress={open}/></View>:null}
 </View>;
 return <View testID="now-card">
  {nudge?<FriendNudgeBubble nudge={nudge} onClose={()=>close(nudge.slot)} action={!compact&&open?{label:card.button,onPress:open}:undefined}/>:null}
  {/* #37: 지금 홈 고양이와 같은 크기·자르기(잘려도 됨). 친구마다 옅은 바탕(friendTile)을 보이는 띠 뒤에 깐다. 말풍선 시각(18:00·20:30)은 고양이가 말한다. */}
  {who?<View testID="now-friend" style={{backgroundColor:compact?p.paper:friendTile[isDark?'dark':'light'][who],borderTopLeftRadius:radii.stage,borderTopRightRadius:radii.stage,overflow:'hidden'}}><HomeBookmarkFriend character={who} action={(nudge?.action??friend.action) as AnimalActionId} topCrop={compact?0:nudge?FRIEND_TOP_CROP[HOME_CAT]:friend.character===card.character?card.topCrop:FRIEND_TOP_CROP[who]} maxSize={compact?Math.max(120,Math.min(240,width-180)):nudge?220:small?300:undefined}/></View>:null}
  {/* 친구 띠 아래가 각져 있으니 카드 위 모서리도 각지게(이음매 홈 없음, June 리뷰 2·peek.html). */}
  <View style={{backgroundColor:p.paper,borderRadius:radii.stage,...(who?{borderTopLeftRadius:0,borderTopRightRadius:0}:null),padding:small?space.md:space.lg,gap:small?space.sm:space.md}}>
   <View style={{flexDirection:'row',gap:7,alignItems:'center'}}><View style={{width:7,height:7,borderRadius:4,backgroundColor:card.kind==='done'?p.success:p.brand}}/><Text style={[type.caption,{color:p.muted,fontWeight:'700'}]}>{card.kind==='done'?card.title:'지금 할 일'}</Text>{tip?<InfoTip text={tip} label={title+' 도움말'}/>:null}</View>
   <View style={{gap:space.sm}}>{titleText}{detail?<Text style={[type.body,{color:p.muted}]}>{detail}</Text>:null}</View>
   {open?<PriorityButton nudge={card.kind!=='done'&&card.kind!=='rest'&&card.kind!=='focusRun'} icon={card.kind==='done'?'arrow-forward':'play'} label={card.button} accessibilityLabel={card.title+' · '+card.button} onPress={open}/>:null}
  </View>
 </View>;
}

/**
 * 홈 맨 위 '지금 할 일' (BL-19). 우선 공부 칸이면 지금의 미션 카드를 그대로 쓰고(시작·벌점 확인 그대로), 그 밖에는 칸에 맞는 카드를 그린다.
 * fallback은 예전 카드가 쓰던 '다음 루틴' 말풍선 행동이다.
 */
export function HomeNowCard({fallback}:{fallback?:{label:string;onPress:()=>void}}){
 const {compact,active}=useContext(HomeBookmarkPresentation),{data,dayKey}=useRoutine(),screenFocused=useIsFocused(),focused=screenFocused&&active,[clock,setClock]=useState(Date.now());
 useEffect(()=>{if(!focused)return;setClock(Date.now());const t=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(t)},[focused]);
 const card=homeNowCard(data,dayKey,clock);
 return <View testID="home-now" style={{gap:space.sm}}>
  {!compact?<NowOrderBar steps={card.steps}/>:null}
  {card.kind==='priority'?<PriorityMissionCard fallback={fallback}/>:<PlainNowCard card={card} clock={clock}/>}
 </View>;
}
