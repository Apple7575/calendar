import React,{useEffect,useRef,useState} from 'react';
import {Alert,Image,Platform,Pressable,Switch,useWindowDimensions,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {captureUri} from '../../lib/strangeCapture';
import {entryFixedBuild,entryText,fixedNotice,loadCorner,loadInbox,markCopied,markFixedSeen,removeStrange,setCorner,subscribeInbox,unseenFixed,unsentEntries,unsentText,type StrangeEntry} from '../../lib/strangeInbox';
import {strangeCode} from '../../lib/strangeFixed';
import {loadReconcileStatus,reconcileStatusLine,type ReconcileStatus} from '../../lib/nightReconcile';
import {screenLabel} from '../../lib/screenNames';
import {RootScreenProps} from '../../navigation/types';
import {colorRoles} from '../../theme/roles';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {Action,CardView,Copy,EmptyState,Icon,Notice,Page,u} from './ui';

/**
 * BL-41 ③ "내가 남긴 이상해요" 목록과 한 건 화면(June 그림 03·04).
 * 보내기(④)는 BL-01·가입 끄기 뒤라 지금은 버튼이 **없다**(흐린 버튼은 눌러도 되는지 헷갈림, June).
 * 상태 칩: 안 보냄(경고 색)·복사함(회색)·보냄(초록, ④ 뒤).
 */
function useInbox(){
 const [list,setList]=useState<StrangeEntry[]|null>(null);
 useEffect(()=>{let live=true;void loadInbox().then(l=>{if(live)setList(l);});const off=subscribeInbox(setList);return()=>{live=false;off();};},[]);
 return list;
}
const two=(n:number)=>String(n).padStart(2,'0');
export function whenLabel(at:number,now=new Date()){
 const d=new Date(at),day=(x:Date)=>`${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`,y=new Date(now);y.setDate(y.getDate()-1);
 const hm=`${two(d.getHours())}:${two(d.getMinutes())}`;
 return day(d)===day(now)?`오늘 ${hm}`:day(d)===day(y)?`어제 ${hm}`:`${d.getMonth()+1}월 ${d.getDate()}일 ${hm}`;
}
function StateChip({e}:{e:StrangeEntry}){
 const theme=useTheme(),c=theme.colors,role=colorRoles(theme),fixed=entryFixedBuild(e),{fontScale}=useWindowDimensions();
 // 큰 글자에서는 메모가 네 글자만 남아서 칩을 줄여요. 빌드 번호는 맨 위 안내와 자세히 화면에 있어요(Diana).
 const [label,bg,fg]=fixed!==null?[fontScale>=1.3?'고침':`고침 · 빌드 ${fixed}`,c.primarySoft,role.primary.ink]:e.state==='sent'?[`보냄${e.card?' '+e.card:''}`,c.primarySoft,role.primary.ink]:e.state==='copied'?['복사함',c.inputBg,c.textMuted]:['안 보냄',role.warning.soft,role.warning.ink];
 return <View accessible={fixed!==null} accessibilityLabel={fixed!==null?`고침 빌드 ${fixed}`:undefined} style={{paddingHorizontal:8,paddingVertical:3,borderRadius:8,backgroundColor:bg}}><Copy variant="caption" weight="700" style={{color:fg}}>{label}</Copy></View>;
}

export function StrangeListScreen({navigation}:RootScreenProps<'StrangeList'>){
 const {colors:c}=useTheme(),list=useInbox(),[corner,setCornerOn]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{void loadCorner().then(setCornerOn);},[]);
 // BL-104: 숫자 맞춰 보기가 언제 마지막으로 돌았고 몇 번 오류였는지. 목록이 비어 있어도 "검사가 안 도는 것"과 "문제가 없는 것"이 구분되게 늘 보여요.
 const [status,setStatus]=useState<ReconcileStatus|null>(null);
 useEffect(()=>{let live=true;void loadReconcileStatus().then(s=>{if(live)setStatus(s);});return()=>{live=false;};},[]);
 // BL-90: 고친 소식은 이 화면을 처음 열 때 한 번만. 표시는 바로 저장하고, 글은 이번 방문 동안 state에 남겨요.
 const [fixedNews,setFixedNews]=useState(''),announced=useRef(false);
 useEffect(()=>{
  if(!list||announced.current)return;
  announced.current=true;
  const fresh=unseenFixed(list);
  if(fresh.length){setFixedNews(fixedNotice(fresh));void markFixedSeen(fresh.map(e=>e.id));}
 },[list]);
 const unsent=unsentEntries(list??[]);
 const copyAll=async()=>{
  try{await Clipboard.setStringAsync(unsentText(list??[]));await markCopied(unsent.map(e=>e.id));setMessage(`${unsent.length}개를 복사했어요. Paul에게 붙여 넣어 주세요.`);}
  catch{setMessage('복사하지 못했어요. 다시 눌러 주세요.');}
 };
 const toggleCorner=(on:boolean)=>{setCornerOn(on);void setCorner(on);};
 return <Page title="내가 남긴 이상해요">
  {list===null?null:list.length===0?<EmptyState title="아직 남긴 이상해요가 없어요" description="화면 아무 곳이나 두 손가락으로 0.8초 누르면 여기에 쌓여요."/>:<>
   {fixedNews?<Notice tone="success">{fixedNews}</Notice>:null}
   <Notice>이 기기에만 있어요(최근 50개). 보내기는 준비되면 생겨요. 지금은 복사해서 Paul에게 보내 주세요.</Notice>
   {unsent.length?<Action secondary label={`안 보냄 ${unsent.length}개 모두 복사`} icon="copy-outline" onPress={()=>void copyAll()}/>:null}
   {message?<Notice tone="success">{message}</Notice>:null}
   <CardView style={{gap:0,paddingVertical:space.xs}}>
    {list.map((e,i)=><Pressable key={e.id} testID={'strange-row:'+e.id} accessibilityRole="button" accessibilityLabel={`${whenLabel(e.at)} ${screenLabel(e.screen)} ${e.note||'메모 없음'}${entryFixedBuild(e)!==null?` 고침 빌드 ${entryFixedBuild(e)}`:''}`} onPress={()=>navigation.navigate('StrangeDetail',{id:e.id})}
     style={({pressed})=>[u.between,{paddingVertical:space.sm,gap:space.sm,borderTopWidth:i?1:0,borderColor:c.border,opacity:pressed?0.6:1}]}>
     <View style={{flex:1,gap:2}}>
      <Copy variant="caption" muted>{`${whenLabel(e.at)} · ${screenLabel(e.screen)}${e.capture?' · 📷':''}`}</Copy>
      <Copy weight="700" numberOfLines={1}>{e.note||'메모 없음'}</Copy>
     </View>
     <StateChip e={e}/><Icon name="chevron-forward" size={16}/>
    </Pressable>)}
   </CardView>
   <Copy variant="caption" muted>백업에는 들어가지 않아요. 지우면 캡처 파일도 함께 지워져요.</Copy>
  </>}
  {status?<Copy variant="caption" muted>{reconcileStatusLine(status)}</Copy>:null}
  <CardView>
   <View style={[u.between,{gap:space.md}]}>
    <View style={{flex:1}}><Copy weight="700">구석 🐞 버튼</Copy><Copy variant="caption" muted>화면 오른쪽 아래에 작게 보여요. 꺼 둬도 두 손가락·제목 길게 누르기로 열 수 있어요.</Copy></View>
    <Switch accessibilityLabel="구석 이상해요 버튼" value={corner} onValueChange={toggleCorner}/>
   </View>
  </CardView>
 </Page>;
}

