import React,{useEffect,useMemo,useState} from 'react';
import {View} from 'react-native';
import {prepareStreetWords,searchStreetWords,setLearnFirst,StreetWordResult} from '../../lib/streetWord';
import type {Word} from '../../lib/routineModel';
import {useRoutine} from './RoutineProvider';
import {saveBehind} from './saveBehind';
import {space} from '../../theme/tokens';
import {Copy,Field,Link,u} from './ui';

const STATUS_TEXT:Record<'learned'|'paused'|'today',string>={learned:'이미 배운 단어',paused:'지금은 쉬는 카드',today:'오늘 배울 단어'};
export const STREET_SEARCH_DELAY_MS=250;

/** BL-93: 길에서 본 단어를 찾아 내일 새 카드 맨 앞에 둔다. 하루 새 카드 수는 그대로다. */
export function StreetWordSearch(){
 const {data,updateNow,dayKey}=useRoutine();
 const [query,setQuery]=useState('');
 const [searchQuery,setSearchQuery]=useState('');
 const [preparedWords,setPreparedWords]=useState<Word[]|null>(null);
 useEffect(()=>{
  let offset=0,timer:ReturnType<typeof setTimeout>|undefined;
  const prepare=()=>{
   prepareStreetWords(data.words,offset,offset+150);
   offset+=150;
   if(offset<data.words.length)timer=setTimeout(prepare,0);
   else setPreparedWords(data.words);
  };
  prepare();
  return ()=>{if(timer!==undefined)clearTimeout(timer);};
 },[data.words]);
 useEffect(()=>{
  if(!query.trim()){setSearchQuery('');return;}
  const timer=setTimeout(()=>setSearchQuery(query),STREET_SEARCH_DELAY_MS);
  return ()=>clearTimeout(timer);
 },[query]);
 const ready=preparedWords===data.words;
 const found=useMemo(()=>ready?searchStreetWords(data,searchQuery,dayKey,5):[],[data,searchQuery,dayKey,ready]);
 // Never offer an action for the previous query while the new input is settling.
 const pending=!!query.trim()&&(query!==searchQuery||!ready);
 const results=query.trim()&&!pending?found:[];
 const mark=(id:string,on:boolean)=>{const at=new Date();saveBehind(updateNow,s=>setLearnFirst(s,id,on,at,dayKey),'내일 먼저 표시를');};
 const action=({word,status}:StreetWordResult)=>status==='new'?<Link label="내일 먼저" onPress={()=>mark(word.id,true)}/>:status==='first'?<Link label="내일 먼저 취소" onPress={()=>mark(word.id,false)}/>:<View style={{paddingHorizontal:space.xs}}><Copy muted size={12}>{STATUS_TEXT[status]}</Copy></View>;
 return <View style={{gap:8}}>
  <Field clearable accessibilityLabel="길에서 만난 단어 찾기" value={query} onChangeText={setQuery} placeholder="길에서 만난 단어 찾기 · 한자 · 읽기 · 뜻"/>
  {results.some(r=>r.via)?<View style={{paddingHorizontal:4}}><Copy muted size={12}>똑같은 단어는 없어서, 비슷한 단어를 보여 드려요.</Copy></View>:null}
  {results.map(result=><View key={result.word.id} style={[u.between,{paddingHorizontal:4}]}>
   <View style={{flexShrink:1}}><Copy weight="700">{result.word.front}</Copy><Copy muted size={12}>{[result.word.fields?.Word_Reading,result.word.back].filter(Boolean).join(' · ')}</Copy></View>
   {action(result)}
  </View>)}
  {pending?<Copy muted size={12}>입력을 마치면 찾아드려요.</Copy>:null}
  {query.trim()&&!pending&&!results.length?<View style={{paddingHorizontal:4}}><Copy muted size={12}>단어장에 없는 단어예요.</Copy></View>:null}
 </View>;
}
