import {useExperienceBlock} from './ExperienceFeedbackProvider';
import {useIsFocused} from '@react-navigation/native';
import {focusQuitPenalty,penaltyLabel} from '../../lib/focusPenalty';
import React from 'react';
import {AccessibilityInfo,Animated,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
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
import {FocusThemeProvider} from '../../theme/ThemeContext';
import {AnimalSharedLayer} from './AnimalSharedScene';
import {useStudyFeedback} from './useStudyFeedback';
import {focusTheme} from '../../theme/themes';
import {askNextStudy} from '../../lib/studyReservation';
import {markRewardShown} from '../../lib/rewardMoments';
import {CountUp,useReducedMotion} from './motion';
import {WeekDots} from './MetricParts';
import {streakSummary} from './StreakDetailScreen';
import {rewardCardFit,rewardQuantityLine,rewardSecondPage,rewardStage} from '../../lib/rewardTwoStep';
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

 // 화면 읽기는 지금 장만 읽는다(옆 장 버튼으로 가지 않게, Grace 리뷰). 점은 웹에서도 바뀌게 onScroll로 맞춘다.
 // 두 장은 가로로 밀리는 페이지. '다음'은 둘째 장으로 밀고, 뒤로 밀면 첫 장. 움직임 줄이기면 밀지 않고 바로 바뀐다.
 const reduced=useReducedMotion(),stage=rewardStage(width,height,fontScale),pager=React.useRef<ScrollView>(null);
 const [page,setPage]=React.useState(0),[pageWidth,setPageWidth]=React.useState(width);
 const fade=React.useRef(new Animated.Value(1)).current;
 // '다음'으로 미는 동안에는 onScroll이 점을 되돌리지 않게 도착할 때까지 무시한다(Grace 리뷰 a). 화면 읽기에는 몇 번째 장인지 알린다(b).
 const moving=React.useRef<number|null>(null);
 const goTo=(n:number)=>{
  moving.current=n;AccessibilityInfo.announceForAccessibility(`2장 중 ${n+1}번째`);
  if(!reduced){setPage(n);pager.current?.scrollTo({x:n*pageWidth,animated:true});return;}
  // 움직임 줄이기: 자리는 그대로, 흐려졌다 나타나기만 150ms(Diana 11/8). 친구 자세도 흐린 사이에 바뀐다.
  Animated.timing(fade,{toValue:0,duration:75,useNativeDriver:true}).start(()=>{setPage(n);pager.current?.scrollTo({x:n*pageWidth,animated:false});Animated.timing(fade,{toValue:1,duration:75,useNativeDriver:true}).start();});
 };
 React.useEffect(()=>()=>fade.stopAnimation(),[fade]);
 // 화면을 돌리면 지금 장에 다시 맞춘다.
 React.useEffect(()=>{pager.current?.scrollTo({x:page*pageWidth,animated:false});},[pageWidth]); // eslint-disable-line react-hooks/exhaustive-deps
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
 // BL-79: only the first page counts, so swiping to the second page does not add a scene.
 useAlbumScene({friend:'C03',action:firstPageAction,place:'study'});
 const title=pending?'필기를 저장했어요!':p.kind==='content'?'업로드 인증 완료!':p.kind==='speaking'?'말로 설명했어요!':p.kind==='plan'?'시작할 준비 완료!':p.kind==='reservation'?'예약대로 시작했어요!':'한 단계 해냈어요!';
 const land=stage.landscape,fit=rewardCardFit(land),cardFit={padding:fit.padding,gap:fit.gap},side=land?{paddingLeft:stage.columnWidth,paddingRight:16}:{paddingHorizontal:16};
 const middle={flexGrow:1,...side,paddingTop:land?HEADER/2:stage.stageHeight-stage.overlap,paddingBottom:8,justifyContent:(land?'center':'flex-start') as 'center'|'flex-start'};
 const bottom={...side,paddingTop:8,paddingBottom:land?8:16,gap:10};

 const first=<View style={[card,cardFit]}>
  <Text accessibilityRole="header" style={{fontSize:22,fontWeight:'900',color:c.primary,textAlign:'center'}}>{title}</Text>
  {pending?<Text style={{fontSize:26,fontWeight:'900',color:'#FFFFFF',textAlign:'center'}}>집중 시간 채우면 적립</Text>:<CountUp value={minutes} prefix="+" suffix="분" animateInitial style={{fontSize:fit.amountSize,lineHeight:fit.amountLine,fontWeight:'900',color:minutes>0?'#FFFFFF':c.textMuted}}/>}
  <Text testID="reward-quantity-line" style={{...muted,fontSize:12}}>{rewardQuantityLine(p.kind,p.quantity,pending)}</Text>
  {p.cashEnabled&&!pending?<View style={{borderRadius:999,backgroundColor:c.primarySoft,paddingHorizontal:12,paddingVertical:4}}><Text style={{color:c.primary,fontSize:14,fontWeight:'900'}}>+{cash.toLocaleString('ko-KR')}원</Text></View>:null}
  {pending?<Text style={muted}>사진과 인식 결과는 저장했어요. 공부를 이어가 주세요.</Text>:<View style={{width:'100%',borderRadius:16,backgroundColor:c.background,padding:12,gap:2,alignItems:'center'}}>
   <Text style={{color:'#FFFFFF',fontSize:17,fontWeight:'800',textAlign:'center'}}>지금 사용 가능 {wallet.available}분</Text>
   <Text style={muted}>{!getDay(data,dayKey).paid.morning?(minutes>0?`방금 받은 ${minutes}분은 모아 뒀어요 · 아침 루틴을 마치면 사용할 수 있어요.`:'아침 루틴을 마치면 사용할 수 있어요.'):wallet.reason}</Text>
  </View>}
  {p.kind==='plan'?<Text style={{...muted,fontSize:12}}>계획은 시간 보상만 받아요.</Text>:null}
  {p.kind==='reservation'?<Text style={{...muted,fontSize:12}}>예약 보상은 하루 한 번, 시간으로만 받아요.</Text>:null}
 </View>;
 const streakCount=<View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="flame" size={22} color="#DF7436"/><Text style={{color:'#FFFFFF',fontSize:26,fontWeight:'900'}}>{summary.streak.current}일</Text></View>;
 const secondCard=<View style={[card,cardFit,{alignItems:'stretch'}]}>
  {fit.streakBesideWeek?<View testID="reward-streak-beside-week" style={{flexDirection:'row',alignItems:'center',gap:12}}><View style={{alignItems:'center'}}>{streakCount}<Text style={muted}>연속 실천</Text></View><View style={{flex:1}}><WeekDots bare days={summary.week}/></View></View>:<>
   <View style={{flexDirection:'row',alignItems:'center'}}>{streakCount}<Text style={{...muted,marginLeft:'auto'}}>연속 실천</Text></View>
   <WeekDots bare days={summary.week}/>
  </>}
  {p.kind==='handwriting'?<StudyRecapButton onOpenChange={recapOpenChange}/>:null}
  {second==='choose'?<Text accessibilityRole="header" style={{color:'#FFFFFF',fontSize:20,fontWeight:'900',textAlign:'center',marginTop:4}}>계속 공부할까요?</Text>:null}
 </View>;

 const keepAction=<Action label="계속 공부" disabled={busy} onPress={keepGoing}/>,finishAction=<Action secondary label={'마치기'+(penaltyLabel(focusQuitPenalty(data))?' · '+penaltyLabel(focusQuitPenalty(data)):'')} disabled={busy} onPress={finish}/>;

 return <View testID="earned-reward-page"style={{flex:1,backgroundColor:c.background}}>
  <StatusBar style="light"/><AnimalSharedLayer id="celebration_effects" animated/>
  <SafeAreaView style={{flex:1}} edges={['top','bottom','left','right']}>
   {/* 친구는 카드·버튼 뒤에 크게, 아래쪽은 카드 뒤로 잘려도 된다(결정 #54 A). 세로에서는 뛰어오른 머리가 잘리지 않게 위를 열어 둔다. 누르는 것은 받지 않아 글자·버튼을 가리지 않는다. */}
   <Animated.View testID="reward-friend-stage" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',left:0,top:land?0:HEADER,width:land?stage.columnWidth:'100%',height:land?'100%':stage.stageHeight,overflow:land?'hidden':'visible',opacity:fade}}>
    <View style={{position:'absolute',left:stage.mascotLeft,top:stage.mascotTop}}><Mascot character="C03" action={action} size={stage.mascotSize} interactive={false}/></View>
   </Animated.View>
   <View style={{height:HEADER,flexDirection:'row',alignItems:'center',paddingHorizontal:6,zIndex:2,...(land?{position:'absolute' as const,top:0,left:0,width:stage.columnWidth}:null)}}>
    <Pressable accessibilityRole="button" accessibilityLabel="축하 화면 닫기" onPress={continueStudy} hitSlop={8} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="close" color="#CEE1E8" size={27}/></Pressable>
    <View testID="reward-page-dots" accessible accessibilityLabel={`2장 중 ${page+1}번째`} style={{flex:1,flexDirection:'row',justifyContent:'center',gap:6,marginRight:44}}>{[0,1].map(i=><View key={i} style={{width:i===page?18:6,height:6,borderRadius:3,backgroundColor:i===page?c.primary:c.border}}/>)}</View>
   </View>
   <Animated.View style={{flex:1,opacity:fade}}><ScrollView ref={pager} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false} style={{flex:1}} onLayout={e=>setPageWidth(e.nativeEvent.layout.width)} scrollEventThrottle={32} onScroll={e=>{const n=Math.round(e.nativeEvent.contentOffset.x/Math.max(1,pageWidth));if(moving.current!==null){if(n===moving.current)moving.current=null;return;}if(n!==page)setPage(n);}}>
    <View testID="reward-page-earned" accessibilityElementsHidden={page!==0} importantForAccessibility={page!==0?'no-hide-descendants':'auto'} style={{width:pageWidth}}>
     <ScrollView contentContainerStyle={middle}>{first}</ScrollView>
     <View style={bottom}><Text style={{...muted,fontSize:12}}>{pending||(minutes<=0&&!(cash>0))?'기록 저장 완료':'보상 적립 완료'}</Text><Action nudge={page===0} label="다음" onPress={()=>goTo(1)}/></View>
    </View>
    <View testID="reward-page-next" accessibilityElementsHidden={page!==1} importantForAccessibility={page!==1?'no-hide-descendants':'auto'} style={{width:pageWidth}}>
     <ScrollView ref={secondScroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" onScroll={e=>{secondOffset.current=e.nativeEvent.contentOffset.y}} scrollEventThrottle={16} onContentSizeChange={()=>{if(!scrollAfterGrow.current)return;scrollAfterGrow.current=false;secondScroll.current?.scrollToEnd({animated:!reduced});}} contentContainerStyle={middle}><PageScroll.Provider value={secondPageScroll}>{secondCard}</PageScroll.Provider></ScrollView>
     <View style={bottom}>{second==='choose'?<>{error?<Text style={{color:'#FFFFFF',fontSize:13,textAlign:'center'}}>{error}</Text>:null}<Text {...koreanTitle.props} style={{...muted,fontSize:12}}>고를 때까지 공부 시간은 멈춰요 · 지금은 앱이 잠겨 있어요</Text>{land?<View testID="reward-choices-row" style={{flexDirection:'row',gap:10}}><View style={{flex:1}}>{keepAction}</View><View style={{flex:1}}>{finishAction}</View></View>:<>{keepAction}{finishAction}</>}</>:<Action label={nextLabel} onPress={continueStudy}/>}</View>
    </View>
   </ScrollView></Animated.View>
  </SafeAreaView>
 </View>;
}
