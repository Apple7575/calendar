import React,{useRef,useState} from 'react';
import {Pressable,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import {canStartSpeaking} from '../../lib/speaking';
import {prepareSpeakingImport,registerSpeakingImport,selectedImportLines,SPEAKING_IMPORT_DAILY_MINUTES,SPEAKING_IMPORT_LANGUAGE_NAME,speakingImportCredit,speakingImportIdSource,speakingImports,speakingImportTooLong,SPEAKING_IMPORT_LIMITS,type ImportLanguage,type ImportMode,type ImportRow} from '../../lib/speakingImport';
import {RootScreenProps} from '../../navigation/types';
import {control,space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Choice,Copy,Field,Icon,Link,Notice,Page} from './ui';
import {InfoTip} from './InfoTip';
import {SpeakingProgress} from './SpeakingHome';

const LANGUAGES:readonly ImportLanguage[]=['ja','en','es'];
const MAX=SPEAKING_IMPORT_LIMITS.maxChars.toLocaleString('ko-KR');
const count=(n:number)=>n.toLocaleString('ko-KR')+'자';
const SIMILAR_TEXT='오늘 앱에서 말한 답변과 거의 같아서 이번 글자는 인정되지 않아요.';
const capText='외부 대화로 받는 시간은 하루 '+SPEAKING_IMPORT_DAILY_MINUTES+'분까지예요. 넘는 글자는 인정되지 않고, 같은 내용은 다시 등록할 수 없어요.';
const FULL_TEXT='오늘 외부 대화로 받는 시간 '+SPEAKING_IMPORT_DAILY_MINUTES+'분을 다 받았어요. 내일 등록하면 인정돼요. 지금 등록하면 다시 등록할 수 없어요.';
function tagOf(r:ImportRow){
 if(r.state==='already')return '이전에 등록했어요';
 if(r.state==='repeat')return '이 대화에서 같은 말';
 if(r.speaker==='gpt')return 'GPT';
 if(r.speaker==='unknown')return '구분 필요';
 return r.koreanMostly?'내 말 · 한국어':'내 말';
}

/** One turn. GPT's words and words already registered are shown but cannot be chosen. */
function Row({row,onToggle}:{row:ImportRow;onToggle:()=>void}){
 const {colors:c}=useTheme(),tag=tagOf(row),body=<>
  {row.selectable?<Icon name={row.selected?'checkbox':'square-outline'} size={22} color={row.selected?c.primary:c.textMuted}/>:<View style={{width:22}}/>}
  <View style={{flex:1,minWidth:0,gap:2}}>
   <Copy variant="caption" muted>{row.selectable?tag+' · '+count(row.fresh.reduce((n,l)=>n+l.chars,0)):tag}</Copy>
   <Copy muted={!row.selected} numberOfLines={4}>{row.text}</Copy>
  </View>
 </>,style={flexDirection:'row' as const,alignItems:'flex-start' as const,gap:space.sm,minHeight:control.large,paddingVertical:space.xs};
 if(!row.selectable)return <View style={style}>{body}</View>;
 return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:row.selected}} accessibilityLabel={tag+', '+row.text} onPress={onToggle} style={({pressed})=>({...style,opacity:pressed?.6:1})}>{body}</Pressable>;
}

