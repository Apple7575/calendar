import React,{useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Animated,BackHandler,StyleSheet,Text,View} from 'react-native';
import {longRadioPrograms,type LongProgram} from '../../lib/longRadio';
import {radioCanStart} from '../../lib/commuteRadio';
import {stopRadio} from '../../lib/commuteRadioPlayer';
import {LONG_RADIO_FAKE} from '../../lib/longRadio';
import {fakeLongResolver,longRadioState,pauseLongRadio,previousLongRadio,realLongResolver,resumeLongRadio,seekLongRadio,setLongRate,startLongRadio,subscribeLongRadio} from '../../lib/longRadioPlayer';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {LongRadioWordSheet} from './LongRadioWordSheet';
import {LongRadioWordPrep} from './LongRadioWordPrep';
import type {RadioTextRange} from './LongRadioTranscriptRow';
import type {RadioWordSource} from './longRadioWordCapture';
import {collectionOf,radioCollections} from './radioPodcast';
import {linkEpisodeProgram,type LinkCreateLang} from '../../lib/linkRadio';
import {deleteLinkEpisode,useLinkRadio} from '../../lib/linkRadioStore';
import {LinkRadioCreate} from './LinkRadioCreate';
import {bundledKoEpisodes,koBundledProgram,koEpisodeProgram} from '../../lib/koRadio';
import {cleanupKoRadio,deleteKoEpisode,useKoRadio} from '../../lib/koRadioStore';
import {KoEpisodeExtras,KoLibrarySection,KoProgramBefore,KoStorageView} from './KoRadioPanels';
import {FeatureBoundary} from './FeatureBoundary';
import {RadioShadowing} from './RadioShadowing';
import {useTrailView} from './useTrailView';
import {flushRadioProgress,markRadioFinished,useRadioProgress} from './radio/radioProgressStore';
import {setRadioAutoNext,setRadioRepeat,useRadioSettings} from './radio/radioSettingsStore';
import {episodeProgress,queueAfter,resumeIndex} from './radio/radioPodcastModel';
import {useStartLoading} from './radio/radioLoading';
import {setRadioSessionCanStart,setRadioSessionCatalog,setRadioSleep,stopRadioSession,useRadioSession} from './radio/radioSession';
import {LibraryView} from './radio/LibraryView';
import {ProgramView} from './radio/ProgramView';
import {EpisodeDetailView} from './radio/EpisodeDetailView';
import {FullPlayer,Handle,MinimizeSheet,PlayerDock,PlayerShell,SheetDragContext,useMinimizeGesture,type DockView} from './radio/FullPlayer';
import type {Anchor} from './radio/GlassPopover';
import {MiniPlayer} from './radio/MiniPlayer';
import {PillButton} from './radio/PillButton';
import {PlayerMenu,type PlayerMenuActions} from './radio/PlayerMenu';
import {QueueView} from './radio/QueueView';
import {LyricsTranscript,TranscriptCard} from './radio/LyricsTranscript';
import {Copy,Link,Notice,Page} from './ui';

type Browse='library'|'program'|'episode'|'create'|'ko-storage';
/** 앱에 든 한국어 라디오 회차(다른 팀원이 assets/radio/ko-*에 넣는다). */
let bundledPrograms:LongProgram[]|undefined;
const koBundledPrograms=()=>bundledPrograms??=bundledKoEpisodes().map(koBundledProgram);
type PlayerView='listen'|'queue'|'transcript'|'shadow';
const resolver=LONG_RADIO_FAKE?fakeLongResolver:realLongResolver;
const FOCUS_BUSY='공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.';
/** 집중 중에 알약을 눌렀을 때 바로 보이는 안내(흐린 알약을 눌러도 조용히 아무 일 없지 않게). */
const FOCUS_TAP='지금은 들을 수 없어요. 집중이 끝나면 다시 눌러 주세요.';
type MenuState={program:LongProgram;anchor:Anchor;inPlayer:boolean}|null;

