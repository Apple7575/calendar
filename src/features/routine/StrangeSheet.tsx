import React,{useEffect,useState} from 'react';
import {Image,KeyboardAvoidingView,Platform,Pressable,ScrollView,Switch,View,useWindowDimensions} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import {saveCapture} from '../../lib/strangeCapture';
import {strangeReportText} from '../../lib/strangeCopy';
import {addStrange,cleanNote,entryText,newStrangeId,NOTE_LIMIT} from '../../lib/strangeInbox';
import {screenLabel} from '../../lib/screenNames';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {useReducedMotion} from './motion';
import {Action,Copy,Field,Link,Notice,u} from './ui';

/**
 * BL-41 ② "이상해요 남기기" 시트(June 그림 01, 버튼 B안: [남기기] 하나 + "복사만" 링크).
 * - 메모는 선택(140자). 화면·최근 이동·자동 확인은 BL-31 복사 글이 자동으로 붙는다.
 * - shot: 시트를 열기 직전에 찍은 화면(base64, 메모리). "화면도 같이 남기기"는 기본 꺼짐(결정 #40).
 *   켜고 "남기기"를 누를 때만 파일로 쓴다(cache). 닫거나 끈 채 남기면 파일은 하나도 생기지 않는다(Sophie 고칠 것1).
 */
export type StrangeDone={kind:'saved'|'copied'|'failed';text:string};
export function StrangeSheet({visible,where,screen,place=null,shot,onClose,onDone,onList}:{
 visible:boolean;where:string;screen:string|null;place?:string|null;shot:string|null;
 onClose:()=>void;onDone:(done:StrangeDone)=>void;onList:()=>void;
}){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets(),reduced=useReducedMotion(),win=useWindowDimensions();
 const landscape=win.width>win.height;
 const [note,setNote]=useState(''),[withShot,setWithShot]=useState(false),[busy,setBusy]=useState(false);
 // 새로 열 때마다 비운다. 캡처 켜기는 늘 꺼진 채로 시작한다.
 useEffect(()=>{if(visible){setNote('');setWithShot(false);setBusy(false);}},[visible]);
 const report=()=>strangeReportText(where,null,new Date(),place);
 const leave=async()=>{
  if(busy)return;setBusy(true);
  try{
   const id=newStrangeId();
   const capture=withShot&&shot?await saveCapture(id,shot):null;
   await addStrange({id,at:Date.now(),where,screen,note:cleanNote(note),report:report(),...(capture?{capture}:{}),state:'local'});
   onDone({kind:'saved',text:withShot&&shot&&!capture?'남겼어요. 화면은 저장하지 못했어요.':'남겼어요. 설정 › 이상해요 목록에 있어요.'});
  }catch{onDone({kind:'failed',text:'남기지 못했어요. 다시 해 주세요.'});}
  finally{setBusy(false);}
 };
 const copyOnly=async()=>{
  try{await Clipboard.setStringAsync(entryText({id:'',at:Date.now(),where,screen,note:cleanNote(note),report:report(),state:'local'}));onDone({kind:'copied',text:'복사했어요. 목록에는 남기지 않았어요.'});}
  catch{onDone({kind:'failed',text:'복사하지 못했어요. 다시 해 주세요.'});}
 };
 return <Modal trailName="" supportedOrientations={['portrait','landscape']} visible={visible} transparent animationType={reduced?'none':'slide'} onRequestClose={onClose}>
  <KeyboardAvoidingView testID="strange-avoid" behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'rgba(20,30,25,0.35)'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="이상해요 닫기" onPress={onClose} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   {/* 키보드가 올라오면 시트가 위로 밀리고, 세로가 모자란 가로 화면에서는 안쪽이 스크롤된다(BL-108·BL-113). */}
   <View testID="strange-sheet" style={{width:'100%',maxWidth:landscape?640:480,maxHeight:Math.max(win.height-insets.top-8,200),flexShrink:1,minHeight:0,borderTopLeftRadius:30,borderTopRightRadius:30,backgroundColor:c.background,paddingLeft:Math.max(insets.left,16),paddingRight:Math.max(insets.right,16),paddingTop:12}}>
    <ScrollView testID="strange-scroll" style={{flexShrink:1}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{gap:space.sm,paddingBottom:Math.max(insets.bottom,16)}}>
    <View accessibilityElementsHidden style={{alignSelf:'center',width:36,height:4,borderRadius:2,backgroundColor:c.border}}/>
    <View style={u.between}><Copy size={19} weight="800">이상해요 남기기</Copy><Link label="닫기" trail="strange-close" onPress={onClose}/></View>
    <View style={{padding:space.sm,borderRadius:16,backgroundColor:c.card,gap:2}}>
     <Copy variant="caption" muted>지금 화면</Copy><Copy weight="700">{screenLabel(screen)}</Copy>{place&&place.includes(' > ')?<Copy variant="caption" muted>{place}</Copy>:null}
    </View>
    <Field label="무엇이 이상했나요? (선택)" value={note} onChangeText={setNote} placeholder="예: 카드가 두 번 넘어가요" multiline minHeight={96} maxLength={NOTE_LIMIT} helper={`안 써도 남길 수 있어요 · ${[...note].length}/${NOTE_LIMIT}`}/>
    <View style={[u.between,{gap:space.md}]}>
     <View style={{flex:1}}><Copy weight="700">화면도 같이 남기기</Copy><Copy variant="caption" muted>{!shot?'이 화면은 찍을 수 없어요':withShot?'켜짐 · 아래 미리보기를 확인하세요':'기본 꺼짐'}</Copy></View>
     <Switch testID="strange-shot" accessibilityLabel="화면도 같이 남기기" disabled={!shot} value={withShot&&!!shot} onValueChange={setWithShot}/>
    </View>
    {withShot&&shot?<View style={{flexDirection:'row',gap:space.sm,alignItems:'flex-start'}}>
     <Image testID="strange-preview" accessibilityLabel="남길 화면 미리보기" source={{uri:`data:image/jpeg;base64,${shot}`}} style={{width:72,height:156,borderRadius:8,borderWidth:1,borderColor:c.border}} resizeMode="contain"/>
     <View style={{flex:1,gap:space.xs}}>
      <Notice tone="warning">이 화면에 일기·금액·사진이 보이면 끄세요. 자동으로 가리지 않아요.</Notice>
      <Copy variant="caption" muted>시트를 열기 직전 화면이에요. 사진첩에는 저장하지 않아요.</Copy>
     </View>
    </View>:null}
    <Copy variant="caption" muted>자동으로 붙어요: 빌드 · 최근 이동 20개 · 자동 확인</Copy>
    <Action label={busy?'남기는 중…':'남기기'} trail="strange-leave" loading={busy} onPress={()=>void leave()}/>
    <View style={u.between}><Link label="복사만" trail="strange-copy" onPress={()=>void copyOnly()}/><Link label="목록 보기" trail="strange-list" onPress={onList}/></View>
    </ScrollView>
   </View>
  </KeyboardAvoidingView>
 </Modal>;
}
