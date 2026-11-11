import React,{useCallback,useEffect,useState} from 'react';
import {Image,Linking,Platform,Pressable,Text,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useIsFocused} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {deleteDeskPhoto,deskPhotoDay,deskPhotoStage,discardDeskTake,keepDeskPhoto,readDeskPhoto,type DeskPhoto} from '../../lib/deskPhoto';
import {useShowcase} from '../../lib/showcase';
import {useTheme} from '../../theme/ThemeContext';
import {radii,space,type} from '../../theme/tokens';
import {Action,CardView,Copy,Link,Notice} from './ui';

const WHERE='사진은 우리 서버로는 보내지 않아요. 이 폰(과 아이폰 자체 백업)에만 있어요.';
const LONGEST=1600;

/** Camera → one small copy in place. Both cache files are removed whatever happens. The picker modules load only when used. */
async function capture():Promise<'taken'|'canceled'|'denied'>{
 const picker=require('expo-image-picker') as typeof import('expo-image-picker');
 const resizer=require('expo-image-manipulator') as typeof import('expo-image-manipulator');
 if(Platform.OS!=='web'&&!(await picker.requestCameraPermissionsAsync()).granted)return 'denied';
 const picked=await picker.launchCameraAsync({mediaTypes:['images'],quality:1});
 const asset=picked.canceled?null:picked.assets?.[0];
 if(!asset)return 'canceled';
 let small:string|null=null;
 try{
  const actions=Math.max(asset.width,asset.height)>LONGEST?[{resize:asset.width>=asset.height?{width:LONGEST}:{height:LONGEST}}]:[];
  small=(await resizer.manipulateAsync(asset.uri,actions,{compress:.8,format:resizer.SaveFormat.JPEG})).uri;
  keepDeskPhoto(small);
  small=null;
  return 'taken';
 }finally{
  discardDeskTake(asset.uri);
  if(small)discardDeskTake(small);
 }
}

function useDeskPhoto(today:string,focused:boolean):[DeskPhoto|null,()=>void]{
 const [photo,setPhoto]=useState<DeskPhoto|null>(null),reload=useCallback(()=>setPhoto(readDeskPhoto()),[]);
 useEffect(()=>{if(focused)reload();},[today,focused,reload]);
 return [photo,reload];
}

/** Night reflection, under tomorrow's promise. Only tonight's photo is shown here. */
export function DeskPhotoNightCard({today}:{today:string}){
 const [stored,reload]=useDeskPhoto(today,true),showcase=useShowcase(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[denied,setDenied]=useState(false);
 if(showcase)return null;
 const photo=stored&&deskPhotoStage(deskPhotoDay(stored),today)==='tonight'?stored:null;
 const take=async()=>{
  if(busy)return;
  setBusy(true);setError('');setDenied(false);
  try{
   const result=await capture();
   if(result==='denied'){setDenied(true);setError('책상을 찍으려면 카메라 권한이 필요해요. 설정에서 카메라를 켠 뒤 다시 시도해 주세요.');}
   reload();
  }catch{setError('사진을 저장하지 못했어요. 다시 찍어 주세요.');}
  finally{setBusy(false);}
 };
 const remove=()=>{deleteDeskPhoto();reload();};
 return <CardView>
  <Copy variant="section">내일 첫 장면</Copy>
  {photo?<>
   <Image testID="desk-photo-night" source={{uri:photo.uri}} accessibilityLabel="내일 첫 장면 사진" resizeMode="cover" style={{width:'100%',aspectRatio:4/3,borderRadius:radii.card}}/>
   <Copy variant="caption" muted>{WHERE}</Copy>
   <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:space.md}}><Link label="다시 찍기" disabled={busy} onPress={()=>void take()}/><Link muted label="지우기" disabled={busy} onPress={remove}/></View>
  </>:<>
   <Copy muted>내일 앉자마자 보일 책상을 찍어 두세요.</Copy>
   <Copy variant="caption" muted>{WHERE}</Copy>
   <Action secondary compact label="책상 사진 찍기" loading={busy} onPress={()=>void take()}/>
  </>}
  {error?<Notice tone="error">{error}</Notice>:null}
  {denied?<Action secondary compact label="설정 열기" onPress={()=>void Linking.openSettings()}/>:null}
 </CardView>;
}

/** Top of the plan card before the day's first focus. The parent decides when the first focus is still ahead; this decides whether there is a photo. */
export function DeskPhotoMorningRow({today}:{today:string}){
 const focused=useIsFocused(),[stored]=useDeskPhoto(today,focused),showcase=useShowcase(),{colors:c}=useTheme(),[large,setLarge]=useState(false),insets=useSafeAreaInsets();
 if(showcase||!stored||deskPhotoStage(deskPhotoDay(stored),today)!=='morning')return null;
 return <>
  <Pressable testID="desk-photo-morning" accessibilityRole="button" accessibilityLabel="어젯밤 정해 둔 첫 장면, 크게 보기" onPress={()=>setLarge(true)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:space.sm,padding:space.xs,borderRadius:radii.chip,backgroundColor:c.inputBg,opacity:pressed?.8:1})}>
   <Image source={{uri:stored.uri}} resizeMode="cover" style={{width:96,height:72,borderRadius:radii.chip}}/>
   <View style={{flex:1,gap:2}}><Text style={{...type.label,color:c.text}}>어젯밤 정해 둔 첫 장면</Text><Text style={{...type.caption,color:c.textMuted}}>누르면 크게 봐요</Text></View>
  </Pressable>
  {large?<Modal supportedOrientations={['portrait','landscape']} visible transparent animationType="fade" onRequestClose={()=>setLarge(false)}>
   <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.85)',paddingTop:insets.top+space.md,paddingBottom:insets.bottom+space.md,paddingLeft:insets.left+space.md,paddingRight:insets.right+space.md,gap:space.sm}}>
    <Image source={{uri:stored.uri}} accessibilityLabel="어젯밤 정해 둔 첫 장면" resizeMode="contain" style={{width:'100%',flex:1}}/>
    <Action secondary label="닫기" onPress={()=>setLarge(false)}/>
   </View>
  </Modal>:null}
 </>;
}
