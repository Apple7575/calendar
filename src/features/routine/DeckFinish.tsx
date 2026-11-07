import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {applyNeededPace,deckPace,heavyLine,isDateKey,paceLine,setDeckFinishBy} from '../../lib/deckFinish';
import {useRoutine} from './RoutineProvider';
import {GoalDateInput} from './GoalDateInput';
import {Action,Copy,Notice} from './ui';

/**
 * Deck settings: the day to have seen every new card by (S2-02).
 * It only shows the pace and offers a number; the daily number changes only when the button is pressed.
 */
export function DeckFinishSettings({deckId}:{deckId:string}){
 const {data,update,dayKey}=useRoutine(),deck=data.decks.find(d=>d.id===deckId);
 const [draft,setDraft]=useState(deck?.finishBy??''),[error,setError]=useState('');
 useEffect(()=>{setDraft(deck?.finishBy??'')},[deck?.finishBy]);
 if(!deck)return null;
 const pace=deckPace(data,deckId,dayKey),heavy=pace?heavyLine(pace):null;
 const save=(value:string)=>{
  setDraft(value);setError('');
  // The web preview types the date; save once it is a whole date (or cleared).
  if(value&&!isDateKey(value.trim()))return;
  void update(s=>setDeckFinishBy(s,deckId,value,dayKey)).catch(e=>setError(e instanceof Error?e.message:'날짜를 저장하지 못했어요.'));
 };
 const changeable=pace&&!pace.done&&!pace.past&&pace.needed!==pace.perDay;
 return <View style={{gap:8}}>
  <Copy weight="700">끝낼 날짜</Copy>
  <Copy muted size={12}>새 카드를 이 날까지 다 보려면 하루 몇 장이 필요한지 알려 줘요. 정하지 않아도 지금처럼 공부해요.</Copy>
  <GoalDateInput value={draft} today={dayKey} onChange={save}/>
  {error?<Copy size={12}>{error}</Copy>:null}
  {pace?<Copy size={13}>{paceLine(pace)}</Copy>:null}
  {heavy?<Notice tone="warning">{heavy}</Notice>:null}
  {changeable?<><Action secondary compact label={`하루 새 카드를 ${pace.needed}장으로`} accessibilityLabel={`하루 새 카드를 ${pace.needed}장으로 바꾸기`} onPress={()=>void update(s=>applyNeededPace(s,deckId,pace.needed)).catch(()=>setError('저장하지 못했어요. 다시 눌러 주세요.'))}/>
   <Copy muted size={12}>오늘 시작한 목표는 그대로이고, 다음 목표부터 반영해요.</Copy></>:null}
 </View>;
}

/** Study home: one line per deck that has a finish date. */
export function DeckPaceLines({deckIds}:{deckIds:string[]}){
 const {data,dayKey}=useRoutine();
 const lines=deckIds.flatMap(id=>{const pace=deckPace(data,id,dayKey);const deck=data.decks.find(d=>d.id===id);return pace&&deck?[{id,text:`${deck.name} · ${paceLine(pace)}`}]:[];});
 if(!lines.length)return null;
 return <View style={{gap:3}}>{lines.map(l=><Copy key={l.id} muted size={12}>{l.text}</Copy>)}</View>;
}
