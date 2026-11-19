import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {clock,mb,takeStatus,whenLabel,type Visibility} from './creatorModel';
import {patchTake,useCreator} from './creatorStore';
import {openPhotos} from './creatorDevice';
import {Button,Chip,CreatorScreen,Label,NavBar,Notice,Row,SectionTitle,Tile} from './CreatorParts';
import {OK,radius,type,useCreatorColors} from './creatorStyle';

type Props=NativeStackScreenProps<RootStackParamList,'CreatorAfter'>;

/**
 * 시안 7: '유튜브에 올렸어요' 기록 + 공개 범위. 사진 앱에서 지우기는 사진 읽기 권한이 있어야 해서(묻지 않는다)
 * 사진 앱을 열어 주고 지우는 방법만 알려 준다. 지웠다고 누르면 기록에 표시한다.
 */
export function CreatorAfterScreen({navigation,route}:Props){
 const c=useCreatorColors(),{state,ready}=useCreator();
 const take=state.takes.find(t=>t.id===route.params.takeId);
 const [uploaded,setUploaded]=useState(true),[vis,setVis]=useState<Visibility>(take?.upload?.visibility??'private');
 const [cleared,setCleared]=useState(!!take?.photosCleared),[keep,setKeep]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[howto,setHowto]=useState(false);
 const nav=<NavBar title="올린 기록" onBack={()=>navigation.goBack()}/>;
 if(!take)return <CreatorScreen nav={nav}>{ready?<Notice tone="error">이 촬영 기록을 찾지 못했어요.</Notice>:null}</CreatorScreen>;
 if(take.kind==='follow')return <CreatorScreen nav={nav}><Notice icon="lock-closed-outline">따라 하기 영상은 연습용이라 올린 기록을 남기지 않아요.</Notice></CreatorScreen>;
 const size=mb(take.sizeBytes),onPhone=state.takes.filter(t=>!t.photosCleared&&!(t.id===take.id&&cleared)).reduce((n,t)=>n+mb(t.sizeBytes),0);
 async function save(){
  setBusy(true);setError('');
  try{
   await patchTake(take!.id,{...(uploaded?{upload:{at:take!.upload?.at??new Date().toISOString(),visibility:vis}}:{clearUpload:true}),photosCleared:cleared});
   navigation.goBack();
  }catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.')}
  finally{setBusy(false)}
 }
 const takes=state.takes.slice(0,8);
 return <CreatorScreen nav={nav} floating={<Button label="기록 저장" busy={busy} onPress={()=>void save()}/>}>
  <Text style={[type.label,{color:c.text3,marginTop:8}]}>{whenLabel(take.at)} · {clock(take.seconds)}</Text>
  <Text accessibilityRole="header" style={[type.title,{color:c.text,marginTop:2,marginBottom:12}]}>{take.scriptTitle}</Text>
  <Row first icon="logo-youtube" title="유튜브에 올렸어요" subtitle={uploaded?'눌러서 취소할 수 있어요':'올렸으면 눌러 주세요'} onPress={()=>setUploaded(u=>!u)} accessibilityLabel={uploaded?'유튜브에 올렸어요 표시 끄기':'유튜브에 올렸어요 표시하기'}
   right={<Ionicons name={uploaded?'checkmark-circle':'ellipse-outline'} size={22} color={uploaded?OK:c.text3}/>}/>
  {uploaded?<>
   <View style={{marginTop:14}}><Label>공개 범위</Label></View>
   <View style={{flexDirection:'row',gap:8}}>
    <Chip label="비공개" icon="eye-off-outline" on={vis==='private'} onPress={()=>setVis('private')}/>
    <Chip label="공개" icon="globe-outline" on={vis==='public'} onPress={()=>setVis('public')}/>
   </View>
  </>:null}
  {uploaded&&!keep?(cleared?<View style={{marginTop:16}}><Notice tone="ok"><Text style={[type.caption,{color:c.text}]}>사진 앱에서 지웠다고 적어 둘게요.{size?` ${size}MB를 아꼈어요.`:''}{'\n'}<Text style={{color:c.text2,fontWeight:'600'}}>사진 앱 '최근 삭제된 항목'에 30일 동안 남아 있어요.</Text></Text></Notice></View>
   :<View style={{marginTop:16,padding:16,borderRadius:radius.card,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,gap:12}}>
    <View style={{flexDirection:'row',gap:12,alignItems:'flex-start'}}><Tile icon="images-outline"/>
     <View style={{flex:1}}>
      <Text style={[type.body,{color:c.text}]}>{size?`사진 앱에서 지우면 ${size}MB를 아낄 수 있어요`:'사진 앱에서 지우면 공간을 아낄 수 있어요'}</Text>
      <Text style={[type.caption,{color:c.text2,marginTop:2}]}>유튜브에 올라가 있어서 휴대폰에 없어도 돼요. 기록은 남아요.</Text>
      {howto?<Text style={[type.caption,{color:c.text,marginTop:8}]}>사진 앱 → 맨 위 '최근 항목'에서 이 영상({clock(take.seconds)})을 길게 누르고 '삭제'를 고르세요. 이 앱은 사진을 읽거나 지우는 권한을 쓰지 않아요.</Text>:null}
     </View>
    </View>
    <View style={{flexDirection:'row',gap:8,justifyContent:'flex-end',flexWrap:'wrap'}}>
     <Button kind="txt" small label="그냥 둘게요" onPress={()=>setKeep(true)}/>
     {howto?<Button kind="sec" small label="지웠어요" icon="checkmark" onPress={()=>setCleared(true)}/>:null}
     <Button kind="sec" small label="사진 앱 열기" icon="images-outline" onPress={()=>{setHowto(true);void openPhotos()}}/>
    </View>
   </View>):null}
  {error?<View style={{marginTop:12}}><Notice tone="error">{error}</Notice></View>:null}
  <SectionTitle title="찍은 영상" detail={onPhone?`휴대폰에 ${onPhone}MB`:undefined}/>
  {takes.map((t,i)=><Row key={t.id} first={i===0} icon="play-outline" title={`${t.scriptTitle} · ${t.n}번째`}
   subtitle={`${clock(t.seconds)} · ${t.photosCleared||(t.id===take.id&&cleared)?'사진 앱에서 지움':mb(t.sizeBytes)?`${mb(t.sizeBytes)}MB`:'크기 모름'}`}
   right={<Text style={[type.label,{color:c.text2}]}>{t.id===take.id?(uploaded?'올렸어요':'안 올림'):takeStatus(t)}</Text>}/>)}
  <Pressable accessibilityRole="button" onPress={()=>void openPhotos()} style={{flexDirection:'row',gap:6,alignItems:'center',marginTop:16}}>
   <Ionicons name="phone-portrait-outline" size={14} color={c.text3}/><Text style={[type.caption,{color:c.text3,flex:1}]}>영상은 이 휴대폰 사진 앱에만 있어요. 우리 서버로 보내지 않아요.</Text>
  </Pressable>
 </CreatorScreen>;
}
