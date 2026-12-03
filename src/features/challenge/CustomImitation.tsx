import React,{useEffect,useRef,useState} from 'react';
import {usePreventRemove} from '@react-navigation/native';
import {randomUUID} from 'expo-crypto';
import {fetchYouTubeTranscript,youtubeVideoId} from '../../lib/youtubeTranscript';
import {Action,CardView,Field,Link,Notice,Page} from '../routine/ui';

export type SavedImitation={id:string;title:string;script:string;video?:string;cue?:string};
export const imitationKey=(account:string)=>`challenge.custom.v1:${account}`;
export function readImitations(raw:string|null):SavedImitation[]{
 if(!raw)return [];
 const value:unknown=JSON.parse(raw);
 if(!Array.isArray(value))throw new Error('저장한 성대모사 목록을 읽을 수 없어요.');
 return value.filter(item=>item&&typeof item.id==='string'&&typeof item.title==='string'&&typeof item.script==='string'
  &&(item.video===undefined||(typeof item.video==='string'&&youtubeVideoId(item.video)))&&(item.cue===undefined||typeof item.cue==='string'));
}

export function CustomImitation({onClose,onSave}:{onClose:()=>void;onSave:(item:SavedImitation)=>Promise<void>}){
 const [title,setTitle]=useState(''),[url,setUrl]=useState(''),[script,setScript]=useState(''),[cue,setCue]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [saved,setSaved]=useState(false);
 const running=useRef(false);
 usePreventRemove(busy,()=>{});
 useEffect(()=>{if(saved&&!busy)onClose()},[saved,busy,onClose]);
 const videoId=youtubeVideoId(url);
 const run=async(action:()=>Promise<void>)=>{
  if(running.current)return;
  running.current=true;setBusy(true);setError('');
  try{await action()}catch(e){setError(e instanceof Error?e.message:'작업을 마치지 못했어요.')}finally{running.current=false;setBusy(false)}
 };
 const load=()=>void run(async()=>{
  const result=await fetchYouTubeTranscript(url);
  if(!result.ok||!result.text.trim())throw new Error('자막을 가져오지 못했어요. 연습할 대사를 직접 붙여 넣어 주세요.');
  setScript(result.text.slice(0,12000));setCue('');if(!title)setTitle(result.title.slice(0,100));
 });
 const coach=()=>void run(async()=>{
  const {invokeHelper}=await import('../../lib/aiHelper');
  const result=await invokeHelper<unknown>('imitation_coach',{title:title.trim(),sourceText:script.trim().slice(0,6000)});
  if(typeof result!=='string'||!result.trim())throw new Error('연습 포인트를 가져오지 못했어요.');
  setCue(result.trim().slice(0,600));
 });
 const save=()=>void run(async()=>{
  if(url.trim()&&!videoId)throw new Error('YouTube 링크를 확인해 주세요.');
  const clean=script.trim();
  if(!title.trim()||!clean)throw new Error('장면 이름과 대본을 입력해 주세요.');
  await onSave({id:randomUUID(),title:title.trim(),script:clean,...(videoId?{video:`https://www.youtube.com/watch?v=${videoId}`} :{}),...(cue?{cue}:{})});
  setSaved(true);
 });
 return <Page title="성대모사 추가" right={<Link label="취소" disabled={busy} onPress={onClose}/>}>
  <CardView style={{gap:12}}>
   <Field label="장면 이름" value={title} onChangeText={setTitle} maxLength={100} editable={!busy}/>
   <Field label="YouTube 링크 · 선택" value={url} onChangeText={setUrl} editable={!busy}/>
   {videoId&&!script.trim()?<Action secondary label="원본 자막 가져오기" disabled={busy} onPress={load}/>:null}
   <Field label="연습할 장면 대본" value={script} onChangeText={value=>{setScript(value);setCue('')}} multiline minHeight={130} maxLength={12000} editable={!busy}/>
   <Action secondary label="AI 연습 포인트 받기" disabled={busy||!script.trim()} onPress={coach}/>
   {cue?<Notice>{cue}</Notice>:null}
   {error?<Notice tone="warning">{error}</Notice>:null}
   <Action label={busy?'처리 중…':'내 성대모사에 저장'} disabled={busy||!title.trim()||!script.trim()} onPress={save}/>
  </CardView>
 </Page>;
}
