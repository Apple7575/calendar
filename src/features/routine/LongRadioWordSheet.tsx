import React,{useEffect,useRef,useState} from 'react';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,TextInput,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Notice} from './ui';
import {InfoTip} from './InfoTip';
import {getRadioWordPreview,radioWordMeaning,readRadioSelection,saveRadioWord,type RadioWordPreview,type RadioWordSource} from './longRadioWordCapture';

/** Source is captured when opened: playback advancing must not replace selected text. */
export function LongRadioWordSheet({source,onClose}:{source:RadioWordSource;onClose:()=>void}){
 const {data,ready,update,accountId}=useRoutine(),{colors:c}=useTheme();
 const [word,setWord]=useState(''),[meaning,setMeaning]=useState(''),[preview,setPreview]=useState<RadioWordPreview|null>(null),[error,setError]=useState(''),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false);
 const writing=useRef(false),alive=useRef(true),owner=useRef(accountId),currentOwner=useRef(accountId);currentOwner.current=accountId;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{if(owner.current!==accountId)onClose()},[accountId,onClose]);
 const sentence=source.program.sentences[source.index];
 const close=()=>{if(!writing.current)onClose()};
 const choose=(value:string)=>{setWord(value);setMeaning(radioWordMeaning(source,value));setPreview(null);setError('')};
 const inspect=()=>{setError('');try{setPreview(getRadioWordPreview(data,source,word,meaning))}catch(e){setError((e as Error).message)}};
 const save=async()=>{
  if(writing.current||!preview||!ready||owner.current!==accountId)return;
  writing.current=true;setSaving(true);setError('');
  try{
   await update(current=>{
    if(currentOwner.current!==owner.current)throw new Error('계정이 바뀌었어요. 원문에서 다시 골라 주세요.');
    return saveRadioWord(current,source,preview.front,preview.back);
   });
   if(alive.current&&currentOwner.current===owner.current)setSaved(true);
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 저장해 주세요.')}
  finally{writing.current=false;if(alive.current)setSaving(false)}
 };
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
       {preview?<CardView>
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
       {preview?<>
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
