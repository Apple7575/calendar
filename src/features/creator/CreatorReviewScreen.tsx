import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {clock,estimateSeconds,mb,paceLabel,PACE_BAND,scriptText,TARGET_SPM,whenLabel} from './creatorModel';
import {useCreator} from './creatorStore';
import {openPhotos,openYouTubeApp,openYouTubeVideo} from './creatorDevice';
import {Button,CreatorScreen,KindBadge,NavBar,Notice,Row,Tile} from './CreatorParts';
import {OK,radius,type,useCreatorColors,WARN} from './creatorStyle';

type Props=NativeStackScreenProps<RootStackParamList,'CreatorReview'>;

function diffLine(actual:number,expected:number,what:string){
 const d=Math.round(actual-expected);
 if(!expected)return '';
 if(Math.abs(d)<=1)return `${what} ${clock(expected)}와 거의 같아요`;
 return `${what} ${clock(expected)}보다 ${Math.abs(d)}초 ${d<0?'짧아요':'길어요'}`;
}

/** 시안 6: 길이·속도·빠뜨린 곳·머뭇거린 곳. 따라 하기 영상은 유튜브 버튼을 숨긴다. */
export function CreatorReviewScreen({navigation,route}:Props){
 const c=useCreatorColors(),{state,ready}=useCreator(),[open,setOpen]=useState(false);
 const take=state.takes.find(t=>t.id===route.params.takeId),script=take?state.scripts.find(s=>s.id===take.scriptId):undefined;
 const nav=<NavBar title="돌아보기" icon="close" label="닫기" onBack={()=>navigation.goBack()}/>;
 if(!take)return <CreatorScreen nav={nav}>{ready?<Notice tone="error">이 촬영 기록을 찾지 못했어요.</Notice>:null}</CreatorScreen>;
 const follow=take.kind==='follow',s=take.stats;
 const expected=follow?script?.source?.originalSeconds??0:script?estimateSeconds(scriptText(script)):0;
 const fillers=s.hesitations.map(h=>clock(h.atSec)).join(' · ');
 const again=()=>script?navigation.replace('CreatorRecord',{scriptId:script.id}):navigation.goBack();
 const upload=async()=>{await openYouTubeApp();navigation.navigate('CreatorAfter',{takeId:take.id})};
 return <CreatorScreen nav={nav}
  floating={follow||!script?<Button label="다시 찍기" icon="refresh-outline" onPress={again} disabled={!script}/>
   :<View style={{flexDirection:'row',gap:8}}>
    <Button kind="sec" label="다시 찍기" icon="refresh-outline" onPress={again} style={{flex:1}}/>
    <Button label="유튜브 앱 열기" icon="logo-youtube" onPress={()=>void upload()} style={{flex:1}}/>
   </View>}>
  <View style={{flexDirection:'row',gap:16,alignItems:'flex-start',marginTop:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel="사진 앱에서 영상 보기" onPress={()=>void openPhotos()} style={{width:96,height:170,borderRadius:radius.card,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}>
    <Ionicons name="play" size={26} color={c.text}/>
    <Text style={[type.label,{color:c.text2,position:'absolute',right:8,bottom:8,fontVariant:['tabular-nums']}]}>{clock(take.seconds)}</Text>
   </Pressable>
   <View style={{flex:1,gap:6,paddingTop:4}}>
    <Text style={[type.heading,{color:c.text}]}>{take.scriptTitle||'대본'}</Text>
    <KindBadge kind={take.kind}/>
    <Text style={[type.caption,{color:c.text2}]}>{take.n}번째 촬영 · {whenLabel(take.at)}</Text>
    {take.saved?<View style={{flexDirection:'row',alignItems:'center',gap:4,marginTop:4}}><Ionicons name="checkmark-circle" size={16} color={OK}/><Text style={[type.caption,{color:c.text}]}>사진 앱에 저장됨</Text></View>
     :<View style={{flexDirection:'row',alignItems:'center',gap:4,marginTop:4}}><Ionicons name="alert-circle-outline" size={16} color={WARN}/><Text style={[type.caption,{color:c.text}]}>사진 앱에 저장하지 못했어요</Text></View>}
    {mb(take.sizeBytes)?<Text style={[type.caption,{color:c.text3}]}>{mb(take.sizeBytes)}MB</Text>:null}
   </View>
  </View>
  <View style={{marginTop:18}}>
   <Row first icon="time-outline" title="길이" subtitle={diffLine(take.seconds,expected,follow?'원본':'예상 약')||undefined} value={clock(take.seconds)}/>
   {s.recognized&&s.spm?<Row icon="speedometer-outline" title="말하는 속도" subtitle={`${paceLabel(s.spm)} · 쇼츠는 분당 ${PACE_BAND.low}~${PACE_BAND.high}자가 듣기 편해요`} value={`분당 ${s.spm}자`}/>
    :<Row icon="speedometer-outline" title="목표 속도" subtitle={`쇼츠는 분당 ${PACE_BAND.low}~${PACE_BAND.high}자가 듣기 편해요`} value={`분당 ${TARGET_SPM}자`}/>}
   {s.recognized?<>
    <Row icon="alert-circle-outline" title="빠뜨린 부분" subtitle={s.skipped.length?(open?'원문에서 읽지 않은 곳이에요':'눌러서 어디인지 보기'):'빠뜨린 곳이 없어요'} value={`${s.skipped.length}곳`}
     onPress={s.skipped.length?()=>setOpen(o=>!o):undefined} accessibilityLabel={`빠뜨린 부분 ${s.skipped.length}곳 ${open?'접기':'펼치기'}`}
     right={s.skipped.length?<Ionicons name={open?'chevron-up':'chevron-down'} size={18} color={c.text3}/>:null}/>
    {open?s.skipped.map((k,i)=><View key={i} style={{flexDirection:'row',gap:12,paddingVertical:8,paddingLeft:48}}>
     <Text style={[type.caption,{color:c.text3,width:36,fontVariant:['tabular-nums']}]}>약 {clock(k.atSec)}</Text>
     <Text style={[type.caption,{color:c.text,flex:1}]}>“{k.text}” 부분을 건너뛰었어요</Text>
    </View>):null}
    <Row icon="chatbubble-ellipses-outline" title="머뭇거린 곳" subtitle={s.hesitations.length?fillers:'멈칫한 곳이 없어요'} value={`${s.hesitations.length}번`}/>
   </>:null}
  </View>
  {!s.recognized?<View style={{marginTop:12}}><Notice>{`${s.reason??'음성 인식을 쓰지 못했어요.'} 그래서 이번에는 길이와 목표 속도만 보여 드려요.`}</Notice></View>:null}
  {s.recognized&&s.followMode==='time'?<View style={{marginTop:12}}><Notice>찍는 중에 목소리 따라가기가 멈춰서 시간에 맞춰 넘겼어요. 숫자는 들린 말까지만 셌어요.</Notice></View>:null}
  {follow&&script?.source?<>
   <Button kind="sec" label="원본 영상 보기" icon="logo-youtube" onPress={()=>void openYouTubeVideo(script.source!.videoId)} style={{marginTop:16}}/>
   <View style={{flexDirection:'row',gap:6,alignItems:'center',marginTop:10}}><Ionicons name="lock-closed-outline" size={14} color={c.text3}/><Text style={[type.caption,{color:c.text3,flex:1}]}>연습 영상이라 유튜브 버튼은 보이지 않아요.</Text></View>
  </>:null}
  {!follow&&take.upload?<View style={{marginTop:16}}><Row first icon="logo-youtube" title="유튜브에 올렸어요" subtitle={take.upload.visibility==='public'?'공개':'비공개'} onPress={()=>navigation.navigate('CreatorAfter',{takeId:take.id})}/></View>:null}
  <View style={{flexDirection:'row',gap:6,alignItems:'center',marginTop:16}}><Tile icon="phone-portrait-outline"/><Text style={[type.caption,{color:c.text2,flex:1}]}>영상은 이 휴대폰 사진 앱에만 있어요. 우리 서버로 보내지 않아요.</Text></View>
 </CreatorScreen>;
}
