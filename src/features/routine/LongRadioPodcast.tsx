import React,{useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {BackHandler,FlatList,StyleSheet,Text,View} from 'react-native';
import {longRadioPrograms,type LongProgram} from '../../lib/longRadio';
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
import {collectionOf,radioCollections} from './radioPodcast';
import {linkEpisodeProgram} from '../../lib/linkRadio';
import {deleteLinkEpisode,useLinkRadio} from '../../lib/linkRadioStore';
import {LinkRadioCreate} from './LinkRadioCreate';
import {RadioShadowing} from './RadioShadowing';
import {useTrailView} from './useTrailView';
import {flushRadioProgress,markRadioFinished,recordRadioPosition,useRadioProgress} from './radio/radioProgressStore';
import {setRadioAutoNext,useRadioSettings} from './radio/radioSettingsStore';
import {episodeProgress,nextInQueue,resumeIndex} from './radio/radioPodcastModel';
import {LibraryView} from './radio/LibraryView';
import {ProgramView} from './radio/ProgramView';
import {EpisodeDetailView} from './radio/EpisodeDetailView';
import {FullPlayer,Handle,PlayerDock,PlayerShell,type DockView} from './radio/FullPlayer';
import {GlassButton} from './radio/GlassButton';
import {measureAnchor,type Anchor} from './radio/GlassPopover';
import {MiniPlayer} from './radio/MiniPlayer';
import {PlayerMenu,type PlayerMenuActions} from './radio/PlayerMenu';
import {QueueView} from './radio/QueueView';
import {sleepAllowsNext,SLEEP_OFF,useSleepTimer} from './radio/SleepTimer';
import {Action,Copy,Link,Notice,Page} from './ui';

type Browse='library'|'program'|'episode'|'create';
type PlayerView='listen'|'queue'|'transcript'|'shadow';
const resolver=LONG_RADIO_FAKE?fakeLongResolver:realLongResolver;
type Heard={id:string;index:number;total:number};
const FOCUS_BUSY='공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.';
/** 집중 중에 알약을 눌렀을 때 바로 보이는 안내(흐린 알약을 눌러도 조용히 아무 일 없지 않게). */
const FOCUS_TAP='지금은 들을 수 없어요. 집중이 끝나면 다시 눌러 주세요.';
type MenuState={program:LongProgram;anchor:Anchor;inPlayer:boolean}|null;

/** All surfaces share the existing singleton. Navigation changes never start, seek or clone audio. */
export function LongRadioPodcast({onClose}:{onClose:()=>void}){
 const {colors:c}=useTheme(),{data}=useRoutine(),radio=useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
 const loading='loading' in radio&&radio.loading===true;
 const playbackError='error' in radio&&typeof radio.error==='string'?radio.error:'';
 const endReason='endReason' in radio?radio.endReason:null;
 const link=useLinkRadio(),{autoNext}=useRadioSettings();
 // 기본 회차 + 다 만든 링크 라디오 회차. 만드는 중인 회차는 프로그램 화면에 "이어서 만들기"로만 보인다.
 const programs=useMemo(()=>[...longRadioPrograms(),...link.episodes.filter(e=>e.status==='ready').map(linkEpisodeProgram)],[link.episodes]),collections=useMemo(()=>radioCollections(programs,link.programs),[programs,link.programs]),canStart=radioCanStart(data);
 const [editId,setEditId]=useState<string|undefined>(),[confirmDelete,setConfirmDelete]=useState(false);
 const active=radio.status==='idle'?undefined:programs.find(p=>p.sentences.some(s=>s.audio&&s.audio===radio.sentence?.audio));
 const [browse,setBrowse]=useState<Browse>('library'),[collectionId,setCollectionId]=useState(collections[0]?.id),[selectedId,setSelectedId]=useState(programs[0]?.id);
 const [expanded,setExpanded]=useState(()=>radio.status!=='idle'),[view,setView]=useState<PlayerView>('listen'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [capture,setCapture]=useState<(RadioWordSource&{pick?:RadioTextRange|'whole'})|null>(null),[selecting,setSelecting]=useState(false),[showKo,setShowKo]=useState(false),[showReading,setShowReading]=useState(false),[follow,setFollow]=useState(true);
 const [menu,setMenu]=useState<MenuState>(null);
 // 자동 다음 회차로 넘어가는 동안(앞 회차가 끝나 잠깐 idle) 전체 플레이어를 닫지 않는다.
 const [handoff,setHandoff]=useState<string|null>(null),handoffNow=useRef<string|null>(null);
 const selected=programs.find(p=>p.id===selectedId)??programs[0],playing=active??(radio.status!=='idle'||handoff?selected:undefined),collection=collections.find(item=>item.id===collectionId)??collections[0];
 const transcript=useRef<FlatList>(null),command=useRef(false),mounted=useRef(true);
 const playerOpen=expanded&&!!playing;
 useTrailView(playerOpen?{listen:'재생',queue:'계속 재생',transcript:'대본',shadow:'따라 말하기'}[view]:browse==='create'?null:{library:'목록',program:'프로그램 소개',episode:'회차 상세'}[browse]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const collectionFor=(p:LongProgram)=>collections.find(item=>item.episodes.some(e=>e.id===p.id));
 const programName=(p:LongProgram)=>collectionFor(p)?.title??'긴 라디오';
 const programsNow=useRef(programs);programsNow.current=programs;
 const collectionsNow=useRef(collections);collectionsNow.current=collections;
 // 잠자기: 다 되면 멈춘다(이어 들을 수 있게 정지 대신 일시정지). 소리가 나는 동안 상태가 바뀔 때마다 시각을 비교한다.
 const [sleep,setSleep]=useSleepTimer(()=>{if(longRadioState().status==='playing')void pauseLongRadio()},radio,radio.status!=='idle');
 const latest=useRef({autoNext,canStart,sleep});latest.current={autoNext,canStart,sleep};

 const act=async(fn:()=>Promise<void>)=>{if(command.current)return;command.current=true;setBusy(true);setError('');try{await fn()}catch{if(mounted.current)setError('재생을 바꾸지 못했어요. 다시 시도해 주세요.')}finally{command.current=false;if(mounted.current)setBusy(false)}};
 const progress=useRadioProgress(),progressNow=useRef(progress);progressNow.current=progress;
 /** 회차가 끝까지 재생됐을 때: 잠자기 "회차 끝"이면 멈추고, 아니면 자동 다음 회차(켜져 있을 때) — 같은 프로그램의 다음 회차. */
 const episodeEnded=(id:string)=>{
  const now=latest.current;
  if(!sleepAllowsNext(now.sleep)){setSleep(SLEEP_OFF);return}
  if(!now.autoNext||!now.canStart)return;
  const col=collectionsNow.current.find(item=>item.episodes.some(e=>e.id===id)),next=col?nextInQueue(col,id)[0]:undefined;
  if(!next)return;
  handoffNow.current=next.id;setHandoff(next.id);setSelectedId(next.id);
  void act(async()=>{await startLongRadio(next.sentences,resolver,resumeIndex(next,progressNow.current))}).finally(()=>{handoffNow.current=null;if(mounted.current)setHandoff(null)});
 };
 // 들은 기록: 문장 자리가 바뀔 때마다 pos·furthest를 적고(저장은 약 2초 모아서), 멈춤·닫기·나갈 때는 바로 저장.
 // 다 들음은 플레이어가 끝까지 재생했다고 알릴 때(endReason 'finished')만. ✕·메뉴 닫기·공부 타이머 정지·오류·멈춤 감시는 다 들음이 아니다.
 const heard=useRef<Heard|null>(null),stopping=useRef(false);
 useEffect(()=>{
  const prev=heard.current;
  if(radio.status!=='idle'){
   if(!active)return;
   recordRadioPosition(active.id,radio.index,active.sentences.length);
   heard.current={id:active.id,index:radio.index,total:active.sentences.length};stopping.current=false;
   if(radio.status==='paused')void flushRadioProgress();
   return;
  }
  const finished=!!prev&&!stopping.current&&endReason==='finished';
  heard.current=null;stopping.current=false;
  if(finished&&prev){markRadioFinished(prev.id,prev.total);episodeEnded(prev.id)}else if(prev)void flushRadioProgress();
 },[radio.status,radio.index,active?.id,endReason]);
 useEffect(()=>()=>{void flushRadioProgress()},[]);
 const stopNow=async()=>{stopping.current=true;await stopLongRadio()};
 useEffect(()=>{if(radio.status==='idle'&&!handoffNow.current){setExpanded(false);setView('listen');setCapture(null)}},[radio.status]);
 useEffect(()=>{if(view==='transcript'&&expanded&&follow&&radio.index>=0&&playing)transcript.current?.scrollToIndex({index:Math.min(radio.index,playing.sentences.length-1),animated:false,viewPosition:.15})},[radio.index,view,expanded,follow,playing]);
 const back=()=>{if(capture){setCapture(null);return true}if(expanded){setExpanded(false);return true}if(browse==='create'){setBrowse('library');return true}if(browse==='episode'){setBrowse('program');return true}if(browse==='program'){setBrowse('library');return true}onClose();return true};
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',back);return()=>sub.remove()},[expanded,browse,capture,onClose]);
 const start=(program:LongProgram,transcriptFirst=false)=>{if(!canStart){setError(FOCUS_TAP);return}void act(async()=>{
  if(active?.id===program.id){if(radio.status==='paused')await resumeLongRadio()}
  else{await stopRadio();await startLongRadio(program.sentences,resolver,resumeIndex(program,progressNow.current))}
  if(mounted.current){setSelectedId(program.id);setView(transcriptFirst?'transcript':'listen');setShowKo(false);setShowReading(false);setFollow(true);setExpanded(true)}
 })};
 const toggle=()=>void act(async()=>{if(radio.status==='playing')await pauseLongRadio();else if(canStart)await resumeLongRadio()});
 const isPlaying=(id:string)=>active?.id===id&&radio.status==='playing';
 /** 알약: 바로 재생(듣던 자리부터), 이 회차가 소리 나는 중이면 멈춤. 화면은 그대로 두고 미니 플레이어로 보인다. 집중 중이면 안내만. */
 const play=(program:LongProgram)=>{if(isPlaying(program.id)){toggle();return}if(!canStart){setError(FOCUS_TAP);return}void act(async()=>{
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
 const openProgram=(program:LongProgram)=>{setCollectionId(collectionFor(program)?.id??collectionOf(program));setBrowse('program')};
 const openCreate=(id?:string)=>{setEditId(id);setBrowse('create')};
 const captureWord=(program:LongProgram,index:number,pick?:RadioTextRange|'whole')=>{setFollow(false);setCapture({program,index,pick})};
 const openShadow=()=>void act(async()=>{await pauseLongRadio();setView('shadow')});
 const closePlayer=()=>void act(async()=>{await stopNow();setExpanded(false)});
 // 대본 줄에는 늘 같은 함수를 넘긴다. 그래야 문장이 바뀔 때 지금 줄과 직전 줄만 다시 그린다(전체 다시 그리기 = 버벅임).
 const rowLatest=useRef({playFrom,captureWord,playing});rowLatest.current={playFrom,captureWord,playing};
 const rowSeek=useCallback((at:number)=>{const r=rowLatest.current;if(r.playing)r.playFrom(r.playing,at)},[]);
 const rowPick=useCallback((pick:RadioTextRange|'whole',at:number)=>{const r=rowLatest.current;if(r.playing)r.captureWord(r.playing,at,pick)},[]);
 const rowExplore=useCallback(()=>setFollow(false),[]);
 // 문장이 바뀔 때마다 loading이 잠깐 켜진다. 재생 화면에서 이 글을 띄우면 대본 전체가 밀렸다 돌아와 버벅여 보여서, 목록 화면에서만 보여 준다.
 const shownError=error||playbackError;
 const notice=(withLoading:boolean)=><>{!canStart?<Notice tone="warning">{FOCUS_BUSY}</Notice>:null}{withLoading&&loading?<Copy muted>불러오는 중이에요.</Copy>:null}{shownError?<Notice tone="warning">{shownError}</Notice>:null}</>;

 /** ⋯ 메뉴: 플레이어에서는 전부, 목록·상세에서는 그 회차에 맞는 항목만. */
 const menuActions=(m:NonNullable<MenuState>):PlayerMenuActions=>{
  const p=m.program,done=episodeProgress(p,progress).state==='done',here=!m.inPlayer&&browse==='episode'&&selected?.id===p.id,onProgram=!m.inPlayer&&browse==='program'&&collectionFor(p)?.id===collection?.id;
  const leave=(fn:()=>void)=>()=>{setExpanded(false);fn()};
  const base:PlayerMenuActions={
   onMarkDone:done?undefined:()=>markRadioFinished(p.id,p.sentences.length),
   onOpenEpisode:here?undefined:leave(()=>choose(p)),
   onOpenProgram:onProgram?undefined:leave(()=>openProgram(p)),
   onWordPrep:here?undefined:leave(()=>choose(p)),
   onClosePlayer:active?.id===p.id?closePlayer:undefined,
  };
  if(!m.inPlayer||!playing)return {...base,onTranscript:()=>start(p,true)};
  const at=Math.max(0,Math.min(radio.index,p.sentences.length-1));
  return {...base,onSaveWord:()=>captureWord(p,at),onShadow:openShadow,onTranscript:()=>setView('transcript')};
 };
 const menuEl=menu?<PlayerMenu open onClose={()=>setMenu(null)} anchor={menu.anchor} title={menu.program.title} actions={menuActions(menu)} autoNext={autoNext} onAutoNext={on=>void setRadioAutoNext(on)}/>:null;
 const openMenu=(program:LongProgram,anchor:Anchor,inPlayer=false)=>setMenu({program,anchor,inPlayer});

 const mini=playing&&radio.status!=='idle'?<MiniPlayer program={playing} programName={programName(playing)} index={radio.index} playing={radio.status==='playing'} loading={loading} busy={busy} canStart={canStart}
  onOpen={()=>setExpanded(true)} onToggle={toggle} onClose={()=>void act(stopNow)}/>:undefined;
 if(!programs.length)return <Page title="긴 라디오" right={<Link label="닫기" onPress={onClose}/>}><Notice tone="info">아직 들을 이야기가 없어요.</Notice></Page>;
 if(browse==='create')return <LinkRadioCreate key={editId??'new'} editId={editId} onClose={()=>{setBrowse(editId?'program':'library');setEditId(undefined)}} onListen={id=>{const p=programsNow.current.find(x=>x.id===id);setEditId(undefined);if(p){setSelectedId(p.id);setCollectionId(collectionOf(p));setBrowse('episode');start(p)}else setBrowse('library')}}/>;
 if(!expanded||!playing){
  const title=browse==='library'?'긴 라디오':browse==='program'?'프로그램 소개':'회차 상세';
  return <Page title={title} showHeader={false} footer={mini} floatingFooter>
   {menuEl}
   {browse==='library'?<LibraryView programs={programs} collections={collections} progress={progress} isPlaying={isPlaying} disabled={!canStart} notice={notice(true)} onClose={onClose} onCreate={()=>openCreate()} onOpenEpisode={choose} onOpenProgram={id=>{setCollectionId(id);setBrowse('program')}} onPlay={play} onMore={(p,a)=>openMenu(p,a)}/>
   :browse==='program'&&collection?<ProgramView collection={collection} progress={progress} isPlaying={isPlaying} disabled={!canStart} onBack={()=>back()} onPlay={play} onOpenEpisode={choose} onMore={(p,a)=>openMenu(p,a)}
    before={<>{notice(true)}{collection.link?<Action secondary icon="add" label="링크로 새 라디오 만들기" onPress={()=>openCreate()}/>:null}
     {link.episodes.filter(e=>e.status!=='ready'&&(collection.id==='n2'||collection.link)&&e.program===collection.id).map(e=><View key={e.id} style={[s.episode,{borderColor:c.border}]}>
      <Copy muted size={12}>{link.progress[e.id]&&!link.progress[e.id].error?`만드는 중 · ${link.progress[e.id].done} / ${link.progress[e.id].total}`:'편집 중'}</Copy>
      <Text lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{e.title}</Text>
      <View style={s.between}><Action compact secondary label="이어서 만들기" onPress={()=>openCreate(e.id)}/><Link muted label="지우기" onPress={()=>void deleteLinkEpisode(e.id)}/></View>
     </View>)}</>}
    empty={<Copy muted>아직 없어요. 위의 링크로 새 라디오 만들기로 영상 링크를 붙여 만들어요.</Copy>}/>
   :selected?<EpisodeDetailView program={selected} programName={programName(selected)} progress={progress} playing={isPlaying(selected.id)} disabled={!canStart} onBack={()=>back()} onPlay={()=>play(selected)} onMore={a=>openMenu(selected,a)} notice={notice(true)}>
    <LongRadioWordPrep program={selected}/>
    {selected.link?confirmDelete?<View style={s.between}><Copy muted>이 회차와 음성을 지울까요?</Copy><Link label="지우기" onPress={()=>{void deleteLinkEpisode(selected.id);setConfirmDelete(false);setBrowse('program')}}/></View>:<Link muted label="이 회차 지우기" onPress={()=>setConfirmDelete(true)}/>:null}
   </EpisodeDetailView>:null}
  </Page>;
 }
 const unit=playing.unit??'문장',index=Math.max(0,Math.min(radio.index,playing.sentences.length-1));
 const hasReading=playing.sentences.some(line=>line.reading);
 const dock=(dockView:DockView)=><PlayerDock program={playing} index={index} playing={radio.status==='playing'} rate={radio.rate} busy={busy} canStart={canStart} view={dockView} sleep={sleep} onSleep={setSleep}
  showKo={showKo} onKo={setShowKo} showReading={showReading} onReading={hasReading?setShowReading:undefined}
  onToggle={toggle} onSeek={seek} onRate={rate=>void act(()=>setLongRate(rate))}
  onTranscript={()=>setView(view==='transcript'?'listen':'transcript')} onShadow={openShadow} onQueue={()=>setView(view==='queue'?'listen':'queue')}/>;
 const notices=<>{notice(false)}{radio.stalled?<Notice tone="warning">소리가 끊겨서 멈췄어요. 이어 듣기를 눌러 주세요.</Notice>:null}{radio.keepFailed?<Notice tone="warning">화면을 끄면 소리가 끊길 수 있어요. 화면을 켜 둔 채 들어 주세요.</Notice>:null}</>;
 const captureSheet=capture?<LongRadioWordSheet source={capture} pick={capture.pick} onClose={()=>setCapture(null)}/>:null;
 const collapse=()=>setExpanded(false);
 if(view==='shadow')return <Page title="따라 말하기" showHeader={false}>{captureSheet}{menuEl}
  <View style={s.shadowTop}><GlassButton icon="chevron-down" label="플레이어 접기" onPress={collapse}/><GlassButton icon="close" label="따라 말하기 닫기" onPress={()=>setView('listen')}/></View>
  {notices}
  <RadioShadowing key={playing.id} program={playing} initialIndex={index} canStart={canStart} onExit={()=>setView('listen')} onOriginal={parentIndex=>{seek(parentIndex);setView('transcript')}}/></Page>;
 if(view==='transcript')return <PlayerShell program={playing}>
  {captureSheet}{menuEl}
  <Handle onCollapse={collapse}/>
  <TranscriptBar program={playing} programName={programName(playing)} onMenu={a=>openMenu(playing,a,true)}/>
  {notices}
  <Copy muted size={13}>길게 눌러 끌면 단어를 골라요.</Copy>
  <FlatList ref={transcript} style={s.list} data={playing.sentences} scrollEnabled={!selecting} keyExtractor={line=>String(line.id)} onScrollBeginDrag={()=>setFollow(false)} onScrollToIndexFailed={()=>setFollow(false)} contentContainerStyle={s.transcript} renderItem={({item,index:at})=><LongRadioTranscriptRow sentence={item} index={at} unit={unit} current={at===index} canSeek={canStart&&!busy} showKo={showKo} showReading={showReading} onExplore={rowExplore} onSeek={rowSeek} onSelecting={setSelecting} onPick={rowPick}/>}/>
  {!follow?<Action compact secondary label={`지금 ${unit}으로`} onPress={()=>{setFollow(true);transcript.current?.scrollToIndex({index,animated:false,viewPosition:.15})}}/>:null}
  {dock('transcript')}
 </PlayerShell>;
 const col=collectionFor(playing);
 const queue=view==='queue'?<QueueView current={playing} programName={programName(playing)} queue={col?nextInQueue(col,playing.id):[]} autoNext={autoNext} onPlay={p=>start(p)} onMenu={a=>openMenu(playing,a,true)} onBack={()=>setView('listen')}/>:undefined;
 return <>{captureSheet}{menuEl}<FullPlayer program={playing} programName={programName(playing)} onCollapse={collapse} onMenu={a=>openMenu(playing,a,true)} notices={notices} queue={queue} dock={dock(view==='queue'?'queue':'listen')}/></>;
}

/** 대본 위 줄: 회차 제목 · 프로그램 · ⋯ (7번 글래스 카드는 Task 4). */
function TranscriptBar({program,programName,onMenu}:{program:LongProgram;programName:string;onMenu:(a:Anchor)=>void}){
 const ref=useRef<View>(null);
 return <View style={s.bar}>
  <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={s.barTitle}>{program.title}</Text><Text numberOfLines={1} style={s.barSub}>{programName}</Text></View>
  <View ref={ref} collapsable={false}><GlassButton dark icon="ellipsis-horizontal" label="플레이어 메뉴" onPress={()=>measureAnchor(ref,onMenu)}/></View>
 </View>;
}
const s=StyleSheet.create({
 title:{fontSize:19,lineHeight:27,fontWeight:'700'},episode:{paddingVertical:20,gap:8,borderBottomWidth:StyleSheet.hairlineWidth},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
 transcript:{gap:12,paddingVertical:12,paddingBottom:24},list:{flex:1},
 bar:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:6},barTitle:{color:'#FFFFFF',fontSize:16,fontWeight:'700'},barSub:{color:'rgba(235,235,245,0.6)',fontSize:13},
 shadowTop:{flexDirection:'row',justifyContent:'space-between',paddingVertical:4},
});
