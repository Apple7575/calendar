import React,{useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,TextInput,View,useWindowDimensions} from 'react-native';
import {Audio} from 'expo-av';
import {useSession} from '../../hooks/useSession';
import {signInWithGoogle} from '../../lib/auth';
import {publishDeck,receiveDecks} from '../../lib/deckCloud';
import {JapaneseNote,PublishedDeck,validatePublishedDeck} from '../../lib/japaneseDeck';
import {resolveStudyAudio} from '../../lib/studyAudio';
import {useTheme} from '../../theme/ThemeContext';
import {Action,CardView,Copy,Icon,Link,u} from './ui';
import firstDeck from '../../../assets/decks/n3-vocabulary.json';
function PreviewAudio({note}:{note:JapaneseNote}){
 const sound=useRef<Audio.Sound|null>(null),ticket=useRef(0),[error,setError]=useState('');
 useEffect(()=>()=>{ticket.current++;const old=sound.current;sound.current=null;if(old)void old.unloadAsync().catch(()=>{})},[note.ID]);
 const play=async(kind:'word'|'sentence')=>{const seq=++ticket.current;setError('');const old=sound.current;sound.current=null;if(old)await old.unloadAsync().catch(()=>{});const source=resolveStudyAudio(note,kind);if(!source){setError('이 카드에는 연결된 음성이 없어요.');return;}try{const next=await Audio.Sound.createAsync(source,{shouldPlay:false});if(seq!==ticket.current){await next.sound.unloadAsync();return;}sound.current=next.sound;await next.sound.playAsync()}catch{if(seq===ticket.current)setError('음성을 재생하지 못했어요.')}};
 return <View style={{gap:8}}><View style={u.row}><View style={{flex:1}}><Action secondary compact label="단어 음성 듣기" onPress={()=>void play('word')}/></View><View style={{flex:1}}><Action secondary compact label="예문 음성 듣기" onPress={()=>void play('sentence')}/></View></View>{error?<Copy muted size={12}>{error}</Copy>:null}</View>;
}
export function DesktopDeckManager(){
 const {session,loading}=useSession(),{width}=useWindowDimensions(),{colors:c}=useTheme(),wide=width>=1100;
 const [remote,setRemote]=useState<PublishedDeck[]>([]),[deck,setDeck]=useState<PublishedDeck|null>(()=>validatePublishedDeck(firstDeck)),[text,setText]=useState(()=>JSON.stringify(firstDeck,null,2));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[showImport,setShowImport]=useState(false),[dotOpen,setDotOpen]=useState(false),[query,setQuery]=useState(''),[index,setIndex]=useState(0);
 useEffect(()=>{let live=true;setRemote([]);if(session)void receiveDecks(session.user.id).then(rows=>{if(live)setRemote(rows)}).catch(()=>{if(live)setMessage('단어장 목록을 불러오지 못했어요. 다시 로그인하거나 파일을 선택해 주세요.')});return()=>{live=false}},[session?.user.id]);
 const run=async(action:()=>Promise<void>)=>{if(busy)return;setBusy(true);setMessage('');try{await action()}catch(e){setMessage(e instanceof Error?e.message:'다시 시도해 주세요.')}finally{setBusy(false)}};
 const select=(d:PublishedDeck)=>{setDeck(d);setText(JSON.stringify(d,null,2));setQuery('');setIndex(0)};
 const preview=(raw:string)=>{setText(raw);setDeck(null);try{const d=validatePublishedDeck(JSON.parse(raw));select(d);setMessage(`${d.notes.length}개 노트를 확인했어요.`)}catch(e){setMessage(e instanceof Error?e.message:'덱 JSON을 확인해 주세요.')}};
 const q=query.trim().toLowerCase(),notes=deck?.notes.filter(n=>[n.Word,n.Word_Reading,n.Word_Meaning].join(' ').toLowerCase().includes(q))??[],at=Math.min(index,Math.max(0,notes.length-1)),note=notes[at];
 const catalog=[...remote];if(!catalog.some(d=>d.id===firstDeck.id))catalog.unshift(validatePublishedDeck(firstDeck));
 return <ScrollView style={{flex:1,backgroundColor:c.inputBg}} contentContainerStyle={{padding:width<600?16:28,gap:20,maxWidth:1440,width:'100%',alignSelf:'center'}}>
  <View style={u.between}><View><Copy size={29} weight="800">PC 단어장 관리</Copy><Copy muted size={13}>카드를 확인하고 같은 계정의 아이폰으로 보내요.</Copy></View><Icon name="desktop-outline" size={30}/></View>
  <View style={{flexDirection:wide?'row':'column',alignItems:'stretch',gap:18}}>
   <View style={{width:wide?245:'100%',gap:14}}><CardView><Copy size={19} weight="800">내 단어장</Copy>{catalog.map(d=><Pressable key={d.id} accessibilityRole="button" accessibilityLabel={`${d.name} 미리보기`} onPress={()=>select(d)} style={{padding:13,borderRadius:12,backgroundColor:deck?.id===d.id?c.primarySoft:c.inputBg,gap:4}}><Copy weight="700">{d.name}</Copy><Copy muted size={12}>{d.notes.length.toLocaleString()}개 노트</Copy></Pressable>)}<Action secondary compact label="파일·JSON 가져오기" onPress={()=>setShowImport(!showImport)}/></CardView>
    {showImport?<CardView><Copy weight="700">완성된 덱 JSON</Copy><input aria-label="완성된 덱 JSON 선택" type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024){setMessage('5MB 이하 파일을 선택해 주세요.');return}void file.text().then(preview).catch(()=>setMessage('파일을 읽지 못했어요.'))}}/><TextInput accessibilityLabel="덱 JSON 붙여넣기" multiline value={text} onChangeText={s=>{setText(s);setDeck(null)}} style={{color:c.text,backgroundColor:c.inputBg,padding:12,minHeight:150,maxHeight:230,borderRadius:12}}/><Action secondary label="내용 확인" disabled={busy||!text} onPress={()=>preview(text)}/></CardView>:null}
   </View>
   <View style={{flex:wide?1:undefined,width:wide?undefined:'100%',gap:14}}><CardView><View style={u.between}><Copy size={21} weight="800">{deck?.name??'파일을 선택해 주세요'}</Copy><Copy muted size={12}>{notes.length}개</Copy></View><TextInput accessibilityLabel="단어 미리보기 검색" value={query} onChangeText={s=>{setQuery(s);setIndex(0)}} placeholder="단어·읽기·뜻 검색" placeholderTextColor={c.textMuted} style={{color:c.text,backgroundColor:c.inputBg,padding:14,borderRadius:12}}/>
     <View style={u.between}><Link label="이전 카드" disabled={at===0} onPress={()=>setIndex(at-1)}/><Copy muted size={12}>{notes.length?at+1:0} / {notes.length}</Copy><Link label="다음 카드" disabled={at>=notes.length-1} onPress={()=>setIndex(at+1)}/></View>
     {note?<View style={{gap:12,paddingVertical:14}}><Copy size={43} weight="800">{note.Word}</Copy><Copy size={22}>{note.Word_Reading}</Copy><Copy size={20} weight="700">{note.Word_Meaning}</Copy><PreviewAudio key={note.ID} note={note}/>{(['word','sentence']as const).map(kind=>{const asset=resolveStudyAudio(note,kind);return <View key={kind} style={{gap:7}}><Copy muted size={12}>{kind==='word'?'단어 음성':'예문 음성'}</Copy>{kind==='sentence'?<><Copy size={18}>{note.Sentence}</Copy><Copy muted>{note.Sentence_Reading}</Copy><Copy>{note.Sentence_Meaning}</Copy></>:null}</View>})}{note.Hint?<Copy muted size={13}>힌트 · {note.Hint}</Copy>:null}{note.Grammar_Note?<Copy muted size={13}>{note.Grammar_Note}</Copy>:null}</View>:<Copy muted>검색 결과가 없어요.</Copy>}
    </CardView></View>
   <View style={{width:wide?300:'100%',gap:14}}><CardView><Copy size={19} weight="800">아이폰으로 보내기</Copy><Copy muted size={12}>대상 계정</Copy>{session?<><Copy weight="700">{session.user.email??'로그인 완료'}</Copy><Link label="다른 구글 계정 선택" disabled={busy} onPress={()=>void run(async()=>{await signInWithGoogle({selectAccount:true})})}/></>:<Action label={loading?'로그인 확인 중…':'구글로 로그인'} disabled={busy||loading} onPress={()=>void run(async()=>{await signInWithGoogle({selectAccount:true})})}/>}
    <Copy>{deck?.name??'선택된 단어장 없음'}</Copy><Copy muted size={13}>전송할 노트 {deck?.notes.length.toLocaleString()??0}개</Copy><Action label={busy?'처리하고 있어요…':'내 아이폰으로 보내기'} disabled={!session||!deck||busy} onPress={()=>void run(async()=>{await publishDeck(deck!);setMessage('전송했어요. 아이폰의 내 단어장에서 컴퓨터 덱 받기를 눌러 주세요.');})}/><Copy muted size={12}>진행 중인 학습 진도는 유지돼요.</Copy>{message?<View accessibilityLiveRegion="polite" style={{padding:12,borderRadius:12,backgroundColor:c.primarySoft}}><Copy size={13}>{message}</Copy></View>:null}</CardView>
    <CardView><Link label={dotOpen?'PC 연결 도구 접기':'PC 연결 도구 · Dot'} onPress={()=>setDotOpen(!dotOpen)}/>{dotOpen?<><Copy muted size={12}>같은 PC에서 실행 중인 로컬 연결 도구에 계정을 연결해요.</Copy><Action secondary label="이 PC에서 Dot 연결 정보 저장" disabled={!session||busy} onPress={()=>void run(async()=>{if(!session)throw new Error('먼저 로그인해 주세요.');const response=await fetch('http://127.0.0.1:8766/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({access_token:session.access_token,refresh_token:session.refresh_token}),signal:AbortSignal.timeout(15000)}).catch(()=>{throw new Error('PC 연결 도구를 먼저 실행해 주세요.');});if(!response.ok){const d=await response.json().catch(()=>null);throw new Error(d?.error??'연결 정보를 저장하지 못했어요.')}setMessage('PC 연결 정보를 저장했어요. Dot의 routine-learning MCP 등록은 별도로 진행해 주세요.');})}/></>:null}</CardView>
   </View>
  </View>
 </ScrollView>;
}