/** All surfaces share the existing singleton. Navigation changes never start, seek or clone audio. */
export function LongRadioPodcast({onClose}:{onClose:()=>void}){
 const {colors:c}=useTheme(),{data}=useRoutine(),radio=useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
 // 회차를 막 시작해 400ms 넘게 불러올 때만. 문장 사이 넘어가기의 짧은 loading은 보이지 않는다(#RRUWM).
 const loading=useStartLoading(radio);
 const playbackError='error' in radio&&typeof radio.error==='string'?radio.error:'';
 const link=useLinkRadio(),ko=useKoRadio(),{autoNext,repeat}=useRadioSettings();
 const [bundledReady,setBundledReady]=useState(()=>!!bundledPrograms||radio.status!=='idle');
 useEffect(()=>{
  if(bundledReady)return;
  // Give the library a frame before evaluating every bundled audio reference.
  let loadFrame=0;
  const paintFrame=requestAnimationFrame(()=>{loadFrame=requestAnimationFrame(()=>setBundledReady(true))});
  return ()=>{cancelAnimationFrame(paintFrame);if(loadFrame)cancelAnimationFrame(loadFrame)};
 },[bundledReady]);
 // 기본 회차 + 다 만든 링크 라디오 회차. 만드는 중인 회차는 프로그램 화면에 "이어서 만들기"로만 보인다.
 // 한국어 라디오: 번들 회차 + 다 만든 회차. 만드는 중인 회차는 그 프로그램 화면 위에만 보인다.
 const programs=useMemo(()=>[...longRadioPrograms(),...link.episodes.filter(e=>e.status==='ready').map(linkEpisodeProgram),...(bundledReady?koBundledPrograms():[]),...ko.episodes.filter(e=>e.status==='ready').map(koEpisodeProgram)],[bundledReady,link.episodes,ko.episodes]),collections=useMemo(()=>radioCollections(programs,link.programs),[programs,link.programs]),canStart=radioCanStart(data);
 const [editId,setEditId]=useState<string|undefined>(),[createLang,setCreateLang]=useState<LinkCreateLang|undefined>(),[confirmDelete,setConfirmDelete]=useState(false);
 const active=radio.status==='idle'?undefined:programs.find(p=>p.sentences.some(s=>s.audio&&s.audio===radio.sentence?.audio));
 const [browse,setBrowse]=useState<Browse>('library'),[collectionId,setCollectionId]=useState(collections[0]?.id),[selectedId,setSelectedId]=useState(programs[0]?.id);
 const [expanded,setExpanded]=useState(()=>radio.status!=='idle'),[view,setView]=useState<PlayerView>('listen'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [capture,setCapture]=useState<(RadioWordSource&{pick?:RadioTextRange|'whole'})|null>(null),[showKo,setShowKo]=useState(false),[showReading,setShowReading]=useState(false),[follow,setFollow]=useState(true);
 const [menu,setMenu]=useState<MenuState>(null);
 // #PRVVZ: 손잡이를 끄는 동안에만 뒤에 이전 화면(목록·프로그램·회차)을 그린다. 플레이어는 바탕까지 통째로 내려간다.
 const [peek,setPeek]=useState(false),sheet=useMinimizeGesture(()=>setExpanded(false),{onStart:()=>setPeek(true),onRest:()=>setPeek(false)});
 // 들은 기록·회차 끝(다 들음, 자동 다음 회차)·잠자기는 radioSession이 화면 밖에서도 맡는다. 화면은 회차 목록과 집중 여부만 알려 준다.
 // 자동 다음 회차로 넘어가는 동안(앞 회차가 끝나 잠깐 idle) 전체 플레이어를 닫지 않는다.
 const {sleep,handoff}=useRadioSession();
 useEffect(()=>{setRadioSessionCatalog(programs,collections)},[programs,collections]);
 useEffect(()=>{setRadioSessionCanStart(canStart)},[canStart]);
 const handing=handoff?programs.find(p=>p.id===handoff):undefined;
 const selected=programs.find(p=>p.id===selectedId)??programs[0],playing=active??handing??(radio.status!=='idle'?selected:undefined),collection=collections.find(item=>item.id===collectionId)??collections[0];
 const command=useRef(false),mounted=useRef(true);
 const playerOpen=expanded&&!!playing;
 useTrailView(playerOpen?{listen:'재생',queue:'계속 재생',transcript:'대본',shadow:'따라 말하기'}[view]:browse==='create'?null:{library:'목록',program:'프로그램 소개',episode:'회차 상세','ko-storage':'한국어 라디오 저장 공간'}[browse]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const collectionFor=(p:LongProgram)=>collections.find(item=>item.episodes.some(e=>e.id===p.id));
 const programName=(p:LongProgram)=>collectionFor(p)?.title??'긴 라디오';
 const programsNow=useRef(programs);programsNow.current=programs;

 const progress=useRadioProgress(),progressNow=useRef(progress);progressNow.current=progress;
 // 한국어 라디오 자동 정리: 다 들은 지 7일 지난 회차(보관 제외)의 음성을 지운다. 화면을 열 때 한 번.
 const cleaned=useRef(false);
 useEffect(()=>{if(!ko.ready||cleaned.current||!Object.keys(progress).length)return;cleaned.current=true;void cleanupKoRadio(progress).catch(()=>{})},[ko.ready,progress]);
 const act=async(fn:()=>Promise<void>)=>{if(command.current)return;command.current=true;setBusy(true);setError('');try{await fn()}catch{if(mounted.current)setError('재생을 바꾸지 못했어요. 다시 시도해 주세요.')}finally{command.current=false;if(mounted.current)setBusy(false)}};
 useEffect(()=>()=>{void flushRadioProgress()},[]);
 const stopNow=stopRadioSession;
 useEffect(()=>{if(radio.status==='idle'&&!handoff){setExpanded(false);setView('listen');setCapture(null)}},[radio.status,handoff]);
 useEffect(()=>{if(!expanded)setPeek(false)},[expanded]);
 // 집중이 끝나면 "지금은 들을 수 없어요" 안내를 지운다.
 useEffect(()=>{if(canStart)setError(e=>e===FOCUS_TAP?'':e)},[canStart]);
 const back=()=>{if(capture){setCapture(null);return true}if(expanded){if(view==='queue'||view==='shadow'){setView('listen');return true}setExpanded(false);return true}if(browse==='create'||browse==='ko-storage'){setBrowse('library');return true}if(browse==='episode'){setBrowse('program');return true}if(browse==='program'){setBrowse('library');return true}onClose();return true};
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',back);return()=>sub.remove()},[expanded,browse,capture,onClose,view]);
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
 /** ⏮: 2초 넘게 들었으면 지금 문장 처음부터, 아니면 이전 문장(잠금화면 ⏮과 같은 규칙, previousLongRadio). */
 const previous=()=>{if(canStart&&!busy){setFollow(true);void act(previousLongRadio)}};
 /** Transcript tap: works playing or paused (seek resumes); if nothing is loaded, commute radio stops before long radio starts. */
 const playFrom=(program:LongProgram,index:number)=>{if(!canStart||busy)return;setFollow(true);void act(async()=>{
  if(radio.status!=='idle'&&active?.id===program.id)await seekLongRadio(index);
  else{await stopRadio();await startLongRadio(program.sentences,resolver,index)}
 })};
 const choose=(program:LongProgram)=>{setSelectedId(program.id);setCollectionId(collectionOf(program));setConfirmDelete(false);setBrowse('episode')};
 const openProgram=(program:LongProgram)=>{setCollectionId(collectionFor(program)?.id??collectionOf(program));setBrowse('program')};
 /** lang을 주지 않으면 링크 붙이기 화면이 마지막에 고른 말로 연다. */
 const openCreate=(id?:string,lang?:LinkCreateLang)=>{setEditId(id);setCreateLang(lang);setBrowse('create')};
 // 한국어 라디오에는 단어장 저장·따라 말하기가 없다(일본어·영어 공부용 기능).
 const captureWord=(program:LongProgram,index:number,pick?:RadioTextRange|'whole')=>{if(program.lang==='ko')return;setFollow(false);setCapture({program,index,pick})};
 const openShadow=()=>void act(async()=>{await pauseLongRadio();setView('shadow')});
 const closePlayer=()=>void act(async()=>{await stopNow();setExpanded(false)});
 const canDeleteEpisode=(p:LongProgram)=>link.episodes.some(e=>e.id===p.id)||ko.episodes.some(e=>e.id===p.id);
 const deleteEpisode=(p:LongProgram)=>void act(async()=>{
  if(!canDeleteEpisode(p))return;
  if(active?.id===p.id)await stopNow();
  setBrowse('program');
  const removed=link.episodes.some(e=>e.id===p.id)?await deleteLinkEpisode(p.id):await deleteKoEpisode(p.id);
  if(!removed){setBrowse('episode');setError('회차를 지우지 못했어요. 다시 시도해 주세요.');return}
  setConfirmDelete(false);
 });
 // 대본 줄에는 늘 같은 함수를 넘긴다. 그래야 문장이 바뀔 때 지금 줄과 직전 줄만 다시 그린다(전체 다시 그리기 = 버벅임).
 const rowLatest=useRef({playFrom,captureWord,playing});rowLatest.current={playFrom,captureWord,playing};
 const rowSeek=useCallback((at:number)=>{const r=rowLatest.current;if(r.playing)r.playFrom(r.playing,at)},[]);
 const rowPick=useCallback((pick:RadioTextRange|'whole',at:number)=>{const r=rowLatest.current;if(r.playing)r.captureWord(r.playing,at,pick)},[]);
 // 불러오는 중 글은 목록 화면에서만(재생 화면에서 띄우면 대본 전체가 밀렸다 돌아온다). loading은 회차 시작 때만 켜진다(위 useStartLoading).
 // 집중 중 안내는 하나만: 알약을 눌렀으면 그 안내(FOCUS_TAP), 아니면 기본 안내.
 const shownError=(error===FOCUS_TAP?'':error)||playbackError;
 const notice=(withLoading:boolean)=><>{!canStart?<Notice tone="warning">{error===FOCUS_TAP?FOCUS_TAP:FOCUS_BUSY}</Notice>:null}{withLoading&&loading?<Copy muted>불러오는 중이에요.</Copy>:null}{shownError?<Notice tone="warning">{shownError}</Notice>:null}</>;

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
   onDeleteEpisode:canDeleteEpisode(p)?leave(()=>{choose(p);setConfirmDelete(true)}):undefined,
  };
  if(!m.inPlayer||!playing)return {...base,...(p.lang==='ko'?{onWordPrep:undefined}:{}),onTranscript:()=>start(p,true)};
  const at=Math.max(0,Math.min(radio.index,p.sentences.length-1));
  if(p.lang==='ko')return {...base,onWordPrep:undefined,onTranscript:()=>{setFollow(true);setView('transcript')}};
  return {...base,onSaveWord:()=>captureWord(p,at),onShadow:openShadow,onTranscript:()=>{setFollow(true);setView('transcript')}};
 };
 const menuEl=menu?<PlayerMenu open onClose={()=>setMenu(null)} anchor={menu.anchor} title={menu.program.title} actions={menuActions(menu)} autoNext={autoNext} inPlayer={menu.inPlayer} onAutoNext={on=>void setRadioAutoNext(on)} repeat={repeat} onRepeat={r=>void setRadioRepeat(r)}/>:null;
 const openMenu=(program:LongProgram,anchor:Anchor,inPlayer=false)=>setMenu({program,anchor,inPlayer});

 const mini=playing&&radio.status!=='idle'?<MiniPlayer program={playing} programName={programName(playing)} index={radio.index} playing={radio.status==='playing'} loading={loading} busy={busy} canStart={canStart}
  onOpen={()=>setExpanded(true)} onToggle={toggle} onClose={()=>void act(stopNow)}/>:undefined;
 if(!programs.length)return <Page title="긴 라디오" right={<Link label="닫기" onPress={onClose}/>}><Notice tone="info">아직 들을 이야기가 없어요.</Notice></Page>;
 if(browse==='create')return <LinkRadioCreate key={editId??`new-${createLang??'last'}`} editId={editId} initialLang={createLang} onKoStarted={()=>{setEditId(undefined);setCollectionId('ko-link');setBrowse('program')}} onClose={()=>{setBrowse(editId||createLang==='ko'?'program':'library');setEditId(undefined)}} onListen={id=>{const p=programsNow.current.find(x=>x.id===id);setEditId(undefined);if(p){setSelectedId(p.id);setCollectionId(collectionOf(p));setBrowse('episode');start(p)}else setBrowse('library')}}/>;
 // 목록·프로그램·회차 화면. 플레이어가 열려 있을 때는 손잡이를 끄는 동안 그 뒤에 그대로 보인다(미니 플레이어는 닫힌 뒤에).
 const browsePage=(behind:boolean)=>{
  const title=browse==='library'?'긴 라디오':browse==='program'?'프로그램 소개':'회차 상세';
  return <Page title={title} showHeader={false} footer={behind?undefined:mini} floatingFooter>
   {behind?null:menuEl}
   {browse==='library'?<LibraryView programs={programs} collections={collections} progress={progress} isPlaying={isPlaying} disabled={!canStart} notice={notice(true)} onClose={onClose} onCreate={()=>openCreate()} onOpenEpisode={choose} onOpenProgram={id=>{setCollectionId(id);setBrowse('program')}} onPlay={play} onMore={(p,a)=>openMenu(p,a)}
    koSection={<FeatureBoundary name="ko-radio" fallback={null}><KoLibrarySection collections={collections} loading={!bundledReady} onOpenProgram={id=>{setCollectionId(id);setBrowse('program')}} onOpenStorage={()=>setBrowse('ko-storage')}/></FeatureBoundary>}/>
   :browse==='ko-storage'?<KoStorageView progress={progress} onBack={()=>setBrowse('library')}/>
   :browse==='program'&&collection?<ProgramView key={collection.id} collection={collection} progress={progress} isPlaying={isPlaying} disabled={!canStart} onBack={()=>back()} onPlay={play} onOpenEpisode={choose} onMore={(p,a)=>openMenu(p,a)}
    before={collection.ko?<>{notice(true)}<KoProgramBefore collection={collection} onCreateLink={()=>openCreate(undefined,'ko')}/></>:<>{notice(true)}{collection.link?<PillButton secondary icon="add" label="링크로 새 라디오 만들기" onPress={()=>openCreate()}/>:null}
     {link.episodes.filter(e=>e.status!=='ready'&&(collection.id==='n2'||collection.link)&&e.program===collection.id).map(e=><View key={e.id} style={[s.episode,{borderColor:c.border}]}>
      <Copy muted size={12}>{link.progress[e.id]&&!link.progress[e.id].error?`만드는 중 · ${link.progress[e.id].done} / ${link.progress[e.id].total}`:'편집 중'}</Copy>
      <Text lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{e.title}</Text>
      <View style={s.between}><PillButton secondary label="이어서 만들기" onPress={()=>openCreate(e.id)}/><Link muted label="지우기" onPress={()=>void deleteLinkEpisode(e.id)}/></View>
     </View>)}</>}
    empty={<Copy muted>{collection.ko?'아직 회차가 없어요. 위에서 새 회차를 만들어 보세요.':'아직 없어요. 위의 링크로 새 라디오 만들기로 영상 링크를 붙여 만들어요.'}</Copy>}/>
   :selected?<EpisodeDetailView program={selected} programName={programName(selected)} progress={progress} playing={isPlaying(selected.id)} disabled={!canStart} onBack={()=>back()} onPlay={()=>play(selected)} onMore={a=>openMenu(selected,a)} notice={notice(true)}>
    {canDeleteEpisode(selected)&&confirmDelete?<View style={s.between}><Copy muted>이 회차와 음성을 지울까요?</Copy><Link label="취소" onPress={()=>setConfirmDelete(false)}/><Link label="지우기" onPress={()=>deleteEpisode(selected)}/></View>:null}
    {selected.lang==='ko'?!confirmDelete?<KoEpisodeExtras id={selected.id} onDelete={()=>setConfirmDelete(true)}/>:null:<LongRadioWordPrep program={selected}/>}
    {selected.link&&!confirmDelete?<Link muted label="이 회차 지우기" onPress={()=>setConfirmDelete(true)}/>:null}
   </EpisodeDetailView>:null}
  </Page>;
 };
 if(!expanded||!playing)return browsePage(false);
 const unit=playing.unit??'문장',index=Math.max(0,Math.min(radio.index,playing.sentences.length-1));
 const hasReading=playing.sentences.some(line=>line.reading);
 const dock=(dockView:DockView)=><PlayerDock program={playing} index={index} playing={radio.status==='playing'} rate={radio.rate} busy={busy} canStart={canStart} view={dockView} sleep={sleep} onSleep={setRadioSleep}
  showKo={showKo} onKo={playing.lang==='ko'?undefined:setShowKo} showReading={showReading} onReading={hasReading?setShowReading:undefined}
  onToggle={toggle} onSeek={seek} onPrevious={previous} onRate={rate=>void act(()=>setLongRate(rate))}
  onTranscript={()=>{if(view!=='transcript')setFollow(true);setView(view==='transcript'?'listen':'transcript')}} onShadow={playing.lang==='ko'?undefined:openShadow} onQueue={()=>setView(view==='queue'?'listen':'queue')}/>;
 const notices=<>{notice(false)}{radio.stalled?<Notice tone="warning">소리가 끊겨서 멈췄어요. 이어 듣기를 눌러 주세요.</Notice>:null}{radio.keepFailed?<Notice tone="warning">화면을 끄면 소리가 끊길 수 있어요. 화면을 켜 둔 채 들어 주세요.</Notice>:null}</>;
 const captureSheet=capture?<LongRadioWordSheet source={capture} pick={capture.pick} onClose={()=>setCapture(null)}/>:null;
 const collapse=()=>{setPeek(false);setExpanded(false)};
 // 따라 말하기: 전체 플레이어와 같은 틀(아트 색 배경·손잡이·위 글래스 카드의 ✕). 위 카드·버튼 줄은 RadioShadowing 안.
 let player:React.ReactNode;
 if(view==='shadow')player=<PlayerShell program={playing}>{captureSheet}{menuEl}
  <RadioShadowing key={playing.id} program={playing} programName={programName(playing)} initialIndex={index} canStart={canStart} notices={notices} onCollapse={collapse} onExit={()=>setView('listen')} onOriginal={parentIndex=>{seek(parentIndex);setView('transcript')}}/></PlayerShell>;
 // 7. 가사형 대본: 위 글래스 카드(손잡이 영역), 아래 컨트롤은 스크롤에 따라 숨김.
 // 손잡이를 끌면 위 카드만이 아니라 대본 목록·컨트롤까지 시트 전체가 같이 내려온다(#DAWRU).
 else if(view==='transcript')player=<PlayerShell program={playing}>
  {captureSheet}{menuEl}
  <MinimizeSheet onCollapse={collapse}>{drag=><LyricsTranscript program={playing} index={index} unit={unit} canSeek={canStart&&!busy} showKo={showKo} showReading={showReading}
   follow={follow} onFollow={setFollow} hold={!!capture} onSeek={rowSeek} onPick={rowPick}
   top={<View testID="player-drag" {...drag}><Handle onCollapse={collapse}/><TranscriptCard program={playing} programName={programName(playing)} onMenu={a=>openMenu(playing,a,true)}/></View>}
   notices={notices} dock={dock('transcript')}/>}</MinimizeSheet>
 </PlayerShell>;
 else{
 const col=collectionFor(playing);
 const queue=view==='queue'?<QueueView current={playing} programName={programName(playing)} queue={col?queueAfter(col,playing.id,repeat):[]} autoNext={autoNext} repeat={repeat} onRepeat={r=>void setRadioRepeat(r)} onPlay={p=>start(p)} onMenu={a=>openMenu(playing,a,true)} onBack={()=>setView('listen')}/>:undefined;
 player=<>{captureSheet}{menuEl}<FullPlayer program={playing} programName={programName(playing)} onCollapse={collapse} onMenu={a=>openMenu(playing,a,true)} notices={notices} queue={queue} dock={dock(view==='queue'?'queue':'listen')}/></>;
 }
 return <View style={s.fill}>
  {peek?<View testID="player-behind" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>{browsePage(true)}</View>:null}
  <SheetDragContext.Provider value={sheet.handlers}><Animated.View testID="player-overlay" style={[s.fill,{transform:[{translateY:sheet.y}]}]}>{player}</Animated.View></SheetDragContext.Provider>
 </View>;
}

const s=StyleSheet.create({
 fill:{flex:1},
 title:{fontSize:19,lineHeight:27,fontWeight:'700'},episode:{paddingVertical:20,gap:8,borderBottomWidth:StyleSheet.hairlineWidth},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
});