/** Paste a conversation held in the ChatGPT app and confirm which words were yours. Nothing is sent to a server here. */
export function SpeakingImportScreen({navigation}:RootScreenProps<'SpeakingImport'>){
 const {data,dayKey,ready,update}=useRoutine();
 const [language,setLanguage]=useState<ImportLanguage|null>(null),[mode,setMode]=useState<ImportMode>('own'),[text,setText]=useState('');
 const [rows,setRows]=useState<ImportRow[]|null>(null),[labelled,setLabelled]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 // Made from the chosen words when saving, so a double tap, a retry or the same words pasted again are one registration.
 const id=useRef('');
 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 // Read from what was really saved, so a save the rules turned down never looks finished.
 const saved=rows?speakingImports(data).find(r=>r.id===id.current):undefined;
 const languageLabel=language?SPEAKING_IMPORT_LANGUAGE_NAME[language]:'';

 const paste=async()=>{
  setError('');
  try{const copied=await Clipboard.getStringAsync();if(copied.trim())setText(copied);else setError('복사한 내용이 없어요. 칸에 직접 적어도 돼요.')}
  catch{setError('복사한 내용을 읽지 못했어요. 칸에 직접 붙여 넣어 주세요.')}
 };
 const confirm=()=>{
  const prepared=prepareSpeakingImport(data,text,mode);
  id.current='';setError('');setLabelled(prepared.labelled);setRows(prepared.rows);
 };
 const register=async()=>{
  if(busy||!rows||!language)return;
  const lines=selectedImportLines(rows);setBusy(true);setError('');
  try{
   const madeId=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,speakingImportIdSource(rows));
   id.current=madeId;
   await update(s=>registerSpeakingImport(s,{id:madeId,language,mode,lines}));
  }
  catch{setError('저장하지 못했어요. 다시 눌러 주세요. 한 번만 등록돼요.')}
  finally{setBusy(false)}
 };

 if(saved)return <Page title="외부 대화 등록" right={close} footer={<Action label="확인" onPress={()=>navigation.goBack()}/>}>
  <CardView>
   <View style={{flexDirection:'row',alignItems:'center',gap:2}}><View style={{flexShrink:1}}><Copy variant="heading">{languageLabel+' 대화를 남겼어요'}</Copy></View><InfoTip text={['외부 대화는 기존 말하기의 절반으로 쌓이고 돈 보상은 아직 없어요.','글자 수는 붙여 넣은 글로 센 것이고, 실제로 말한 시간이나 발음을 확인한 것은 아니에요.']} label="외부 대화 도움말"/></View>
   <Copy>{'내 말 '+count(saved.confirmedChars)+' · '+count(saved.creditedChars??0)+' 인정'+(saved.minutes?' · +'+saved.minutes+'분':'')}</Copy>
   {saved.uncounted==='similar'?<Copy variant="caption" muted>{SIMILAR_TEXT}</Copy>:saved.capped?<Copy variant="caption" muted>{capText}</Copy>:null}
   <SpeakingProgress data={data} dayKey={dayKey}/>
  </CardView>
 </Page>;

 if(rows){
  const lines=selectedImportLines(rows),chars=lines.reduce((n,l)=>n+l.chars,0),credit=language&&chars?speakingImportCredit(data,lines,language):null,canStart=canStartSpeaking(data),allKnown=rows.some(r=>r.speaker!=='gpt')&&rows.every(r=>r.speaker==='gpt'||r.state!=='new');
  return <Page title="내 말 확인" right={close} footer={<Action label={credit?.credited?'등록하기 · '+count(credit.credited)+' 인정':'등록하기'} disabled={!ready||busy||!chars||!canStart} loading={busy} onPress={()=>void register()}/>}>
   {!canStart?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 등록할 수 있어요.</Notice>:null}
   {error?<Notice tone="warning">{error}</Notice>:null}
   {allKnown?<Notice>이미 등록한 대화예요. 같은 내용은 다시 쌓이지 않아요.</Notice>:null}
   {!labelled&&mode==='full'?<Notice>누가 말했는지 표시를 찾지 못했어요. 내가 말한 줄만 골라 주세요.</Notice>:null}
   {credit?.similar?<Notice tone="warning">{SIMILAR_TEXT}</Notice>:credit?.capped?<Notice tone="warning">{credit.credited?capText:FULL_TEXT}</Notice>:null}
   {credit?<CardView>
    <View style={{flexDirection:'row',alignItems:'center',gap:2}}><View style={{flexShrink:1}}><Copy variant="label">{count(credit.credited)+' 인정'+(credit.minutes?' · 이번에 +'+credit.minutes+'분':credit.credited?' · 다음 +5분까지 쌓여요':'')}</Copy></View><InfoTip text={['외부 대화는 기존 말하기의 절반으로 쌓여요.','돈 보상은 아직 없어요.']} label="외부 대화 도움말" style={{marginVertical:-6}}/></View>
   </CardView>:null}
   <CardView>
    <Copy variant="caption" muted>내가 직접 말한 부분만 골라 주세요. GPT의 답변과 교정문은 세지 않아요.</Copy>
    <View>{rows.map((r,i)=><Row key={i} row={r} onToggle={()=>setRows(rows.map((x,j)=>j===i?{...x,selected:!x.selected}:x))}/>)}</View>
   </CardView>
   <Link label="다시 붙여 넣기" onPress={()=>{setRows(null);setError('')}}/>
  </Page>;
 }

 const tooLong=speakingImportTooLong(text);
 return <Page title="GPT에서 대화했어요" right={close} footer={<Action label="내 말 확인하기" disabled={!ready||!language||!text.trim()||tooLong} onPress={confirm}/>}>
  {error?<Notice tone="warning">{error}</Notice>:null}
  <CardView>
   <Copy variant="section">어떤 말로 대화했나요?</Copy>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:space.xs}}>{LANGUAGES.map(l=><View key={l} style={{flexGrow:1}}><Choice fill label={SPEAKING_IMPORT_LANGUAGE_NAME[l]} selected={language===l} onPress={()=>setLanguage(l)}/></View>)}</View>
  </CardView>
  <CardView>
   <Copy variant="section">무엇을 가져왔나요?</Copy>
   <View style={{flexDirection:'row',gap:space.xs}}>
    <View style={{flex:1}}><Choice fill label="내 말만" selected={mode==='own'} onPress={()=>setMode('own')}/></View>
    <View style={{flex:1}}><Choice fill label="대화 전체" selected={mode==='full'} onPress={()=>setMode('full')}/></View>
   </View>
   <Field accessibilityLabel="대화 내용" value={text} onChangeText={setText} multiline minHeight={160} placeholder="대화를 붙여 넣어 주세요" error={tooLong?MAX+'자까지 등록할 수 있어요. 자르지 않으니 나눠서 붙여 넣어 주세요. 지금 '+count(text.length):undefined}/>
   <Action secondary label="붙여넣기" icon="clipboard-outline" onPress={()=>void paste()}/>
   <Copy variant="caption" muted>붙여 넣은 글은 서버로 보내지 않고 저장하지도 않아요. 글자 수와 같은 말인지 확인하는 값만 앱과 서버 백업에 남아요.</Copy>
  </CardView>
 </Page>;
}
