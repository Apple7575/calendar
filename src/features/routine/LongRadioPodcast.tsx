import React,{useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {BackHandler,FlatList,Pressable,StyleSheet,Text,View} from 'react-native';
import {longRadioPrograms,previewWords,type LongProgram} from '../../lib/longRadio';
import {radioCanStart} from '../../lib/commuteRadio';
import {stopRadio} from '../../lib/commuteRadioPlayer';
import {LONG_RADIO_FAKE} from '../../lib/longRadio';
import {fakeLongResolver,longRadioState,pauseLongRadio,realLongResolver,resumeLongRadio,seekLongRadio,setLongRate,startLongRadio,stopLongRadio,subscribeLongRadio} from '../../lib/longRadioPlayer';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {LongRadioWordSheet} from './LongRadioWordSheet';
import {LongRadioWordPrep} from './LongRadioWordPrep';
import {LongRadioTranscriptRow,type RadioTextRange} from './LongRadioTranscriptRow';
import type {RadioWordSource} from './longRadioWordCapture';
import {collectionOf,coverOf,radioCollections} from './radioPodcast';
import {linkEpisodeProgram} from '../../lib/linkRadio';
import {deleteLinkEpisode,useLinkRadio} from '../../lib/linkRadioStore';
import {LinkRadioCreate} from './LinkRadioCreate';
import {RadioIconButton,RadioRatePicker,RadioViewSettings} from './RadioPodcastUI';
import {RadioCover} from './RadioCovers';
import {RadioShadowing} from './RadioShadowing';
import {useTrailView} from './useTrailView';
import {flushRadioProgress,markRadioFinished,recordRadioPosition,useRadioProgress} from './radio/radioProgressStore';
import {resumeIndex} from './radio/radioPodcastModel';
import {LibraryView} from './radio/LibraryView';
import {ProgramView} from './radio/ProgramView';
import {EpisodeDetailView} from './radio/EpisodeDetailView';
import {Action,Copy,Icon,Link,Notice,Page} from './ui';

type Browse='library'|'program'|'episode'|'create';
type PlayerView='listen'|'transcript'|'large'|'shadow';
const resolver=LONG_RADIO_FAKE?fakeLongResolver:realLongResolver;
type Heard={id:string;index:number;total:number;status:string};

/** All surfaces share the existing singleton. Navigation changes never start, seek or clone audio. */
export function LongRadioPodcast({onClose}:{onClose:()=>void}){
 const {colors:c}=useTheme(),{data}=useRoutine(),radio=useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
 const loading='loading' in radio&&radio.loading===true;
 const playbackError='error' in radio&&typeof radio.error==='string'?radio.error:'';
 const link=useLinkRadio();
 // 기본 회차 + 다 만든 링크 라디오 회차. 만드는 중인 회차는 프로그램 화면에 "이어서 만들기"로만 보인다.
 const programs=useMemo(()=>[...longRadioPrograms(),...link.episodes.filter(e=>e.status==='ready').map(linkEpisodeProgram)],[link.episodes]),collections=useMemo(()=>radioCollections(programs,link.programs),[programs,link.programs]),canStart=radioCanStart(data);
 const [editId,setEditId]=useState<string|undefined>(),[confirmDelete,setConfirmDelete]=useState(false);
 const active=radio.status==='idle'?undefined:programs.find(p=>p.sentences.some(s=>s.audio&&s.audio===radio.sentence?.audio));
 const [browse,setBrowse]=useState<Browse>('library'),[collectionId,setCollectionId]=useState(collections[0]?.id),[selectedId,setSelectedId]=useState(programs[0]?.id);
 const [expanded,setExpanded]=useState(()=>radio.status!=='idle'),[view,setView]=useState<PlayerView>('listen'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [capture,setCapture]=useState<(RadioWordSource&{pick?:RadioTextRange|'whole'})|null>(null),[selecting,setSelecting]=useState(false),[showKo,setShowKo]=useState(false),[showReading,setShowReading]=useState(false),[follow,setFollow]=useState(true),[largePinned,setLargePinned]=useState<number|null>(null);
 const selected=programs.find(p=>p.id===selectedId)??programs[0],playing=active??(radio.status!=='idle'?selected:undefined),collection=collections.find(item=>item.id===collectionId)??collections[0];
 const transcript=useRef<FlatList>(null),command=useRef(false),mounted=useRef(true);
 const playerOpen=expanded&&!!playing;
 useTrailView(playerOpen?{listen:'재생',transcript:'대본',large:'큰 글자',shadow:'따라 말하기'}[view]:browse==='create'?null:{library:'목록',program:'프로그램 소개',episode:'회차 상세'}[browse]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 // 들은 기록: 문장 자리가 바뀔 때마다 pos·furthest를 적고(저장은 약 2초 모아서), 멈춤·닫기·나갈 때는 바로 저장. 마지막 문장이 끝나 저절로 멈추면 다 들음.
 const progress=useRadioProgress(),progressNow=useRef(progress);progressNow.current=progress;
 const heard=useRef<Heard|null>(null),stopping=useRef(false);
 useEffect(()=>{
  const prev=heard.current;
  if(radio.status!=='idle'){
   if(!active)return;
   recordRadioPosition(active.id,radio.index,active.sentences.length);
   heard.current={id:active.id,index:radio.index,total:active.sentences.length,status:radio.status};stopping.current=false;
   if(radio.status==='paused')void flushRadioProgress();
   return;
  }
  if(prev&&!stopping.current&&!playbackError&&prev.index>=prev.total-1)markRadioFinished(prev.id,prev.total);else if(prev)void flushRadioProgress();
  heard.current=null;stopping.current=false;
 },[radio.status,radio.index,active?.id,playbackError]);
 useEffect(()=>()=>{void flushRadioProgress()},[]);
 const stopNow=async()=>{stopping.current=true;await stopLongRadio()};
 useEffect(()=>{if(radio.status==='idle'){setExpanded(false);setView('listen');setCapture(null)}},[radio.status]);
 useEffect(()=>{if(view==='transcript'&&expanded&&follow&&radio.index>=0&&playing)transcript.current?.scrollToIndex({index:Math.min(radio.index,playing.sentences.length-1),animated:false,viewPosition:.15})},[radio.index,view,expanded,follow,playing]);
 const back=()=>{if(capture){setCapture(null);return true}if(expanded){setExpanded(false);return true}if(browse==='create'){setBrowse('library');return true}if(browse==='episode'){setBrowse('program');return true}if(browse==='program'){setBrowse('library');return true}onClose();return true};
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',back);return()=>sub.remove()},[expanded,browse,capture,onClose]);
 const act=async(fn:()=>Promise<void>)=>{if(command.current)return;command.current=true;setBusy(true);setError('');try{await fn()}catch{if(mounted.current)setError('재생을 바꾸지 못했어요. 다시 시도해 주세요.')}finally{command.current=false;if(mounted.current)setBusy(false)}};
 const start=(program:LongProgram,transcriptFirst=false)=>void act(async()=>{
  if(!canStart)return;
  if(active?.id===program.id){if(radio.status==='paused')await resumeLongRadio()}
  else{await stopRadio();await startLongRadio(program.sentences,resolver,resumeIndex(program,progressNow.current))}
  if(mounted.current){setSelectedId(program.id);setView(transcriptFirst?'transcript':'listen');setShowKo(false);setShowReading(false);setLargePinned(null);setFollow(true);setExpanded(true)}
 });
 const toggle=()=>void act(async()=>{if(radio.status==='playing')await pauseLongRadio();else if(canStart)await resumeLongRadio()});
 const isPlaying=(id:string)=>active?.id===id&&radio.status==='playing';
 /** 알약: 바로 재생(듣던 자리부터), 이 회차가 소리 나는 중이면 멈춤. 화면은 그대로 두고 미니 플레이어로 보인다. */
 const play=(program:LongProgram)=>{if(isPlaying(program.id)){toggle();return}void act(async()=>{
  if(!canStart)return;
  if(active?.id===program.id){if(radio.status==='paused')await resumeLongRadio()}
  else{await stopRadio();await startLongRadio(program.sentences,resolver,resumeIndex(program,progressNow.current))}
  if(mounted.current)setSelectedId(program.id);
 })};
 const seek=(index:number)=>{if(canStart&&!busy){setFollow(true);void act(()=>seekLongRadio(index))}};
 /** Transcript tap: works playing or paused (seek resumes); if nothing is loaded, commute radio stops before long radio starts. */
 const playFrom=(program:LongProgram,index:number)=>{if(!canStart||busy)return;setFollow(true);void act(async()=>{
  if(radio.status!=='idle'&&active?.id===program.id)await seekLongRadio(index);
  else{await stopRadio();await startLongRadio(program.sentences,resolver,index)}
 })};
 const choose=(program:LongProgram)=>{setSelectedId(program.id);setCollectionId(collectionOf(program));setConfirmDelete(false);setBrowse('episode')};
 const programsNow=useRef(programs);programsNow.current=programs;
 const openCreate=(id?:string)=>{setEditId(id);setBrowse('create')};
 const captureWord=(program:LongProgram,index:number,pick?:RadioTextRange|'whole')=>{setFollow(false);setCapture({program,index,pick})};
 // 대본 줄에는 늘 같은 함수를 넘긴다. 그래야 문장이 바뀔 때 지금 줄과 직전 줄만 다시 그린다(전체 다시 그리기 = 버벅임).
 const rowLatest=useRef({playFrom,captureWord,playing});rowLatest.current={playFrom,captureWord,playing};
 const rowSeek=useCallback((at:number)=>{const r=rowLatest.current;if(r.playing)r.playFrom(r.playing,at)},[]);
 const rowPick=useCallback((pick:RadioTextRange|'whole',at:number)=>{const r=rowLatest.current;if(r.playing)r.captureWord(r.playing,at,pick)},[]);
 const rowExplore=useCallback(()=>setFollow(false),[]);
 // 왼쪽 위는 원 없는 화살표만(대표님 11/13: × 대신 ←). 첫 화면에서도 ←로 라디오를 닫는다.
 const header=(title:string,collapse=false)=><View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={collapse?'플레이어 접기':browse==='library'?'라디오 닫기':'뒤로'} onPress={()=>back()} style={s.back}><Icon name={collapse?'chevron-down':'arrow-back'} size={26} color={c.text}/></Pressable><Text style={[s.headerTitle,{color:c.text}]}>{title}</Text>{collapse?<RadioIconButton label="재생 종료하고 닫기" icon="close" onPress={()=>void act(async()=>{await stopNow();setExpanded(false)})}/>:browse==='library'?<Pressable accessibilityRole="button" accessibilityLabel="링크로 새 라디오 만들기" onPress={()=>openCreate()} style={[s.back,{alignItems:'flex-end'}]}><Icon name="add" size={30} color={c.primary}/></Pressable>:<View style={s.headerSpace}/>}</View>;
 // 문장이 바뀔 때마다 loading이 잠깐 켜진다. 재생 화면에서 이 글을 띄우면 대본 전체가 밀렸다 돌아와 버벅여 보여서, 목록 화면에서만 보여 준다.
 const notice=(withLoading:boolean)=><>{!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.</Notice>:null}{withLoading&&loading?<Copy muted>불러오는 중이에요.</Copy>:null}{error||playbackError?<Notice tone="warning">{error||playbackError}</Notice>:null}</>;
 const mini=playing&&radio.status!=='idle'?<View style={[s.mini,{backgroundColor:c.card,borderColor:c.border}]}>
  <RadioCover id={coverOf(playing)} label={playing.title} size="mini"/><Pressable accessibilityRole="button" accessibilityLabel="전체 플레이어 열기" onPress={()=>setExpanded(true)} style={s.miniTitle}><Text numberOfLines={1} style={{color:c.text,fontSize:14,fontWeight:'700'}}>{playing.title}</Text><Copy muted size={12}>{loading?'불러오는 중':radio.status==='playing'?'재생 중':'일시정지'} · {radio.index+1}/{playing.sentences.length}{playing.unit??'문장'}</Copy></Pressable>
  <RadioIconButton label={radio.status==='playing'?'미니 일시정지':'미니 이어 듣기'} icon={radio.status==='playing'?'pause':'play'} disabled={busy||radio.status!=='playing'&&!canStart} onPress={toggle}/>
  <RadioIconButton label="미니 플레이어 종료" icon="close" disabled={busy} onPress={()=>void act(stopNow)}/>
 </View>:undefined;
 if(!programs.length)return <Page title="긴 라디오" right={<Link label="닫기" onPress={onClose}/>}><Notice tone="info">아직 들을 이야기가 없어요.</Notice></Page>;
 if(browse==='create')return <LinkRadioCreate key={editId??'new'} editId={editId} onClose={()=>{setBrowse(editId?'program':'library');setEditId(undefined)}} onListen={id=>{const p=programsNow.current.find(x=>x.id===id);setEditId(undefined);if(p){setSelectedId(p.id);setCollectionId(collectionOf(p));setBrowse('episode');start(p)}else setBrowse('library')}}/>;
 if(!expanded||!playing){
  const title=browse==='library'?'긴 라디오':browse==='program'?'프로그램 소개':'회차 상세';
  return <Page title={title} showHeader={false} footer={mini}>
   {browse==='library'?<LibraryView programs={programs} collections={collections} progress={progress} isPlaying={isPlaying} notice={notice(true)} onClose={onClose} onCreate={()=>openCreate()} onOpenEpisode={choose} onOpenProgram={id=>{setCollectionId(id);setBrowse('program')}} onPlay={play}/>
   :browse==='program'&&collection?<ProgramView collection={collection} progress={progress} isPlaying={isPlaying} onBack={()=>back()} onPlay={play} onOpenEpisode={choose}
    before={<>{notice(true)}{collection.link?<Action secondary icon="add" label="링크로 새 라디오 만들기" onPress={()=>openCreate()}/>:null}
     {link.episodes.filter(e=>e.status!=='ready'&&(collection.id==='n2'||collection.link)&&e.program===collection.id).map(e=><View key={e.id} style={[s.episode,{borderColor:c.border}]}>
      <Copy muted size={12}>{link.progress[e.id]&&!link.progress[e.id].error?`만드는 중 · ${link.progress[e.id].done} / ${link.progress[e.id].total}`:'편집 중'}</Copy>
      <Text lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{e.title}</Text>
      <View style={s.between}><Action compact secondary label="이어서 만들기" onPress={()=>openCreate(e.id)}/><Link muted label="지우기" onPress={()=>void deleteLinkEpisode(e.id)}/></View>
     </View>)}</>}
    empty={<Copy muted>아직 없어요. 위의 링크로 새 라디오 만들기로 영상 링크를 붙여 만들어요.</Copy>}/>
   :selected?<EpisodeDetailView program={selected} programName={collections.find(item=>item.episodes.includes(selected))?.title??'긴 라디오'} progress={progress} playing={isPlaying(selected.id)} onBack={()=>back()} onPlay={()=>play(selected)} notice={notice(true)}>
    <LongRadioWordPrep program={selected}/>
    {selected.link?confirmDelete?<View style={s.between}><Copy muted>이 회차와 음성을 지울까요?</Copy><Link label="지우기" onPress={()=>{void deleteLinkEpisode(selected.id);setConfirmDelete(false);setBrowse('program')}}/></View>:<Link muted label="이 회차 지우기" onPress={()=>setConfirmDelete(true)}/>:null}
   </EpisodeDetailView>:null}
  </Page>;
 }
 const unit=playing.unit??'문장',index=Math.max(0,Math.min(radio.index,playing.sentences.length-1)),total=playing.sentences.length;
 const controls=<View style={s.transport}>
  <View accessibilityRole="progressbar" accessibilityLabel="재생 구간 진행" accessibilityValue={{min:0,max:total,now:index+1,text:`${index+1} / ${total}${unit}`}} style={[s.progress,{backgroundColor:c.border}]}><View style={{height:3,width:`${total?(index+1)/total*100:0}%`,backgroundColor:c.primary}}/></View>
  <View style={s.between}><Copy muted size={12}>{index+1} / {total}{unit}</Copy><Copy muted size={12}>{playing.durationSeconds?`전체 약 ${Math.round(playing.durationSeconds/60)}분`:''}</Copy></View>
  <View style={s.controls}>
   <RadioRatePicker rate={radio.rate} disabled={busy} onChange={rate=>void act(()=>setLongRate(rate))}/>
   <RadioIconButton label={`이전 ${unit}`} icon="play-skip-back" disabled={!canStart||busy||index===0} onPress={()=>seek(index-1)}/>
   <RadioIconButton label={radio.status==='playing'?'일시정지':'이어 듣기'} icon={radio.status==='playing'?'pause':'play'} primary size={64} disabled={busy||radio.status!=='playing'&&!canStart} onPress={toggle}/>
   <RadioIconButton label={`다음 ${unit}`} icon="play-skip-forward" disabled={!canStart||busy||index>=total-1} onPress={()=>seek(index+1)}/>
   <RadioIconButton label={view==='transcript'?'재생 화면 열기':'대본 열기'} icon="document-text-outline" onPress={()=>setView(view==='transcript'?'listen':'transcript')}/>
   <RadioViewSettings showKo={showKo} onKo={setShowKo} showReading={showReading} onReading={playing.sentences.some(line=>line.reading)?setShowReading:undefined} large={view==='large'} onLarge={on=>{setLargePinned(null);setView(on?'large':'transcript')}}/>
  </View>
 </View>;
 const top=<>{header('긴 라디오',true)}{notice(false)}{radio.stalled?<Notice tone="warning">소리가 끊겨서 멈췄어요. 이어 듣기를 눌러 주세요.</Notice>:null}{radio.keepFailed?<Notice tone="warning">화면을 끄면 소리가 끊길 수 있어요. 화면을 켜 둔 채 들어 주세요.</Notice>:null}</>;
 const tabs=<View style={[s.tabs,{borderColor:c.border}]}>{(['listen','transcript'] as const).map(mode=><Pressable key={mode} accessibilityRole="tab" accessibilityState={{selected:view===mode}} onPress={()=>setView(mode)} style={[s.tab,view===mode?{borderBottomWidth:3,borderColor:c.primary}:null]}><Text style={{color:view===mode?c.text:c.textMuted,fontSize:16,fontWeight:view===mode?'700':'400'}}>{mode==='listen'?'재생':'대본'}</Text></Pressable>)}</View>;
 const captureSheet=capture?<LongRadioWordSheet source={capture} pick={capture.pick} onClose={()=>setCapture(null)}/>:null;
 if(view==='shadow')return <Page title="따라 말하기" showHeader={false}>{captureSheet}{top}<RadioShadowing key={playing.id} program={playing} initialIndex={index} canStart={canStart} onExit={()=>setView('listen')} onOriginal={parentIndex=>{seek(parentIndex);setView('transcript')}}/></Page>;
 if(view==='transcript')return <Page title="대본" showHeader={false} scrollable={false} footer={controls}>
  {captureSheet}{top}{tabs}
  <Copy muted size={13}>길게 눌러 끌면 단어를 골라요.</Copy>
  <FlatList ref={transcript} data={playing.sentences} scrollEnabled={!selecting} keyExtractor={line=>String(line.id)} onScrollBeginDrag={()=>setFollow(false)} onScrollToIndexFailed={()=>setFollow(false)} contentContainerStyle={s.transcript} renderItem={({item,index:at})=><LongRadioTranscriptRow sentence={item} index={at} unit={unit} current={at===index} canSeek={canStart&&!busy} showKo={showKo} showReading={showReading} onExplore={rowExplore} onSeek={rowSeek} onSelecting={setSelecting} onPick={rowPick}/>}/>
  {!follow?<Action compact secondary label={`지금 ${unit}으로`} onPress={()=>{setFollow(true);transcript.current?.scrollToIndex({index,animated:false,viewPosition:.15})}}/>:null}
 </Page>;
 if(view==='large'){
  const showing=largePinned??index,line=playing.sentences[showing];
  return <Page title="큰 글자" showHeader={false} footer={controls}>{captureSheet}{top}
   <View onTouchStart={()=>setLargePinned(showing)}><Text selectable accessibilityLabel={largePinned===null?`지금 ${unit}`:`살펴보는 ${unit}`} style={[s.largeText,{color:c.text}]}>{line?.ja}</Text></View>
   {showKo&&line?.ko?<Copy muted>{line.ko}</Copy>:null}<Action compact secondary label="이 원문에서 단어 저장" onPress={()=>captureWord(playing,showing)}/>{largePinned!==null?<Action compact secondary label={`지금 ${unit}으로`} onPress={()=>setLargePinned(null)}/>:null}
  </Page>;
 }
 return <Page title="전체 플레이어" showHeader={false} footer={controls}>{captureSheet}{top}<RadioCover id={coverOf(playing)} label={playing.title} badge={playing.id.toUpperCase()}/><Copy muted>루틴 친구들 · 일본어 듣기</Copy><Text lineBreakStrategyIOS="hangul-word" style={[s.heroTitle,{color:c.text}]}>{playing.title}</Text><Copy muted>{loading?'불러오는 중':radio.status==='playing'?'재생 중':'일시정지'} · {unit} {index+1} / {total}</Copy>
  <Pressable accessibilityRole="button" accessibilityLabel="따라 말하기 열기" onPress={()=>{void act(async()=>{await pauseLongRadio();setView('shadow')})}} style={[s.shadowEntry,{borderColor:c.border}]}><Text style={{color:c.primary,fontSize:16}}>따라 말하기</Text><Icon name="mic-outline" size={23} color={c.primary}/></Pressable>
  {tabs}
 </Page>;
}
const s=StyleSheet.create({
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingVertical:6},back:{width:48,minHeight:48,justifyContent:'center',alignItems:'flex-start'},headerTitle:{fontSize:16,fontWeight:'700'},headerSpace:{width:48},heroTitle:{fontSize:28,lineHeight:35,fontWeight:'800',letterSpacing:-.8},section:{fontSize:22,fontWeight:'700',marginTop:20},title:{fontSize:19,lineHeight:27,fontWeight:'700'},collection:{paddingVertical:20,gap:8,borderBottomWidth:StyleSheet.hairlineWidth},episode:{paddingVertical:20,gap:8,borderBottomWidth:StyleSheet.hairlineWidth},episodeTitle:{minHeight:44,justifyContent:'center'},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},inline:{flexDirection:'row',alignItems:'center',gap:8},mini:{flexDirection:'row',alignItems:'center',gap:8,padding:8,borderWidth:1,borderRadius:18},miniTitle:{flex:1,minWidth:0,minHeight:46,justifyContent:'center',gap:3},word:{paddingVertical:14,borderBottomWidth:StyleSheet.hairlineWidth,gap:5},transport:{gap:9},progress:{height:3,borderRadius:2,overflow:'hidden'},controls:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5},tabs:{flexDirection:'row',gap:24,borderBottomWidth:1,marginTop:12},tab:{minHeight:48,paddingHorizontal:6,justifyContent:'center'},transcript:{gap:12,paddingVertical:12,paddingBottom:24},largeText:{fontSize:28,lineHeight:44,fontWeight:'700',paddingVertical:24},rowHead:{flexDirection:'row',alignItems:'center',gap:14},rowText:{flex:1,minWidth:0,gap:4},shadowEntry:{marginTop:12,borderWidth:1,borderRadius:12,paddingHorizontal:12,minHeight:52,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
});
