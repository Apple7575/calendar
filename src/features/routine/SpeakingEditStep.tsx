import React,{type ReactNode} from 'react';
import {View} from 'react-native';
import {space} from '../../theme/tokens';
import {Action,CardView,Copy,Field,Link,Notice,Page} from './ui';

/** After speaking: fix what the recogniser wrote before it is saved and sent. The reward still counts what was heard. */
export function SpeakingEditStep({title,header,right,value,onChange,heardChars,followUp,busy,error,onSend,onRetry}:{title:string;header:ReactNode;right?:ReactNode;value:string;onChange:(text:string)=>void;heardChars:number;followUp:boolean;busy:boolean;error?:string;onSend:()=>void;onRetry:()=>void}){
 return <Page title={title} right={right} footer={<View style={{gap:space.xxs}}><Action label="보내기" disabled={busy||!value.trim()} onPress={onSend}/><Link label="다시 말하기" disabled={busy} onPress={onRetry}/></View>}>
  {header}
  <CardView>
   <Field label="받아 적은 글 고치기" value={value} onChangeText={onChange} multiline minHeight={260} helper={'틀리게 적힌 곳만 고쳐 주세요. 고친 글은 기록과 AI 답변에 쓰여요. 글자 인정은 받아 적힌 '+heardChars.toLocaleString('ko-KR')+'자'+(followUp?'의 2배':'')+'예요.'}/>
   <Copy variant="caption" muted>다시 말하기를 누르면 받아 적은 글은 지우고 처음부터 들어요.</Copy>
  </CardView>
  {error?<Notice tone="error">{error}</Notice>:null}
 </Page>;
}
