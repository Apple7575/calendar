import React,{useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {LINK_COVERS,LINK_CREATE_LANGS,LINK_LEVEL,LINK_MINUTES,LINK_MINUTES_LABEL,MINE_PROGRAM_TITLE,linkLang,newLinkId,splitLineAt,type LinkCreateLang,type LinkEpisode,type LinkLine,type LinkMinutes,type LinkProgramId} from '../../lib/linkRadio';
import {addLinkProgram,draftLinkEpisode,fetchLinkSource,makeLinkEpisode,saveLinkEpisode,setLinkCreateLang,useLinkRadio} from '../../lib/linkRadioStore';
import {useTheme} from '../../theme/ThemeContext';
import {KO_MINUTES,KO_MINUTES_LABEL,type KoMinutes} from '../../lib/koRadio';
import {createKoLinkEpisode} from '../../lib/koRadioStore';
import {askVideoNotes} from '../../lib/speakingApi';
import {youtubeVideoId} from '../../lib/youtubeTranscript';
import {todayKey} from '../../lib/dateUtils';
import {RadioCover} from './RadioCovers';
import {useTrailView} from './useTrailView';
import {Copy,Icon,Link,Notice,Page} from './ui';
import {GlassButton} from './radio/GlassButton';
import {PillButton} from './radio/PillButton';

type Step='link'|'edit'|'making';
const N2_TITLE='N2 이야기 라디오';

/**
 * 링크 라디오 만들기(대표님 11/13, 시안 "링크로 라디오 만들기"):
 * 링크 붙이기·프로그램·길이 → AI가 N2 대본(한 블록 = 한 문장) → 직접 고치고 대표 이미지 고르기 → 라디오 생성(문장 음성) → 지금 듣기.
 */
/** 11/20 한국어로: 언어를 '한국어'로 고르면 하루·소라의 한국어 라디오(편집 없이 바로 음성 만들기)로 만들어 '영상으로 만든 라디오'에 넣는다. */
/** 11/20 #2E43M: 일본어·한국어·영어 중 하나를 고른다(구분 버튼 한 줄, 마지막에 고른 말을 기억). 영어는 일본어와 같은 길(대본 확인 → 라디오 생성)로 B2~C1 영어 대본을 만든다. */
export function LinkRadioCreate({onClose,onListen,editId,initialLang,onKoStarted}:{onClose:()=>void;onListen:(episodeId:string)=>void;editId?:string;/** 없으면 마지막에 고른 말 */initialLang?:LinkCreateLang;onKoStarted?:()=>void}){
 const {colors:c,isDark}=useTheme(),store=useLinkRadio(),onPrimary=isDark?c.background:'#FFFFFF';
 const [step,setStep]=useState<Step>(editId?'edit':'link'),[episodeId,setEpisodeId]=useState<string|undefined>(editId);
 const [url,setUrl]=useState(''),[pasted,setPasted]=useState(''),[needText,setNeedText]=useState(false),[sourceTitle,setSourceTitle]=useState('');
 const [program,setProgram]=useState<LinkProgramId>('mine'),[newName,setNewName]=useState(''),[addingProgram,setAddingProgram]=useState(false),[minutes,setMinutes]=useState<LinkMinutes>(6);
 const [lang,setLang]=useState<LinkCreateLang>(initialLang??store.createLang),[koMinutes,setKoMinutes]=useState<KoMinutes>(15);
 const pickLang=(id:LinkCreateLang)=>{setLang(id);setError('');if(id==='en'&&program==='n2')setProgram('mine');void setLinkCreateLang(id)};
 const [busy,setBusy]=useState<''|'fetching'|'watching'|'writing'>(''),[error,setError]=useState(''),[showKo,setShowKo]=useState(true);
 const episode=store.episodes.find(e=>e.id===episodeId),progress=episodeId?store.progress[episodeId]:undefined;
 useTrailView(step==='link'?'링크 붙이기':step==='edit'?'대본 확인':'라디오 생성');
 // 만들기가 끝나면(ready) 완성 화면, 실패하면 편집으로 돌아가 오류를 보여 준다.
 useEffect(()=>{if(step==='making'&&progress?.error){setError(progress.error);setStep('edit')}},[step,progress?.error]);

 const update=(next:Partial<LinkEpisode>)=>{if(episode)void saveLinkEpisode({...episode,...next})};
 const updateLines=(lines:LinkLine[])=>update({lines});

 const paste=async()=>{try{const t=(await Clipboard.getStringAsync()).trim();if(t)setUrl(t)}catch{/* 붙여넣기 실패는 직접 입력 */}};
 const write=async()=>{
  if(busy)return;setError('');
  try{
   let title=sourceTitle,text=needText?pasted.trim():'';
   if(!needText){
    setBusy('fetching');
    const src=await fetchLinkSource(url.trim());
    // 한국어로: 자막이 없으면 AI(Gemini)가 영상을 직접 보고 내용을 정리한다(말하기 링크 질문과 같은 방법).
    if(!src.ok&&lang==='ko'&&src.reason!=='not_youtube'){
     const id=youtubeVideoId(url.trim());
     let notes:{title:string;text:string}|null=null;
     if(id){setBusy('watching');try{notes=await askVideoNotes(todayKey(),id)}catch{notes=null}}
     if(notes){title=src.title||notes.title;text=notes.text;setSourceTitle(title)}
    }
    if(!src.ok&&!text){
     setBusy('');setNeedText(true);if(src.title)setSourceTitle(src.title);
     setError(src.reason==='not_youtube'?'유튜브 링크가 아니에요. 내용을 아래에 붙여 넣어 주세요.':src.reason==='no_captions'?'이 영상은 자막을 찾지 못했어요. 기억나는 내용을 아래에 붙여 넣어 주세요.':'영상을 불러오지 못했어요. 내용을 붙여 넣거나 다시 시도해 주세요.');
     return;
    }
    else if(src.ok){title=src.title;text=src.text;setSourceTitle(src.title)}
   }
   if(lang==='ko'){
    setBusy('writing');
    await createKoLinkEpisode({url:url.trim(),sourceTitle:title||'붙여 넣은 내용',sourceText:text,minutes:koMinutes});
    onKoStarted?.();return;
   }
   let target=program;
   if(program==='new'){const made=await addLinkProgram(newName);target=made.id;setProgram(made.id);setAddingProgram(false)}
   setBusy('writing');
   const ep=await draftLinkEpisode({url:url.trim(),sourceTitle:title||'붙여 넣은 내용',sourceText:text,minutes,program:target,lang:lang==='en'?'en':'ja'});
   setEpisodeId(ep.id);setStep('edit');
  }catch(e){setError(e instanceof Error&&e.message?e.message:'대본을 만들지 못했어요. 다시 시도해 주세요.')}
  finally{setBusy('')}
 };
 const make=()=>{if(!episode)return;setError('');setStep('making');void makeLinkEpisode(episode.id).catch(()=>{/* 오류는 progress로 보여 준다 */})};

 const back=()=>{if(step==='edit'&&!editId){setStep('link');return}onClose()};
 const header=(title:string)=><View style={s.headerWrap}>
  <View style={s.header}><GlassButton icon="chevron-back" label="뒤로" onPress={back}/>{step==='edit'?<Pressable accessibilityRole="switch" accessibilityState={{checked:showKo}} accessibilityLabel="한글 해석 보기" onPress={()=>setShowKo(v=>!v)} style={[s.small,{borderColor:c.border,backgroundColor:c.card}]}><Text style={{color:c.text,fontSize:13,fontWeight:'700'}}>{showKo?'한글 숨김':'한글 보기'}</Text></Pressable>:null}</View>
  <Text accessibilityRole="header" style={[s.big,{color:c.text}]}>{title}</Text>
 </View>;
 const choice=(on:boolean)=>[s.choice,{borderColor:on?c.primary:c.border,borderWidth:on?1.5:StyleSheet.hairlineWidth*2,backgroundColor:isDark?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.04)'}]; // 유리 카드: 고르면 보라 테두리+체크

 if(step==='link'){
  const programs:{id:LinkProgramId;title:string;sub:string}[]=[
   {id:'mine',title:MINE_PROGRAM_TITLE,sub:'링크로 만든 에피소드를 모아 둬요'},
   // 영어 회차는 일본어 N2 프로그램에 넣지 않는다.
   ...(lang==='en'?[]:[{id:'n2',title:N2_TITLE,sub:'기존 N2 10편 뒤에 이어 붙여요'}]),
   ...store.programs.map(p=>({id:p.id,title:p.title,sub:'내가 만든 프로그램'})),
  ];
  const ko=lang==='ko',en=lang==='en';
  const canWrite=!busy&&(needText?pasted.trim().length>=20:!!url.trim())&&(ko||program!=='new'||!!newName.trim());
  const busyLabel=busy==='fetching'?'자막 가져오는 중…':busy==='watching'?'AI가 영상을 보는 중…':busy==='writing'?'AI가 대본 쓰는 중…':ko?'한국어 라디오 만들기':'AI로 대본 정리하기';
  return <Page title="새 라디오 만들기" showHeader={false} footer={<PillButton label={busyLabel} loading={!!busy} disabled={!canWrite} onPress={()=>void write()}/>}>
   {header('새 라디오 만들기')}
   <Text style={[s.hero,{color:c.text}]}>{ko?'본 영상을\n한국어 라디오로 들어요':en?'본 영상을\n영어 라디오로 들어요':'본 영상을\nN2 라디오로 들어요'}</Text>
   <Copy muted>{ko?'영상 내용을 하루와 소라가 한국어로 이야기해 줘요. 다 만들면 바로 들을 수 있어요.':en?'영상 내용을 하루와 소라가 영어로 이야기해요. 읽어 보고 고친 뒤 라디오로 만들어요.':'영상 내용을 AI가 일본어 대본으로 정리해요. 읽어 보고 고친 뒤 라디오로 만들어요.'}</Copy>
   <Text style={[s.label,{color:c.text}]}>어떤 말로 들을까요?</Text>
   <View accessibilityRole="radiogroup" style={s.row}>{LINK_CREATE_LANGS.map(({id,label})=><Pressable key={id} testID={`link-lang-${id}`} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:lang===id}} onPress={()=>pickLang(id)} style={[s.chip,{borderColor:lang===id?c.primary:c.border,backgroundColor:lang===id?c.primary:c.card}]}><Text style={{color:lang===id?onPrimary:c.text,fontWeight:'700',fontSize:14}}>{label}</Text></Pressable>)}</View>
   <Text style={[s.label,{color:c.text}]}>유튜브 링크</Text>
   <View style={s.row}>
    <TextInput accessibilityLabel="유튜브 링크" value={url} onChangeText={v=>{setUrl(v);setNeedText(false);setError('')}} placeholder="https://youtu.be/..." placeholderTextColor={c.textMuted} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={[s.input,{flex:1,borderColor:c.border,backgroundColor:c.inputBg,color:c.text}]}/>
    <Pressable accessibilityRole="button" onPress={()=>void paste()} style={[s.pasteBtn,{borderColor:c.border,backgroundColor:c.card}]}><Text style={{color:c.text,fontWeight:'700',fontSize:15}}>붙여넣기</Text></Pressable>
   </View>
   {error?<Notice tone="warning">{error}</Notice>:null}
   {needText?<TextInput accessibilityLabel="영상 내용 붙여 넣기" value={pasted} onChangeText={setPasted} multiline placeholder="영상 내용(자막·기억나는 내용)을 붙여 넣어 주세요." placeholderTextColor={c.textMuted} style={[s.input,{minHeight:140,paddingTop:12,textAlignVertical:'top',borderColor:c.border,backgroundColor:c.inputBg,color:c.text}]}/>
    :<Copy muted size={12}>자막이 없는 영상은 기억나는 내용을 직접 붙여 넣어도 돼요.</Copy>}
   {ko?<>
    <Text style={[s.label,{color:c.text}]}>라디오 길이</Text>
    <View accessibilityRole="radiogroup" style={s.row}>{KO_MINUTES.map(m=><Pressable key={m} accessibilityRole="radio" accessibilityState={{checked:koMinutes===m}} onPress={()=>setKoMinutes(m)} style={[s.chip,{borderColor:koMinutes===m?c.primary:c.border,backgroundColor:koMinutes===m?c.primary:c.card}]}><Text style={{color:koMinutes===m?onPrimary:c.text,fontWeight:'700',fontSize:14}}>{KO_MINUTES_LABEL[m]}</Text></Pressable>)}</View>
    <Copy muted size={12}>'영상으로 만든 라디오'에 넣어요. 음성은 이 폰에만 저장해요.</Copy>
   </>:<>
   <Text style={[s.label,{color:c.text}]}>어느 프로그램에 넣을까요?</Text>
   <View accessibilityRole="radiogroup" style={{gap:8}}>
    {programs.map(p=><Pressable key={p.id} accessibilityRole="radio" accessibilityState={{checked:program===p.id}} onPress={()=>{setProgram(p.id);setAddingProgram(false)}} style={choice(program===p.id)}>
     <View style={{flex:1,gap:2}}><Text style={{color:c.text,fontSize:16,fontWeight:'700'}}>{p.title}</Text><Text style={{color:c.textMuted,fontSize:12}}>{p.sub}</Text></View>
     {program===p.id?<Icon name="checkmark-circle" size={22} color={c.primary}/>:<View style={[s.dot,{borderWidth:2,borderColor:c.border}]}/>}
    </Pressable>)}
    <Pressable accessibilityRole="radio" accessibilityState={{checked:program==='new'}} onPress={()=>{setProgram('new');setAddingProgram(true)}} style={choice(program==='new')}>
     <View style={{flex:1,gap:2}}><Text style={{color:c.text,fontSize:16,fontWeight:'700'}}>+ 새 프로그램 만들기</Text><Text style={{color:c.textMuted,fontSize:12}}>이름을 정해요 (예: 경제 뉴스)</Text></View>
     {program==='new'?<Icon name="checkmark-circle" size={22} color={c.primary}/>:<View style={[s.dot,{borderWidth:2,borderColor:c.border}]}/>}
    </Pressable>
    {addingProgram&&program==='new'?<TextInput accessibilityLabel="새 프로그램 이름" value={newName} onChangeText={setNewName} placeholder="프로그램 이름" placeholderTextColor={c.textMuted} maxLength={30} style={[s.input,{borderColor:c.border,backgroundColor:c.inputBg,color:c.text}]}/>:null}
   </View>
   <Text style={[s.label,{color:c.text}]}>라디오 길이</Text>
   <View accessibilityRole="radiogroup" style={s.row}>{LINK_MINUTES.map(m=><Pressable key={m} accessibilityRole="radio" accessibilityState={{checked:minutes===m}} onPress={()=>setMinutes(m)} style={[s.chip,{borderColor:minutes===m?c.primary:c.border,backgroundColor:minutes===m?c.primary:c.card}]}><Text style={{color:minutes===m?onPrimary:c.text,fontWeight:'700',fontSize:14}}>{LINK_MINUTES_LABEL[m]}</Text></Pressable>)}</View>
   <Copy muted size={12}>{en?'난이도는 B2~C1로 맞춰요. 문장마다 한국어 해석이 붙어요.':'난이도는 N2로 맞춰요. 어려운 단어는 듣기 전 단어로 따로 뽑아요.'}</Copy>
   </>}
  </Page>;
 }

 if(!episode)return <Page title="라디오" showHeader={false}>{header('라디오')}<Notice tone="warning">이 회차를 찾지 못했어요.</Notice></Page>;

 // 여기부터는 회차에 저장된 언어로 움직인다(예전 회차는 일본어).
 const epLang=linkLang(episode),epEn=epLang==='en';
 if(step==='making'||episode.status==='ready'&&step!=='edit'){
  const ready=episode.status==='ready'&&!progress,total=progress?.total??episode.lines.length,done=ready?total:progress?.done??0,pct=total?Math.round(done/total*100):0;
  return <Page title="라디오 생성" showHeader={false}>
   {header('라디오 생성')}
   <RadioCover id={episode.cover} label={episode.title} size="large" badge={programTitle(episode.program,store.programs)}/>
   <Copy muted>{LINK_LEVEL[epLang]} · {LINK_MINUTES_LABEL[episode.minutes]}</Copy>
   <Text style={[s.hero,{color:c.text}]}>{episode.title}</Text>
   {ready?<>
    <Text style={{color:c.primary,fontWeight:'700'}}>완성했어요 · {episode.lines.length}문장 · 듣기 전 단어 {episode.words.length}개</Text>
    <PillButton label="지금 듣기" icon="play" onPress={()=>onListen(episode.id)}/>
   </>:<View style={[s.card,{backgroundColor:c.card,borderColor:c.border}]}>
    <View style={s.row}><ActivityIndicator color={c.primary}/><Text style={{color:c.text,fontSize:15,fontWeight:'700'}}>만드는 중이에요</Text></View>
    <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:total,now:done,text:`문장 음성 ${done} / ${total}`}} style={[s.track,{backgroundColor:c.border}]}><View style={{height:6,width:`${pct}%`,backgroundColor:c.primary}}/></View>
    <Copy muted>문장 음성 {done} / {total}</Copy>
    <Copy muted size={12}>화면을 나가도 계속 만들어요.</Copy>
   </View>}
  </Page>;
 }

 // 편집
 const lines=episode.lines;
 const editLine=(i:number,ja:string)=>updateLines(lines.map((l,j)=>j===i?{...l,ja,audio:undefined,ko:''}:l));
 return <Page title="대본 확인" showHeader={false} footer={<View style={{gap:6}}><PillButton label="라디오 생성" icon="radio-outline" disabled={!lines.some(l=>l.ja.trim())} onPress={make}/><Copy muted size={12}>문장마다 음성을 만들어요 · 약 1~2분</Copy></View>}>
  {header('대본 확인')}
  {error?<Notice tone="warning">{error}</Notice>:null}
  <Text style={[s.label,{color:c.text}]}>에피소드 제목</Text>
  <TextInput accessibilityLabel="에피소드 제목" value={episode.title} onChangeText={title=>update({title})} maxLength={40} style={[s.input,{borderColor:c.border,backgroundColor:c.card,color:c.text}]}/>
  <Text style={[s.label,{color:c.text}]}>대표 이미지</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" contentContainerStyle={{gap:10,paddingVertical:4}}>
   {LINK_COVERS.map(id=><Pressable key={id} accessibilityRole="radio" accessibilityLabel={`${id==='program:n2'?'N2 프로그램':id.toUpperCase()} 표지`} accessibilityState={{checked:episode.cover===id}} onPress={()=>update({cover:id})} style={[s.coverRing,{borderColor:episode.cover===id?c.primary:'transparent'}]}><RadioCover id={id} label={id} size="thumb"/></Pressable>)}
  </ScrollView>
  {episode.summary.length?<View style={[s.card,{backgroundColor:c.card,borderColor:c.border}]}><Copy muted size={12}>AI가 정리한 영상 내용</Copy>{episode.summary.map((line,i)=><Copy key={i}>· {line}</Copy>)}</View>:null}
  <View style={[s.row,{justifyContent:'space-between',marginTop:8}]}><Text style={{color:c.text,fontSize:18,fontWeight:'800'}}>라디오 대본</Text><Copy muted size={12}>{lines.length}문장 · 한 블록에 한 문장</Copy></View>
  <Copy muted size={12}>{epEn?'한 블록에 두 문장을 쓰면 마침표에서 자동으로 나눠요.':'한 블록에 두 문장을 쓰면 。에서 자동으로 나눠요.'}</Copy>
  {lines.map((line,i)=><View key={line.id} style={[s.line,{backgroundColor:c.card,borderColor:c.border}]}>
   <View style={[s.row,{justifyContent:'space-between'}]}>
    <Text style={{color:c.textMuted,fontSize:12}}><Text style={{color:c.text,fontWeight:'700'}}>{i+1}</Text> · <Text style={{color:line.speaker==='하루'?c.primary:c.text,fontWeight:'700'}}>{line.speaker}</Text></Text>
    <View style={s.row}>
     <Link muted label="화자" onPress={()=>updateLines(lines.map((l,j)=>j===i?{...l,speaker:l.speaker==='하루'?'소라':'하루',audio:undefined}:l))}/>
     <Link muted label="빼기" onPress={()=>updateLines(lines.filter((_,j)=>j!==i))}/>
    </View>
   </View>
   <TextInput accessibilityLabel={`${i+1}번째 문장 ${epEn?'영어':'일본어'}`} value={line.ja} onChangeText={ja=>editLine(i,ja)} onEndEditing={()=>updateLines(splitLineAt(lines,i,epLang))} autoCapitalize={epEn?'sentences':undefined} multiline style={[s.lineInput,{backgroundColor:c.inputBg,color:c.text}]}/>
   {showKo?<Text style={{color:c.textMuted,fontSize:13,lineHeight:20}}>{line.ko||'라디오를 만들 때 AI가 해석을 채워요.'}</Text>:null}
  </View>)}
  <Pressable accessibilityRole="button" onPress={()=>updateLines([...lines,{id:newLinkId('l'),speaker:lines.at(-1)?.speaker==='하루'?'소라':'하루',ja:'',ko:''}])} style={[s.add,{borderColor:c.border}]}><Text style={{color:c.text,fontWeight:'700'}}>+ 문장 추가</Text></Pressable>
  {episode.words.length?<><Text style={[s.label,{color:c.text}]}>듣기 전 단어 (AI가 고름)</Text>
   <View style={[s.row,{flexWrap:'wrap'}]}>{episode.words.map(w=><View key={w.word} style={[s.word,{backgroundColor:c.primarySoft}]}><Text style={{color:c.text,fontWeight:'700'}}>{w.word}</Text><Text style={{color:c.textMuted}}> {w.meaning}</Text></View>)}</View></>:null}
  {!editId?<Link label="처음부터 다시 정리하기" onPress={()=>{setStep('link');setEpisodeId(undefined)}}/>:null}
 </Page>;
}

