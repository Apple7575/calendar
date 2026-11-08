import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {addSpeakingPack,deleteSpeakingPack,loadSpeakingPacks,parsePackQuestions,speakingPacks,speakingPacksBroken,SPEAKING_PACK_LIMITS as L,type PackProblem,type SpeakingPack,type SpeakingPackLanguage} from '../../lib/speakingPacks';
import {RootScreenProps} from '../../navigation/types';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Choice,Copy,Field,Link,Notice,Page} from './ui';

const LANGUAGE_NAME:Record<SpeakingPackLanguage,string>={ko:'한국어',en:'영어'};
function problemText(problem:PackProblem|undefined,line:number|undefined,count:number){
 if(problem==='tooLongLine')return line+'번째 줄이 '+L.questionChars+'자를 넘어요. 자르지 않으니 줄여 주세요.';
 if(problem==='tooMany')return '질문은 '+L.maxQuestions+'개까지예요. 지금 '+count+'개예요.';
 if(problem==='tooLongText')return L.pasteChars.toLocaleString('ko-KR')+'자까지 붙여 넣을 수 있어요.';
 return undefined;
}

/** One saved pack. Deleting takes a second tap on the same row. */
function PackRow({pack,onDelete}:{pack:SpeakingPack;onDelete:()=>void}){
 const [asking,setAsking]=useState(false);
 return <View style={{flexDirection:'row',alignItems:'center',gap:space.sm,paddingVertical:space.xs}}>
  <View style={{flex:1,minWidth:0,gap:2}}><Copy variant="label">{pack.name}</Copy><Copy variant="caption" muted>{LANGUAGE_NAME[pack.language]+' · '+pack.questions.length+'문항'}</Copy></View>
  {asking?<><Link muted label="취소" onPress={()=>setAsking(false)}/><Action compact variant="danger" label="정말 지우기" onPress={onDelete}/></>:<Link muted label="지우기" onPress={()=>setAsking(true)}/>}
 </View>;
}

/** Make a question list from pasted lines, and remove old ones. Questions are asked word for word, with no AI writing them. */
export function SpeakingPackScreen({navigation}:RootScreenProps<'SpeakingPack'>){
 const {data,ready}=useRoutine();
 const [list,setList]=useState<SpeakingPack[]>(speakingPacks()),[broken,setBroken]=useState(false),[name,setName]=useState(''),[language,setLanguage]=useState<SpeakingPackLanguage>('ko'),[text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{void loadSpeakingPacks().then(()=>{setList(speakingPacks());setBroken(speakingPacksBroken())})},[]);
 const parsed=parsePackQuestions(text),problem=problemText(parsed.problem,parsed.line,parsed.questions.length),full=list.length>=L.maxPacks;
 const save=async()=>{
  if(busy)return;
  setBusy(true);setError('');
  try{
   const made=await addSpeakingPack({name,language,text});
   if(made.ok)navigation.goBack();else setError('저장하지 못했어요. 다시 눌러 주세요.');
  }finally{setBusy(false)}
 };
 const remove=async(id:string)=>{
  setError('');
  if(await deleteSpeakingPack(data,id))setList(speakingPacks());else setError('마치지 않은 답이 있는 묶음이에요. 그 말하기를 마친 뒤 지울 수 있어요.');
 };
 return <Page title="내 질문 묶음" right={<Link label="닫기" onPress={()=>navigation.goBack()}/>} footer={full?undefined:<Action label={!parsed.questions.length||parsed.problem?'저장하기':!name.trim()?'이름을 적어 주세요':parsed.questions.length+'문항 저장하기'} disabled={!ready||busy||!name.trim()||!!parsed.problem} loading={busy} onPress={()=>void save()}/>}>
  {broken?<Notice tone="warning">저장된 묶음을 읽지 못해 빈 목록으로 열었어요.</Notice>:null}
  {error?<Notice tone="warning">{error}</Notice>:null}
  {list.length?<CardView>
   <Copy variant="section">저장한 묶음</Copy>
   <View>{list.map(p=><PackRow key={p.id} pack={p} onDelete={()=>void remove(p.id)}/>)}</View>
  </CardView>:null}
  {full?<Notice>{'묶음은 '+L.maxPacks+'개까지 만들 수 있어요. 새로 만들려면 하나를 지워 주세요.'}</Notice>:<CardView>
   <Copy variant="section">새 묶음 만들기</Copy>
   <Field label="이름" value={name} onChangeText={setName} maxLength={L.nameChars} placeholder="예: 다음 주 면접"/>
   <View style={{flexDirection:'row',gap:space.xs}}>
    {(['ko','en'] as const).map(l=><View key={l} style={{flex:1}}><Choice fill label={LANGUAGE_NAME[l]} selected={language===l} onPress={()=>setLanguage(l)}/></View>)}
   </View>
   {language==='en'?<Copy variant="caption" muted>영어 답은 글자를 절반으로 세요.</Copy>:null}
   <Field label="질문" accessibilityLabel="질문 목록" value={text} onChangeText={setText} multiline minHeight={160} placeholder={'한 줄에 질문 하나씩 적어 주세요\n앞의 번호는 빼고 저장해요'} helper={'줄마다 '+L.questionChars+'자, '+L.maxQuestions+'문항까지예요. 같은 질문은 하나만 남겨요.'} error={problem}/>
   <Copy variant="caption" muted>묶음은 서버로 올리지 않아요. 답할 때는 질문과 답이 AI로 가고, 답한 기록(질문·답)은 백업에 남아요.</Copy>
  </CardView>}
 </Page>;
}
