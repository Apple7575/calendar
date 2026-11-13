import React,{useEffect,useRef,useState} from 'react';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Notice} from './ui';
import {InfoTip} from './InfoTip';
import type {RadioTextRange} from './LongRadioTranscriptRow';
import {getRadioWordPreview,radioWordMeaning,readRadioSelection,saveRadioWord,type RadioWordPreview,type RadioWordSource} from './longRadioWordCapture';

/** Source is captured when opened: playback advancing must not replace selected text. */
/** Sentence with the chosen span highlighted (the span follows manual trimming of the word). */
function Context({text,word,hint}:{text:string;word:string;hint?:number}){
 const {colors:c}=useTheme(),term=word.trim().normalize('NFC');
 let at=term?text.indexOf(term,Math.max(0,(hint??0)-term.length)):-1;if(at<0&&term)at=text.indexOf(term);
 const body={color:c.text,fontSize:18,lineHeight:30};
 if(at<0)return <Text selectable style={body}>{text}</Text>;
 return <Text selectable style={body}>{text.slice(0,at)}<Text style={{backgroundColor:c.primarySoft,color:c.primary,fontWeight:'700'}}>{text.slice(at,at+term.length)}</Text>{text.slice(at+term.length)}</Text>;
}
/**
 * pick: a dragged span opens the short form (word, context, meaning, save); 'whole' opens the full sentence for manual trimming.
 * Without pick the original manual form is unchanged.
 */