export function programTitle(id:LinkProgramId,programs:readonly {id:string;title:string}[]){
 return id==='mine'?MINE_PROGRAM_TITLE:id==='n2'?N2_TITLE:programs.find(p=>p.id===id)?.title??MINE_PROGRAM_TITLE;
}

const s=StyleSheet.create({
 headerWrap:{gap:10},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingTop:4},big:{fontSize:34,lineHeight:41,fontWeight:'800',letterSpacing:-.6},
 small:{minHeight:40,paddingHorizontal:10,borderRadius:10,borderWidth:1,justifyContent:'center'},
 hero:{fontSize:24,lineHeight:32,fontWeight:'800',letterSpacing:-.6},label:{fontSize:14,fontWeight:'700',marginTop:10},
 row:{flexDirection:'row',alignItems:'center',gap:8},input:{minHeight:50,borderRadius:16,borderWidth:StyleSheet.hairlineWidth*2,paddingHorizontal:14,fontSize:15},
 pasteBtn:{minHeight:50,paddingHorizontal:14,borderRadius:16,borderWidth:StyleSheet.hairlineWidth*2,justifyContent:'center'},
 choice:{minHeight:60,paddingHorizontal:14,paddingVertical:10,borderRadius:16,borderWidth:StyleSheet.hairlineWidth*2,flexDirection:'row',alignItems:'center',gap:12},
 dot:{width:20,height:20,borderRadius:10},chip:{flex:1,minHeight:46,borderRadius:12,borderWidth:1,alignItems:'center',justifyContent:'center'},
 card:{padding:14,borderRadius:16,borderWidth:StyleSheet.hairlineWidth*2,gap:6},track:{height:6,borderRadius:3,overflow:'hidden'},
 coverRing:{borderWidth:3,borderRadius:16,padding:2},
 line:{padding:10,borderRadius:16,borderWidth:StyleSheet.hairlineWidth*2,gap:4},lineInput:{borderRadius:8,paddingHorizontal:10,paddingVertical:8,fontSize:17,lineHeight:26},
 add:{minHeight:46,borderRadius:12,borderWidth:1,borderStyle:'dashed',alignItems:'center',justifyContent:'center'},
 word:{flexDirection:'row',paddingHorizontal:10,paddingVertical:6,borderRadius:999},
});
