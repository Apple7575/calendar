import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {applyNeededPace,deckPace,heavyLine,isDateKey,paceLine,paceLines,setDeckFinishBy,type DeckPace} from '../../lib/deckFinish';
import {colorRoles} from '../../theme/roles';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {DeckDateInput} from './DeckDateInput';
import {Action,Copy,Notice} from './ui';
import {InfoTip} from './InfoTip';

/** Two lines, split in advance; only a "late" second line is in the warning colour (Diana). */
function PaceText({pace,name}:{pace:DeckPace;name?:string}){
 const role=colorRoles(useTheme()),l=paceLines(pace);
 return <View accessible accessibilityLabel={`${name?name+' · ':''}${paceLine(pace)}`} style={{gap:1}}>
  <Copy size={13}>{name?<Copy size={13} weight="700">{name} · </Copy>:null}{l.main}</Copy>
  {l.detail?<Copy size={13} muted={!l.late} style={l.late?{color:role.warning.ink}:undefined}>{l.detail}</Copy>:null}
 </View>;
}

/**
 * Deck settings: the day to have seen every new card by (S2-02).
 * It only shows the pace and offers a number; the daily number changes only when the button is pressed.
 */
export function DeckFinishSettings({deckId}:{deckId:string}){
 const {data,update,dayKey}=useRoutine(),deck=data.decks.find(d=>d.id===deckId);
 // A saved value that is not a date (an old or broken backup) is shown as no date (Ada).
 const saved=isDateKey(deck?.finishBy)?deck!.finishBy!:'';
 const [draft,setDraft]=useState(saved),[error,setError]=useState('');
 useEffect(()=>{setDraft(saved);setError('')},[saved]);
 if(!deck)return null;
 const save=(value:string)=>{
  setDraft(value);setError('');
  const text=value.trim();
  // The web preview types the date: wait for a whole date (or an empty field).
  if(text&&text.length<10)return;
  if(text&&!isDateKey(text)){setError('날짜를 2026-12-31처럼 적어 주세요.');return;}
  if(text&&text<dayKey){setError('오늘이나 그 뒤의 날짜를 골라 주세요.');return;}
  void update(s=>setDeckFinishBy(s,deckId,text,dayKey)).catch(e=>setError(e instanceof Error?e.message:'날짜를 저장하지 못했어요.'));
 };
 // While the field is wrong or half typed, show nothing from the date saved before.
 const settled=!error&&draft.trim()===saved;
 const pace=settled?deckPace(data,deckId,dayKey):null,heavy=pace?heavyLine(pace):null;
 const changeable=pace&&!pace.done&&!pace.past&&!pace.unreachable&&pace.needed!==pace.perDay;
 return <View style={{gap:8}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy weight="700">끝낼 날짜</Copy><InfoTip text={['새 카드를 이 날까지 다 보려면 하루 몇 장이 필요한지 알려 줘요.','정하지 않아도 지금처럼 공부해요.']} label="끝낼 날짜 도움말"/></View>
  <DeckDateInput value={draft} today={dayKey} onChange={save} error={error||undefined}/>
  {pace?<PaceText pace={pace}/>:null}
  {heavy?<Notice tone="warning">{heavy}</Notice>:null}
  {changeable?<Action secondary compact label={`하루 새 카드를 ${pace.needed}장으로`} accessibilityLabel={`하루 새 카드를 ${pace.needed}장으로 바꾸기`} onPress={()=>void update(s=>applyNeededPace(s,deckId,pace.needed)).catch(()=>setError('저장하지 못했어요. 다시 눌러 주세요.'))}/>:null}
 </View>;
}

/** Study home: two lines per deck that has a finish date; decks without one show nothing. */
export function DeckPaceLines({deckIds}:{deckIds:string[]}){
 const {data,dayKey}=useRoutine();
 const items=deckIds.flatMap(id=>{const pace=deckPace(data,id,dayKey),deck=data.decks.find(d=>d.id===id);return pace&&deck?[{id,name:deck.name,pace}]:[];});
 if(!items.length)return null;
 return <View style={{gap:8}}>{items.map(i=><PaceText key={i.id} name={i.name} pace={i.pace}/>)}</View>;
}
