import React,{useMemo,useState} from 'react';
import {View} from 'react-native';
import {searchStreetWords,setLearnFirst,StreetWordResult} from '../../lib/streetWord';
import {useRoutine} from './RoutineProvider';
import {space} from '../../theme/tokens';
import {Copy,Field,Link,u} from './ui';

const STATUS_TEXT:Record<'learned'|'paused'|'today',string>={learned:'이미 배운 단어',paused:'지금은 쉬는 카드',today:'오늘 배울 단어'};

/** BL-93: 길에서 본 단어를 찾아 내일 새 카드 맨 앞에 둔다. 하루 새 카드 수는 그대로다. */
export function StreetWordSearch(){
 const {data,update,dayKey}=useRoutine();
 const [query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const results=useMemo(()=>searchStreetWords(data,query,dayKey,5),[data,query,dayKey]);
 const mark=async(id:string,on:boolean)=>{if(busy)return;setBusy(true);setError('');try{await update(s=>setLearnFirst(s,id,on,new Date(),dayKey))}catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.')}finally{setBusy(false)}};
 const action=({word,status}:StreetWordResult)=>status==='new'?<Link label="내일 먼저" disabled={busy} onPress={()=>void mark(word.id,true)}/>:status==='first'?<Link label="내일 먼저 취소" disabled={busy} onPress={()=>void mark(word.id,false)}/>:<View style={{paddingHorizontal:space.xs}}><Copy muted size={12}>{STATUS_TEXT[status]}</Copy></View>;
 return <View style={{gap:8}}>
  <Field clearable accessibilityLabel="길에서 만난 단어 찾기" value={query} onChangeText={setQuery} placeholder="길에서 만난 단어 찾기 · 한자 · 읽기 · 뜻"/>
  {results.some(r=>r.via)?<View style={{paddingHorizontal:4}}><Copy muted size={12}>똑같은 단어는 없어서, 비슷한 단어를 보여 드려요.</Copy></View>:null}
  {results.map(result=><View key={result.word.id} style={[u.between,{paddingHorizontal:4}]}>
   <View style={{flexShrink:1}}><Copy weight="700">{result.word.front}</Copy><Copy muted size={12}>{[result.word.fields?.Word_Reading,result.word.back].filter(Boolean).join(' · ')}</Copy></View>
   {action(result)}
  </View>)}
  {query.trim()&&!results.length?<View style={{paddingHorizontal:4}}><Copy muted size={12}>단어장에 없는 단어예요.</Copy></View>:null}
  {error?<View style={{paddingHorizontal:4}}><Copy muted size={12}>{error}</Copy></View>:null}
 </View>;
}