export function LongRadioWordSheet({source,onClose,pick}:{source:RadioWordSource;onClose:()=>void;pick?:RadioTextRange|'whole'}){
 const {data,ready,update,accountId}=useRoutine(),{colors:c}=useTheme();
 const sentence=source.program.sentences[source.index];
 const initial=(()=>{const ja=sentence?.ja??'';if(!pick)return '';if(pick==='whole')return ja.trim().length<=100?ja.trim():'';return readRadioSelection(ja,pick.start,pick.end)??''})();
 const quick=!!pick&&pick!=='whole'&&!!initial;
 const [word,setWord]=useState(initial),[meaning,setMeaning]=useState(()=>{try{return initial?radioWordMeaning(source,initial):''}catch{return ''}}),[preview,setPreview]=useState<RadioWordPreview|null>(null),[error,setError]=useState(''),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false);
 const writing=useRef(false),alive=useRef(true),owner=useRef(accountId),currentOwner=useRef(accountId);currentOwner.current=accountId;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{if(owner.current!==accountId)onClose()},[accountId,onClose]);
 const close=()=>{if(!writing.current)onClose()};
 const choose=(value:string)=>{setWord(value);setMeaning(radioWordMeaning(source,value));setPreview(null);setError('')};
 const inspect=()=>{setError('');try{setPreview(getRadioWordPreview(data,source,word,meaning))}catch(e){setError((e as Error).message)}};
 const save=async(ready_preview:RadioWordPreview|null=preview)=>{
  if(writing.current||!ready_preview||!ready||owner.current!==accountId)return;
  writing.current=true;setSaving(true);setError('');
  try{
   await update(current=>{
    if(currentOwner.current!==owner.current)throw new Error('계정이 바뀌었어요. 원문에서 다시 골라 주세요.');
    return saveRadioWord(current,source,ready_preview.front,ready_preview.back);
   });
   if(alive.current&&currentOwner.current===owner.current)setSaved(true);
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 저장해 주세요.')}
  finally{writing.current=false;if(alive.current)setSaving(false)}
 };
 /** Short form: validate (range, meaning, duplicate) and save in one step; update() rechecks against the latest data. */
 const saveNow=()=>{if(writing.current)return;setError('');let next:RadioWordPreview;try{next=getRadioWordPreview(data,source,word,meaning)}catch(e){setError((e as Error).message);return}setPreview(next);void save(next)};
 const duplicate=quick&&!saved&&data.words.some(w=>w.active!==false&&[w.front,w.fields?.Word].some(value=>typeof value==='string'&&value.trim().normalize('NFC')===word.trim().normalize('NFC')));
 const reading=quick?source.program.words?.find(w=>w.word.trim()===word.trim()&&(w.firstSentence===undefined||String(w.firstSentence)===String(sentence?.id)))?.reading:undefined;
 const field={backgroundColor:c.card,color:c.text,borderColor:c.border,borderWidth:1,borderRadius:12,padding:12,minHeight:48,fontSize:18};
 return <Modal transparent animationType="slide" supportedOrientations={['portrait','landscape']} onRequestClose={close}>
  <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.45)'}}>
   <Pressable accessibilityLabel="단어 저장 시트 닫기" disabled={saving} onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{maxHeight:'92%',width:'100%'}}>
    <SafeAreaView edges={['bottom','left','right']} style={{flexShrink:1,backgroundColor:c.surface,borderTopLeftRadius:20,borderTopRightRadius:20}}>
     <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:12}} accessibilityViewIsModal>
      <InfoTip inline label="단어 저장 도움말" text={saved?['추가 보상은 없어요.','재생 위치는 바꾸지 않았어요.']:['내 단어에는 단어와 확인한 뜻만 저장해요.','원문은 여기서 참고해요.']}><Copy variant="section">단어 저장</Copy></InfoTip>
      {saved?<>
       <Notice tone="success">단어장에 저장했어요. 내 단어에서 공부할 수 있어요.</Notice>
       <Action label="닫기" onPress={close}/>
      </>:<>
       <Copy muted>{source.program.title} · {source.index+1}번째 원문</Copy>
       {quick?<>
        <TextInput accessibilityLabel="저장할 단어" value={word} onChangeText={value=>{setWord(value);setMeaning(radioWordMeaning(source,value)||meaning);setPreview(null);setError('')}} maxLength={100} autoCapitalize="none" autoCorrect={false} editable={!saving} style={[field,{fontSize:26,fontWeight:'700',borderWidth:0,backgroundColor:'transparent',paddingHorizontal:0}]}/>
        {reading?<Copy muted>{reading}</Copy>:null}
        <CardView><Copy muted size={13}>이 이야기에서</Copy><Context text={sentence?.ja??''} word={word} hint={typeof pick==='object'?pick.start:undefined}/></CardView>
        <Copy>확인한 한국어 뜻</Copy>
        <TextInput accessibilityLabel="확인한 한국어 뜻" value={meaning} onChangeText={value=>{setMeaning(value);setError('')}} maxLength={300} multiline editable={!saving} placeholder="뜻을 적어 주세요" placeholderTextColor={c.textMuted} style={field}/>
        <Copy muted size={13}>{radioWordMeaning(source,word)?'이 이야기의 단어 목록에 있는 뜻이에요. 저장 전에 확인해 주세요.':'등록된 뜻이 없어요. 직접 확인한 뜻을 적어 주세요.'}</Copy>
        {duplicate?<Notice tone="info">이미 단어장에 있어요.</Notice>:null}
       </>:preview?<CardView>
        <Copy variant="section">{preview.front}</Copy>
        {preview.reading?<Copy muted>{preview.reading}</Copy>:null}
        <Copy>{preview.back}</Copy>
        <Copy muted>이 이야기에서</Copy><Copy>{preview.sentence}</Copy>
       </CardView>:<>
        <Copy muted>원문에서 범위를 선택하거나, 저장할 단어를 입력해 주세요. 전체 문장을 선택어로 추정하지 않아요.</Copy>
        <TextInput accessibilityLabel="선택할 일본어 원문" value={sentence?.ja??''} multiline editable={false} scrollEnabled style={[field,{fontSize:20,lineHeight:32,maxHeight:180}]} onSelectionChange={e=>{const {start,end}=e.nativeEvent.selection;const selected=readRadioSelection(sentence?.ja??'',start,end);if(selected)choose(selected)}}/>
        <Copy>저장할 단어</Copy>
        <TextInput accessibilityLabel="저장할 단어" value={word} onChangeText={choose} maxLength={100} autoCapitalize="none" autoCorrect={false} style={field}/>
        <Copy>확인한 한국어 뜻</Copy>
        <TextInput accessibilityLabel="확인한 한국어 뜻" value={meaning} onChangeText={value=>{setMeaning(value);setError('')}} maxLength={300} multiline style={field}/>
        <Copy muted>{radioWordMeaning(source,word)?'뜻 출처: 이 이야기의 같은 문장에 등록된 단어 목록. 저장 전에 확인해 주세요.':'등록된 단어 뜻이 없어요. 직접 확인한 뜻을 적어 주세요. 자동 번역은 하지 않아요.'}</Copy>
       </>}
       {error?<Notice tone="error">{error}</Notice>:null}
       {!ready?<Copy muted>기록을 불러온 뒤 저장할 수 있어요.</Copy>:null}
       {quick?<Action label={error?'다시 저장':'단어장에 저장'} loading={saving} disabled={!ready||saving||duplicate} onPress={saveNow}/>
       :preview?<>
        <Action label={error?'다시 저장':'단어장에 저장'} loading={saving} disabled={!ready||saving} onPress={()=>void save()}/>
        <Action secondary label="내용 수정" disabled={saving} onPress={()=>{setPreview(null);setError('')}}/>
       </>:<Action label="저장 전 미리보기" disabled={!ready} onPress={inspect}/>}
       <Action secondary label="취소" disabled={saving} onPress={close}/>
      </>}
     </ScrollView>
    </SafeAreaView>
   </KeyboardAvoidingView>
  </View>
 </Modal>;
}
