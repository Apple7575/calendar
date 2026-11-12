import {useExperienceBlock} from './ExperienceFeedbackProvider';
import {useIsFocused} from '@react-navigation/native';
import {focusQuitPenalty,penaltyLabel} from '../../lib/focusPenalty';
import React from 'react';
import {AccessibilityInfo,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {RootScreenProps} from '../../navigation/types';
import {useRoutine} from './RoutineProvider';
import {getDay,routineDay} from '../../lib/routineModel';
import {dailyPick} from '../../lib/celebrationTriggers';
import {tapSuccess} from '../../lib/haptics';
import {timeWallet} from '../../lib/timeWallet';
import {finishFocusRun,startBookTimer} from '../../lib/bookStudy';
import {focusRampStatus} from '../../lib/focusRamp';
import * as Crypto from 'expo-crypto';
import {Action,Mascot,Icon,PageScroll} from './ui';
import {InfoTip} from './InfoTip';
import {FocusThemeProvider} from '../../theme/ThemeContext';
import {AnimalSharedLayer} from './AnimalSharedScene';
import {useStudyFeedback} from './useStudyFeedback';
import {focusTheme} from '../../theme/themes';
import {askNextStudy} from '../../lib/studyReservation';
import {markRewardShown} from '../../lib/rewardMoments';
import {CountUp,useReducedMotion} from './motion';
import {WeekDots} from './MetricParts';
import {streakSummary} from './StreakDetailScreen';
import {rewardCardFit,rewardLift,rewardQuantityLine,rewardSecondPage,rewardStage} from '../../lib/rewardTwoStep';
import {koreanTitle} from '../../theme/tokens';
import {StudyRecapButton} from './StudyRecapButton';
import {useAlbumScene} from './useAlbumScene';

const c=focusTheme.colors,HEADER=56;
const card={width:'100%' as const,maxWidth:500,alignSelf:'center' as const,borderRadius:24,borderWidth:1,borderColor:c.border,backgroundColor:c.card,padding:16,gap:8,alignItems:'center' as const};
const muted={color:'#BFD0D8',fontSize:13,lineHeight:19,textAlign:'center' as const};

/** A stack destination, not an overlay. It only displays already committed rewards.
 * BL-69 (decision #54 A, Diana v2): two pages like Duolingo. Page one is what was earned; page two is the streak and the choice. */
export function EarnedRewardScreen(props:RootScreenProps<'EarnedReward'>){
 return <FocusThemeProvider><EarnedRewardPage {...props}/></FocusThemeProvider>;
}
function EarnedRewardPage({route,navigation}:RootScreenProps<'EarnedReward'>){
 useExperienceBlock(useIsFocused(),'earned-reward');
 const p=route.params,{data,dayKey,native,update}=useRoutine(),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),{height,width,fontScale}=useWindowDimensions();
 const receipt=p.kind==='handwriting'?data.handwritingReceipts?.find(r=>r.id===p.id):undefined;
 const batch=receipt?.focusBatch?data.handwritingReceipts?.find(r=>r.id===receipt.focusBatch):receipt;
 const pending=receipt?receipt.rewardStatus==='pending':!!p.pending,minutes=batch?.minutes??p.minutes;
 const cash=p.pending&&!pending?Math.max(0,(data.money?.entries??[]).filter(e=>e.source==='output').reduce((n,e)=>n+e.amount,0)-(p.cashBaseline??0)):p.cash;
 const wallet=timeWallet(getDay(data,dayKey),dayKey,native);
 const close=()=>p.continueTo?navigation.popTo(p.continueTo):navigation.canGoBack()?navigation.goBack():navigation.navigate('Main',{screen:'Study'});
 const nextLabel=p.kind==='reservation'?'공부 이어가기':p.continueTo==='FocusTimer'?'공부 시작하기':p.kind==='handwriting'?'이어서 공부하기':'돌아가기';
 const asking=data.bookTimer?.awaitingChoice===true&&!pending,second=rewardSecondPage({asking});
 const continueStudy=()=>p.kind==='handwriting'&&(data.bookTimer?.phase==='focus'||asking)?navigation.popTo('FocusTimer'):close();
 /** Leaving by the close button keeps the choice open: the timer screen asks again, with no penalty and no time passing. */
 const choose=(fn:Parameters<typeof update>[0],next:()=>void,penaltyReason?:string)=>{if(busy)return;setBusy(true);setError('');void update(fn,penaltyReason?{penaltyReason}:undefined).then(next).catch(e=>setError(e instanceof Error?e.message:'다시 시도해 주세요.')).finally(()=>setBusy(false))};
 const keepGoing=()=>choose(s=>s.bookTimer?.awaitingChoice===true?startBookTimer(s,Crypto.randomUUID(),s.bookTimer.subject,Date.now(),focusRampStatus(s).required,'output'):s,()=>navigation.popTo('FocusTimer'));
 const finish=()=>choose(s=>askNextStudy({...finishFocusRun(s),outputDraft:undefined},'ask-'+Date.now()),()=>navigation.popTo('Main',{screen:'Study'}),'적립 결과에서 공부를 마쳤어요');
 // S1-10: 예약대로 시작한 보상은 작은 축하라 루틴 한 단계 소리(새 소리 없음).
 useStudyFeedback(!pending?{kind:p.kind==='reservation'?'step':'complete',id:p.id}:null);
 // 다른 큰 축하와 같게 성공 진동을 한 번 준다(정리안 4절).
 React.useEffect(()=>{if(!pending)tapSuccess();},[p.id,pending]);
 React.useEffect(()=>{markRewardShown();},[p.id]);

 // 다음 버튼으로만 전환한다. 옆 장·뒤로 밀기와 애니메이션 완료에 의존하지 않는다.
 const reduced=useReducedMotion(),stage=rewardStage(width,height,fontScale);
 const [page,setPage]=React.useState(0);
 const goTo=(n:number)=>{
  setPage(n);AccessibilityInfo.announceForAccessibility(`2장 중 ${n+1}번째`);
 };
 const summary=React.useMemo(()=>streakSummary(data,dayKey),[data,dayKey]);
 // BL-84: 둘째 장은 Page 밖이라, 글 칸이 키보드 위로 오도록 Field에 스크롤 방법을 직접 준다(Diana).
 const secondScroll=React.useRef<ScrollView>(null),secondOffset=React.useRef(0);
 const secondPageScroll=React.useMemo(()=>({scrollBy:(dy:number)=>secondScroll.current?.scrollTo({y:secondOffset.current+dy,animated:true})}),[]);
 // 정리를 펼치면 카드가 길어진 뒤에 끝까지 내려 질문·마이크·글 칸·저장이 한 화면에 보이게, 닫으면 처음 위치로(Diana).
 const scrollAfterGrow=React.useRef(false);
 const recapOpenChange=(open:boolean)=>{scrollAfterGrow.current=open;if(!open)secondScroll.current?.scrollTo({y:0,animated:!reduced});};
 // 친구는 같은 자리에서 자세만 바뀐다(둘째 장 A24).
 const firstPageAction=pending?'A21':p.kind==='plan'?dailyPick(['A24','A23','A22'] as const,routineDay(),'plan'):dailyPick(['A26','A23','A27'] as const,routineDay(),p.kind);
 const action=page===1?'A24':firstPageAction;
 // BL-79: 단계 전환은 새 축하 장면이나 정산을 만들지 않는다.
 useAlbumScene({friend:'C03',action:firstPageAction,place:'study'});
 const title=pending?'필기를 저장했어요!':p.kind==='content'?'업로드 인증 완료!':p.kind==='speaking'?'말로 설명했어요!':p.kind==='plan'?'시작할 준비 완료!':p.kind==='reservation'?'예약대로 시작했어요!':'한 단계 해냈어요!';
 const land=stage.landscape,fit=rewardCardFit(land),cardFit={padding:fit.padding,gap:fit.gap},side=land?{paddingLeft:stage.columnWidth,paddingRight:16}:{paddingHorizontal:16};
 // 세로: 친구+카드를 버튼 위 남는 공간의 가운데로 내린다(아래가 비지 않게, 11/12). 첫 장 값을 둘째 장도 유지한다.
 const [measured,setMeasured]=React.useState<Record<number,{room?:number;card?:number}>>({});
 const measure=(n:number,key:'room'|'card')=>(e:{nativeEvent:{layout:{height:number}}})=>{const v=Math.round(e.nativeEvent.layout.height);setMeasured(m=>m[n]?.[key]===v?m:{...m,[n]:{...m[n],[key]:v}})};
 const lift0=rewardLift(measured[0]?.room??0,stage,measured[0]?.card??0),lift=page===0?lift0:rewardLift(measured[1]?.room??0,stage,measured[1]?.card??0,lift0);
 const middle={flexGrow:1,...side,paddingTop:land?HEADER/2:stage.stageHeight-stage.overlap+lift,paddingBottom:8,justifyContent:(land?'center':'flex-start') as 'center'|'flex-start'};
 const bottom={...side,paddingTop:8,paddingBottom:land?8:16,gap:10};

 const first=<View onLayout={measure(0,'card')} style={[card,cardFit]}>
  <Text accessibilityRole="header" style={{fontSize:22,fontWeight:'900',color:c.primary,textAlign:'center'}}>{title}</Text>
  {pending?<Text style={{fontSize:26,fontWeight:'900',color:'#FFFFFF',textAlign:'center'}}>집중 시간 채우면 적립</Text>:<CountUp value={minutes} prefix="+" suffix="분" animateInitial style={{fontSize:fit.amountSize,lineHeight:fit.amountLine,fontWeight:'900',color:minutes>0?'#FFFFFF':c.textMuted}}/>}
  {/* 계획·예약 보상 규칙은 수량 줄 옆 ⓘ로 뺀다(11/12 툴팁 정리). 줄 높이는 그대로 두려고 아이콘 위아래를 당긴다. */}
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2}}><Text testID="reward-quantity-line" style={{...muted,fontSize:12,flexShrink:1}}>{rewardQuantityLine(p.kind,p.quantity,pending)}</Text>{p.kind==='plan'||p.kind==='reservation'?<InfoTip text={p.kind==='plan'?'계획은 시간 보상만 받아요.':'예약 보상은 하루 한 번, 시간으로만 받아요.'} label="보상 종류 도움말" style={{marginVertical:-7}}/>:null}</View>
  {p.cashEnabled&&!pending?<View style={{borderRadius:999,backgroundColor:c.primarySoft,paddingHorizontal:12,paddingVertical:4}}><Text style={{color:c.primary,fontSize:14,fontWeight:'900'}}>+{cash.toLocaleString('ko-KR')}원</Text></View>:null}
  {pending?<Text style={muted}>사진과 인식 결과는 저장했어요. 공부를 이어가 주세요.</Text>:<View style={{width:'100%',borderRadius:16,backgroundColor:c.background,padding:12,gap:2,alignItems:'center'}}>
   <Text style={{color:'#FFFFFF',fontSize:17,fontWeight:'800',textAlign:'center'}}>지금 사용 가능 {wallet.available}분</Text>
   <Text style={muted}>{!getDay(data,dayKey).paid.morning?(minutes>0?`방금 받은 ${minutes}분은 모아 뒀어요 · 아침 루틴을 마치면 사용할 수 있어요.`:'아침 루틴을 마치면 사용할 수 있어요.'):wallet.reason}</Text>
  </View>}
 </View>;
 const streakCount=<View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="flame" size={22} color="#DF7436"/><Text style={{color:'#FFFFFF',fontSize:26,fontWeight:'900'}}>{summary.streak.current}일</Text></View>;
 const secondCard=<View onLayout={measure(1,'card')} style={[card,cardFit,{alignItems:'stretch'}]}>
  {fit.streakBesideWeek?<View testID="reward-streak-beside-week" style={{flexDirection:'row',alignItems:'center',gap:12}}><View style={{alignItems:'center'}}>{streakCount}<Text style={muted}>연속 실천</Text></View><View style={{flex:1}}><WeekDots bare days={summary.week}/></View></View>:<>
   <View style={{flexDirection:'row',alignItems:'center'}}>{streakCount}<Text style={{...muted,marginLeft:'auto'}}>연속 실천</Text></View>
   <WeekDots bare days={summary.week}/>
  </>}
  {p.kind==='handwriting'?<StudyRecapButton onOpenChange={recapOpenChange}/>:null}
  {second==='choose'?<Text accessibilityRole="header" style={{color:'#FFFFFF',fontSize:20,fontWeight:'900',textAlign:'center',marginTop:4}}>계속 공부할까요?</Text>:null}
 </View>;

 const keepAction=<Action label="계속 공부" disabled={busy} onPress={keepGoing}/>,finishAction=<Action secondary label={'마치기'+(penaltyLabel(focusQuitPenalty(data))?' · '+penaltyLabel(focusQuitPenalty(data)):'')} disabled={busy} onPress={finish}/>;

 return <View testID="earned-reward-page"style={{flex:1,backgroundColor:c.background,overflow:'hidden'}}>
  <StatusBar style="light"/><AnimalSharedLayer id="celebration_effects" animated/>
  <SafeAreaView style={{flex:1}} edges={['top','bottom','left','right']}>
   {/* 친구는 카드·버튼 뒤에 크게, 아래쪽은 카드 뒤로 잘려도 된다(결정 #54 A). 세로에서는 뛰어오른 머리가 잘리지 않게 위를 열어 둔다. 누르는 것은 받지 않아 글자·버튼을 가리지 않는다. */}
   <View testID="reward-friend-stage" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',left:0,top:land?0:HEADER+lift,width:land?stage.columnWidth:'100%',height:land?'100%':stage.stageHeight,overflow:land?'hidden':'visible'}}>
    <View style={{position:'absolute',left:stage.mascotLeft,top:stage.mascotTop}}><Mascot character="C03" action={action} size={stage.mascotSize} interactive={false}/></View>
   </View>
   <View style={{height:HEADER,flexDirection:'row',alignItems:'center',paddingHorizontal:6,zIndex:2,...(land?{position:'absolute' as const,top:0,left:0,width:stage.columnWidth}:null)}}>
    <Pressable accessibilityRole="button" accessibilityLabel="축하 화면 닫기" onPress={continueStudy} hitSlop={8} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="close" color="#CEE1E8" size={27}/></Pressable>
    <View testID="reward-page-dots" accessible accessibilityLabel={`2장 중 ${page+1}번째`} style={{flex:1,flexDirection:'row',justifyContent:'center',gap:6,marginRight:44}}>{[0,1].map(i=><View key={i} style={{width:i===page?18:6,height:6,borderRadius:3,backgroundColor:i===page?c.primary:c.border}}/>)}</View>
   </View>
   <View testID="reward-current-stage" style={{flex:1}}>
    {page===0?<View key="earned" testID="reward-page-earned" style={{flex:1}}>
     <ScrollView onLayout={measure(0,'room')} contentContainerStyle={middle}>{first}</ScrollView>
     <View style={bottom}><Text style={{...muted,fontSize:12}}>{pending||(minutes<=0&&!(cash>0))?'기록 저장 완료':'보상 적립 완료'}</Text><Action nudge={page===0} label="다음" onPress={()=>goTo(1)}/></View>
    </View>:<View key="next" testID="reward-page-next" style={{flex:1}}>
     <ScrollView ref={secondScroll} onLayout={measure(1,'room')} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" onScroll={e=>{secondOffset.current=e.nativeEvent.contentOffset.y}} scrollEventThrottle={16} onContentSizeChange={()=>{if(!scrollAfterGrow.current)return;scrollAfterGrow.current=false;secondScroll.current?.scrollToEnd({animated:!reduced});}} contentContainerStyle={middle}><PageScroll.Provider value={secondPageScroll}>{secondCard}</PageScroll.Provider></ScrollView>
     <View style={bottom}>{second==='choose'?<>{error?<Text style={{color:'#FFFFFF',fontSize:13,textAlign:'center'}}>{error}</Text>:null}<View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2}}><Text {...koreanTitle.props} style={{...muted,fontSize:12}}>지금은 앱이 잠겨 있어요</Text><InfoTip text="고를 때까지 공부 시간은 멈춰요." label="잠금 도움말" style={{marginVertical:-7}}/></View>{land?<View testID="reward-choices-row" style={{flexDirection:'row',gap:10}}><View style={{flex:1}}>{keepAction}</View><View style={{flex:1}}>{finishAction}</View></View>:<>{keepAction}{finishAction}</>}</>:<Action label={nextLabel} onPress={continueStudy}/>}</View>
    </View>}
   </View>
  </SafeAreaView>
 </View>;
}
