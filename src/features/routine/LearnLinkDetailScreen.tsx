import React,{useEffect,useRef,useState} from 'react';
import {Alert,Linking,View} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {addLearnGoal,addLearnRoutineStep} from '../../lib/learnActions';
import {analyzeFor,fetchTranscriptFor,pasteAndAnalyze} from '../../lib/learnLinkFlow';
import {MEMO_LIMIT,PASTE_LIMIT,TITLE_LIMIT,linkStatus,updateLink,type LearnAction,type LearnLink} from '../../lib/learnLinks';
import {updateLearnLinks} from '../../lib/learnLinksStore';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {space} from '../../theme/tokens';
import {InfoTip} from './InfoTip';
import {LearnFlipCard} from './LearnCards';
import {learnLinkSubtitle} from './LearnHomeScreen';
import {useRoutine} from './RoutineProvider';
import {useAutosave,useLearnFlow,useLearnLinks} from './useLearnLinks';
import {Action,CardView,Copy,Field,Link,LoadingState,Notice,Page,u} from './ui';

const SLOT_LABEL={morning:'아침 루틴',evening:'저녁 루틴'} as const;
const ADDED_LABEL={goal:'목표에 넣었어요',morning:'아침 루틴에 넣었어요',evening:'저녁 루틴에 넣었어요'} as const;
const save=(id:string,change:(link:LearnLink)=>LearnLink)=>updateLearnLinks(list=>updateLink(list,id,change));

function SectionTitle({title,tip}:{title:string;tip:string|string[]}){
 return <View style={u.row}><Copy variant="section">{title}</Copy><InfoTip label={`${title} 도움말`} text={tip}/></View>;
}

function ActionRow({linkId,action}:{linkId:string;action:LearnAction}){
 const {update}=useRoutine(),theme=useTheme(),role=colorRoles(theme),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const add=async(to:'goal'|'morning'|'evening')=>{
  if(busy)return;setBusy(true);setError('');
  try{
   await update(data=>to==='goal'?addLearnGoal(data,action.text):addLearnRoutineStep(data,to,action.text));
   await save(linkId,l=>({...l,actions:l.actions.map(a=>a.id===action.id?{...a,addedTo:to}:a)}));
  }catch(e){setError(e instanceof Error?e.message:'넣지 못했어요.');}
  finally{setBusy(false);}
 };
 const main=action.kind==='goal'?'goal':action.slot,other=action.kind==='goal'?action.slot:'goal';
 const label=(to:'goal'|'morning'|'evening')=>to==='goal'?'목표로':SLOT_LABEL[to]+'에';
 return <CardView style={{gap:space.xs}}>
  <Copy variant="label">{action.text}</Copy>
  {action.addedTo?<Copy variant="caption" style={{color:role.success.ink}}>{ADDED_LABEL[action.addedTo]}</Copy>
  :<View style={[u.row,{flexWrap:'wrap'}]}>
   <Action compact secondary icon="add" label={label(main)} loading={busy} onPress={()=>void add(main)} trail="learn-action-main"/>
   <Link label={label(other)} disabled={busy} onPress={()=>void add(other)} trail="learn-action-other"/>
  </View>}
  {error?<Copy variant="caption" style={{color:role.danger.ink}}>{error}</Copy>:null}
 </CardView>;
}