export function StrangeDetailScreen({route,navigation}:RootScreenProps<'StrangeDetail'>){
 const {colors:c}=useTheme(),list=useInbox(),e=list?.find(x=>x.id===route.params.id)??null;
 const [uri,setUri]=useState<string|null>(null),[message,setMessage]=useState('');
 useEffect(()=>{let live=true;void captureUri(e?.capture).then(u=>{if(live)setUri(u);});return()=>{live=false;};},[e?.capture]);
 if(list===null)return <Page title="이상해요"><View/></Page>;
 if(!e)return <Page title="이상해요"><EmptyState title="지운 항목이에요"/></Page>;
 const fixed=entryFixedBuild(e);
 const copy=async()=>{try{await Clipboard.setStringAsync(entryText(e));await markCopied([e.id]);setMessage('복사했어요.');}catch{setMessage('복사하지 못했어요. 다시 눌러 주세요.');}};
 const remove=()=>{
  const go=()=>void removeStrange(e.id).then(()=>navigation.goBack());
  if(Platform.OS==='web'){go();return;}
  Alert.alert('이 이상해요를 지울까요?','캡처 파일도 함께 지워져요.',[{text:'취소',style:'cancel'},{text:'지우기',style:'destructive',onPress:go}]);
 };
 return <Page title="이상해요">
  <CardView>
   <View style={u.between}><Copy variant="caption" muted>{`${whenLabel(e.at)} · ${screenLabel(e.screen)}`}</Copy><StateChip e={e}/></View>
   <Copy variant="section">{e.note||'메모 없음'}</Copy>
   <Copy variant="caption" muted>{`번호 #${strangeCode(e.id)}`}</Copy>
   {fixed!==null?<Notice tone="success">{`빌드 ${fixed}에서 고쳤어요`}</Notice>:null}
   {e.capture?uri?<Image testID="strange-detail-shot" source={{uri}} style={{width:'100%',height:260,borderRadius:12}} resizeMode="contain" accessibilityLabel="남긴 화면"/>:<Copy variant="caption" muted>캡처 없음(기기가 정리함)</Copy>:null}
   <View style={{padding:space.sm,borderRadius:12,backgroundColor:c.inputBg}}><Copy variant="caption" style={{fontFamily:Platform.select({ios:'Menlo',default:'monospace'})}}>{e.report}</Copy></View>
  </CardView>
  {message?<Notice tone="success">{message}</Notice>:null}
  <Action label="다시 복사" icon="copy-outline" onPress={()=>void copy()}/>
  <Action secondary label="지우기" onPress={remove}/>
  <Copy variant="caption" muted>보내기는 준비되면 여기에 생겨요</Copy>
 </Page>;
}