export function LearnLinkDetailScreen({route,navigation}:RootScreenProps<'LearnLinkDetail'>){
 const {id}=route.params,{links,ready}=useLearnLinks(),flow=useLearnFlow(),link=links.find(l=>l.id===id);
 const busy=flow.busy[id],note=flow.notes[id];
 const [title,setTitle]=useState(link?.title??''),titleDirty=useRef(false);
 const [memo,setMemo]=useState(link?.memo??''),[paste,setPaste]=useState(''),[repaste,setRepaste]=useState(false);
 useEffect(()=>{if(link&&!titleDirty.current)setTitle(link.title);},[link?.title]);
 useEffect(()=>{if(link)setMemo(m=>m||link.memo);},[!!link]);
 useAutosave(title,link?link.title:title,v=>{const t=v.trim();if(t)void save(id,l=>({...l,title:t})).catch(()=>{});});
 useAutosave(memo,link?link.memo:memo,v=>{void save(id,l=>({...l,memo:v})).catch(()=>{});});
 if(!link)return <Page title="배움 링크">{ready?<Notice tone="warning">링크를 찾지 못했어요.</Notice>:<LoadingState label="불러오는 중…"/>}</Page>;
 const status=linkStatus(link),showPaste=!busy&&(status==='needsText'||repaste);
 const remove=()=>Alert.alert('이 링크를 지울까요?','행동·카드·메모도 함께 지워져요. 목표·루틴에 넣은 것은 남아요.',[{text:'취소',style:'cancel'},{text:'지우기',style:'destructive',onPress:()=>{void updateLearnLinks(list=>list.filter(l=>l.id!==id)).then(()=>navigation.goBack()).catch(()=>{});}}]);
 return <Page title="배움 링크">
  <Field label="제목" value={title} maxLength={TITLE_LIMIT} onChangeText={v=>{titleDirty.current=true;setTitle(v);}}/>
  <View style={u.between}>
   <Copy variant="caption" muted>{learnLinkSubtitle(link,busy)}</Copy>
   <Link label="원본 열기" onPress={()=>void Linking.openURL(link.url).catch(()=>{})}/>
  </View>
  {busy?<LoadingState label={busy==='fetching'?'자막 가져오는 중…':'행동과 카드 만드는 중…'}/>:null}
  {note?<Notice tone="warning">{note}</Notice>:null}
  {showPaste?<CardView>
   <SectionTitle title="내용 붙여넣기" tip={['캡션이나 기억나는 내용을 적어 주세요.','이 글로 행동과 복습 카드를 만들어요.']}/>
   <Field accessibilityLabel="붙여 넣을 내용" multiline minHeight={140} maxLength={PASTE_LIMIT} value={paste} onChangeText={setPaste} placeholder="캡션, 메모, 기억나는 말"/>
   <Action label="정리하기" disabled={!paste.trim()} onPress={()=>{void pasteAndAnalyze(id,paste).then(ok=>{if(ok){setPaste('');setRepaste(false);}});}} trail="learn-paste-analyze"/>
   {link.source==='youtube'&&status==='needsText'?<Link label="자막 다시 가져오기" onPress={()=>{void fetchTranscriptFor(id).then(ok=>{if(ok)void analyzeFor(id);});}}/>:null}
  </CardView>:null}
  {!busy&&status==='toAnalyze'&&!repaste?<Action label="정리하기" onPress={()=>void analyzeFor(id)} trail="learn-analyze"/>:null}
  {status==='ready'?<>
   {link.actions.length?<View style={{gap:space.xs}}>
    <SectionTitle title="내 행동으로 바꾸기" tip={['누르면 목표나 루틴에 바로 들어가요.','루틴은 작게 하는 날의 최소 행동에는 넣지 않아요.']}/>
    {link.actions.map(action=><ActionRow key={action.id} linkId={id} action={action}/>)}
   </View>:null}
   {link.cards.length?<View style={{gap:space.xs}}>
    <SectionTitle title="복습 카드" tip={['눌러서 답을 보세요.','저장하고 1·3·7일 뒤 링크 저장 화면 위에 다시 나와요.']}/>
    {link.cards.map(card=><LearnFlipCard key={card.id} q={card.q} a={card.a}/>)}
   </View>:null}
  </>:null}
  <View style={{gap:space.xs}}>
   <Copy variant="section">내 생각 메모</Copy>
   <Field accessibilityLabel="내 생각 메모" multiline maxLength={MEMO_LIMIT} value={memo} onChangeText={setMemo} placeholder="나는 이렇게 써 볼래요"/>
  </View>
  <View style={[u.between,{flexWrap:'wrap'}]}>
   {status==='ready'&&!busy?<Link label={repaste?'붙여넣기 닫기':'다른 내용으로 다시 정리'} onPress={()=>setRepaste(v=>!v)}/>:<View/>}
   <Link label="링크 지우기" muted onPress={remove}/>
  </View>
 </Page>;
}
