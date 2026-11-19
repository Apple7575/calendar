// 한국어 라디오(대표님 11/20) 화면 조각: 라이브러리 칸 · 프로그램 위 만들기 · 회차 상세 보관/자세히 · 저장 공간.
// 11/19 디자인 기준(std.tsx·theme/standard.ts), 라디오 기능색 #B191FF, 아이콘은 Ionicons(ui의 Icon)만.
import React,{useMemo,useState} from 'react';
import {ActivityIndicator,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {KO_MINUTES,KO_MINUTES_LABEL,KO_NEWS_CATEGORIES,KO_NEWS_DAILY,KO_KEEP_DAYS,episodeBytes,formatMB,koKindLabel,koTopicOf,newsLeft,totalKoBytes,type KoEpisode,type KoMinutes,type KoNewsCategory} from '../../lib/koRadio';
import {createKoNewsEpisode,createKoTopicEpisode,deleteKoEpisode,deleteListenedKo,makeKoEpisode,setKoCategories,setKoKeep,useKoRadio} from '../../lib/koRadioStore';
import {todayKey} from '../../lib/dateUtils';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {featureTheme,stdRadius} from '../../theme/standard';
import {RadioCover} from './RadioCovers';
import type {RadioCollection} from './radioPodcast';
import type {RadioProgress} from './radio/radioPodcastModel';
import {StdBar,StdButton,StdIconButton,StdRow,StdSection,StdText,useStd} from './std';
import {Icon,Notice} from './ui';

/** 라디오 기능색(#B191FF)을 주 색으로. */
export function KoTheme({children}:{children:React.ReactNode}){
 const theme=useTheme(),t=useMemo(()=>featureTheme(theme,'radio'),[theme]);
 return <ThemeOverride theme={t}>{children}</ThemeOverride>;
}
const errText=(e:unknown,fallback:string)=>e instanceof Error&&e.message?e.message:fallback;

/** 라이브러리 '한국어 라디오' 칸: 오늘 뉴스 + 6주제 + 영상 타일, 오른쪽에 저장 공간. */
export function KoLibrarySection({collections,onOpenProgram,onOpenStorage}:{collections:RadioCollection[];onOpenProgram:(id:string)=>void;onOpenStorage:()=>void}){
 const {c}=useStd(),ko=useKoRadio(),bytes=totalKoBytes(ko.episodes),list=collections.filter(item=>item.ko);
 return <KoTheme><View testID="ko-radio-section" style={{gap:6,marginTop:8}}>
  <StdSection title="한국어 라디오" right={<StdButton kind="text" size="small" full={false} icon="folder-open-outline" label={`저장 공간 ${formatMB(bytes)}`} accessibilityLabel={`한국어 라디오 저장 공간 ${formatMB(bytes)}`} onPress={onOpenStorage}/>}/>
  <StdText variant="caption" tone={2}>하루와 소라가 쉬운 말로 이야기해요. 주제마다 새 회차도 만들 수 있어요.</StdText>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} style={s.bleed}>
   {list.map(item=>{const making=ko.episodes.filter(e=>e.status!=='ready'&&collectionIdOf(e)===item.id).length;return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title} 프로그램 소개`} onPress={()=>onOpenProgram(item.id)} style={s.tile}>
    <RadioCover id={item.cover??item.id} label={item.title} size="tile"/>
    <Text numberOfLines={2} lineBreakStrategyIOS="hangul-word" style={[s.tileTitle,{color:c.text}]}>{item.title}</Text>
    <Text style={[s.meta,{color:c.text2}]}>{making?`만드는 중 ${making}편`:item.episodes.length?`에피소드 ${item.episodes.length}편`:'새 회차 만들기'}</Text>
   </Pressable>})}
  </ScrollView>
 </View></KoTheme>;
}
const collectionIdOf=(e:KoEpisode)=>e.kind==='topic'?`ko-${e.topic}`:e.kind==='link'?'ko-link':'ko-news';

/** 만드는 중·멈춘 회차 한 줄: 진행 막대, 멈추면 이유 + 다시 만들기 · 지우기. */
function MakingRow({ep}:{ep:KoEpisode}){
 const ko=useKoRadio(),p=ko.progress[ep.id],total=p?.total??ep.lines.length,done=p?.done??ep.lines.filter(l=>l.audio).length,failed=ep.status==='failed'||!!p?.error;
 return <View testID="ko-making" style={{gap:8,paddingVertical:14}}>
  <StdText variant="caption" tone={2}>{failed?'멈췄어요':'음성 만드는 중이에요'} · {done} / {total}문장</StdText>
  <StdText variant="strong">{ep.title}</StdText>
  <StdBar value={total?done/total:0} label={`문장 음성 ${done} / ${total}`}/>
  {failed?<>
   {p?.error?<Notice tone="warning">{p.error}</Notice>:null}
   <View style={s.row}><StdButton size="small" full={false} icon="refresh" label="다시 만들기" onPress={()=>void makeKoEpisode(ep.id).catch(()=>{})}/><StdButton size="small" kind="text" full={false} label="지우기" onPress={()=>void deleteKoEpisode(ep.id)}/></View>
  </>:<StdText variant="small" tone={3}>다 만들면 목록에 나와요. 화면을 나가도 계속 만들어요.</StdText>}
 </View>;
}

/** 프로그램 화면 위: 오늘 뉴스 만들기 / 주제 새 회차 만들기 / 영상으로 만들기 + 만드는 중인 회차. */
export function KoProgramBefore({collection,onCreateLink}:{collection:RadioCollection;onCreateLink:()=>void}){
 const ko=useKoRadio(),topic=koTopicOf(collection.id);
 const [minutes,setMinutes]=useState<KoMinutes>(15),[busy,setBusy]=useState<''|'news'|'headline'|'topic'>(''),[error,setError]=useState('');
 const making=ko.episodes.filter(e=>e.status!=='ready'&&collectionIdOf(e)===collection.id);
 const run=async(kind:'news'|'headline'|'topic',fn:()=>Promise<unknown>)=>{if(busy)return;setBusy(kind);setError('');try{await fn()}catch(e){setError(errText(e,'만들지 못했어요. 잠시 뒤 다시 해 주세요.'))}finally{setBusy('')}};
 const writing=busy?<View style={s.row}><ActivityIndicator/><StdText variant="caption" tone={2}>{busy==='topic'?'AI가 새 대본을 쓰는 중이에요. 1분쯤 걸려요.':'오늘 뉴스를 모아 대본을 쓰는 중이에요. 1분쯤 걸려요.'}</StdText></View>:null;
 let top:React.ReactNode=null;
 if(collection.id==='ko-news'){
  const left=newsLeft(ko.news,todayKey()),on=new Set(ko.categories);
  const toggle=(id:KoNewsCategory)=>{const next=on.has(id)?ko.categories.filter(x=>x!==id):[...ko.categories,id];if(next.length)void setKoCategories(next)};
  top=<View style={{gap:10}}>
   <StdButton icon="newspaper-outline" label="오늘 뉴스 15분" disabled={!!busy||left<=0} onPress={()=>void run('news',()=>createKoNewsEpisode('news'))}/>
   <StdButton kind="secondary" icon="flash-outline" label="헤드라인 5분" disabled={!!busy||left<=0} onPress={()=>void run('headline',()=>createKoNewsEpisode('headline'))}/>
   <StdText variant="caption" tone={2}>{left>0?`오늘 ${left}번 더 만들 수 있어요 (하루 ${KO_NEWS_DAILY}번)`:'오늘은 다 만들었어요. 내일 다시 만들 수 있어요.'}</StdText>
   <StdText variant="caption" tone={2}>15분은 중요한 소식 두 가지를 깊게, 나머지는 짧게 전해요. 기사 링크는 회차의 ‘자세히’에만 남겨요.</StdText>
   <View accessibilityLabel="뉴스 분야" style={s.chips}>{KO_NEWS_CATEGORIES.map(cat=><Chip key={cat.id} label={cat.title} on={on.has(cat.id)} onPress={()=>toggle(cat.id)}/>)}</View>
  </View>;
 }else if(topic){
  top=<View style={{gap:10}}>
   <View accessibilityRole="radiogroup" accessibilityLabel="회차 길이" style={s.chips}>{KO_MINUTES.map(m=><Chip key={m} radio label={KO_MINUTES_LABEL[m]} on={minutes===m} onPress={()=>setMinutes(m)}/>)}</View>
   <StdButton icon="sparkles-outline" label="새 회차 만들기" disabled={!!busy} onPress={()=>void run('topic',()=>createKoTopicEpisode(topic,minutes))}/>
   <StdText variant="caption" tone={2}>이미 있는 회차와 겹치지 않는 새 이야기를 만들어요. 음성은 이 폰에만 저장해요.</StdText>
  </View>;
 }else if(collection.id==='ko-link'){
  top=<View style={{gap:10}}><StdButton icon="logo-youtube" label="유튜브 링크로 만들기" onPress={onCreateLink}/><StdText variant="caption" tone={2}>본 영상의 내용을 하루와 소라가 한국어로 이야기해 줘요.</StdText></View>;
 }
 return <KoTheme><View style={{gap:8}}>
  {top}{writing}{error?<Notice tone="warning">{error}</Notice>:null}
  {making.map(ep=><MakingRow key={ep.id} ep={ep}/>)}
 </View></KoTheme>;
}

function Chip({label,on,onPress,radio=false}:{label:string;on:boolean;onPress:()=>void;radio?:boolean}){
 const {c,role}=useStd();
 return <Pressable accessibilityRole={radio?'radio':'checkbox'} accessibilityState={{checked:on}} accessibilityLabel={label} onPress={onPress}
  style={({pressed})=>[s.chip,{backgroundColor:on?role.primary.fill:c.pressed,opacity:pressed?.8:1}]}>
  {on?<Icon name="checkmark" size={14} color={role.primary.on}/>:null}
  <Text style={{fontSize:14,fontWeight:'600',color:on?role.primary.on:c.text}}>{label}</Text>
 </Pressable>;
}

/** 회차 상세 아래: 기기에서 만든 회차만 — 보관 · 자세히(뉴스 기사 링크) · 지우기. */
export function KoEpisodeExtras({id,onDeleted}:{id:string;onDeleted:()=>void}){
 const ko=useKoRadio(),ep=ko.episodes.find(e=>e.id===id),{c}=useStd();
 const [open,setOpen]=useState(false),[confirm,setConfirm]=useState(false);
 if(!ep)return null;
 return <KoTheme><View testID="ko-episode-extras" style={{gap:4}}>
  {ep.summary.length?<View style={{gap:2,paddingVertical:6}}>{ep.summary.map((line,i)=><StdText key={i} variant="body" tone={2}>· {line}</StdText>)}</View>:null}
  <KeepRow ep={ep}/>
  {ep.sources.length?<>
   <StdRow icon="link-outline" title="자세히" subtitle={`다룬 기사 ${ep.sources.length}개`} chevron={false} right={<Icon name={open?'chevron-up':'chevron-down'} size={18} color={c.text3}/>} accessibilityLabel={open?'자세히 접기':'자세히 펼치기'} onPress={()=>setOpen(v=>!v)} inset={0}/>
   {open?<View testID="ko-sources">{ep.sources.map((src,i)=><StdRow key={src.url+i} title={src.title} subtitle={src.press} icon="open-outline" iconBare chevron={false} divider={i>0} inset={0} accessibilityLabel={`${src.title} 기사 열기`} onPress={()=>void Linking.openURL(src.url).catch(()=>{})}/>)}</View>:null}
  </>:null}
  {ep.sourceUrl?<StdRow icon="logo-youtube" title="원래 영상" subtitle={ep.sourceTitle} chevron={false} inset={0} onPress={()=>void Linking.openURL(ep.sourceUrl!).catch(()=>{})}/>:null}
  {confirm?<View style={[s.row,{justifyContent:'space-between'}]}><StdText variant="caption" tone={2}>이 회차와 음성을 지울까요?</StdText><StdButton size="small" kind="secondary" full={false} label="지우기" onPress={()=>{void deleteKoEpisode(ep.id);setConfirm(false);onDeleted()}}/></View>
   :<StdButton kind="text" size="small" full={false} icon="trash-outline" label="이 회차 지우기" onPress={()=>setConfirm(true)}/>}
 </View></KoTheme>;
}
function KeepRow({ep}:{ep:KoEpisode}){
 const {c,role}=useStd();
 return <Pressable accessibilityRole="switch" accessibilityState={{checked:ep.keep}} accessibilityLabel="보관하기" accessibilityHint={`끄면 다 들은 지 ${KO_KEEP_DAYS}일 뒤 음성을 지워요`} onPress={()=>void setKoKeep(ep.id,!ep.keep)}
  style={({pressed})=>[s.keep,{opacity:pressed?.8:1}]}>
  <Icon name={ep.keep?'bookmark':'bookmark-outline'} size={20} color={ep.keep?role.primary.fill:c.text2}/>
  <View style={{flex:1}}><StdText variant="strong">보관하기</StdText><StdText variant="caption" tone={2}>{ep.keep?'다 들어도 지우지 않아요':`다 들은 지 ${KO_KEEP_DAYS}일 뒤 음성을 지워요 · ${formatMB(episodeBytes(ep))}`}</StdText></View>
  <View style={[s.track,{backgroundColor:ep.keep?role.primary.fill:c.line}]}><View style={[s.knob,{alignSelf:ep.keep?'flex-end':'flex-start'}]}/></View>
 </Pressable>;
}

/** 저장 공간: 쓰는 용량, 회차별 크기·보관, 다 들은 회차 지우기. */
export function KoStorageView({progress,onBack}:{progress:RadioProgress;onBack:()=>void}){
 const ko=useKoRadio(),{c}=useStd(),[msg,setMsg]=useState('');
 const eps=[...ko.episodes].sort((a,b)=>b.createdAt-a.createdAt);
 return <KoTheme><View testID="ko-storage" style={{gap:8}}>
  <View style={s.row}><StdIconButton icon="chevron-back" label="뒤로" onPress={onBack}/></View>
  <StdText variant="title" accessibilityRole="header">한국어 라디오 저장 공간</StdText>
  <StdText variant="number">{formatMB(totalKoBytes(ko.episodes))}</StdText>
  <StdText variant="caption" tone={2}>만든 회차의 음성은 이 폰에만 있어요. 다 들은 지 {KO_KEEP_DAYS}일이 지나면 자동으로 지우고, 보관한 회차는 남겨요.</StdText>
  <StdButton kind="secondary" icon="trash-outline" label="다 들은 회차 지우기" disabled={!eps.length} onPress={()=>void deleteListenedKo(progress).then(n=>setMsg(n?`${n}편을 지웠어요.`:'지울 회차가 없어요. 보관한 회차와 아직 다 듣지 않은 회차는 남겨요.'))}/>
  {msg?<Notice tone="info">{msg}</Notice>:null}
  <StdSection title="만든 회차" right={<StdText variant="caption" tone={2}>{eps.length}편</StdText>}/>
  {eps.length?<View style={{borderRadius:stdRadius.card,backgroundColor:c.surface,overflow:'hidden'}}>{eps.map((ep,i)=><StdRow key={ep.id} divider={i>0} icon={ep.keep?'bookmark':'radio-outline'} title={ep.title} subtitle={`${koKindLabel(ep)} · ${formatMB(episodeBytes(ep))}${ep.status!=='ready'?' · 만드는 중':''}`}
   right={<StdIconButton icon="trash-outline" label={`${ep.title} 지우기`} color={c.text2} onPress={()=>void deleteKoEpisode(ep.id)}/>}/>)}</View>
   :<StdText variant="body" tone={2}>아직 만든 회차가 없어요.</StdText>}
 </View></KoTheme>;
}

const s=StyleSheet.create({
 bleed:{marginHorizontal:-16},rail:{paddingHorizontal:16,gap:12},tile:{width:150,gap:4},tileTitle:{fontSize:14,lineHeight:19,fontWeight:'700',marginTop:4},meta:{fontSize:12,fontWeight:'600'},
 row:{flexDirection:'row',alignItems:'center',gap:10},chips:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{flexDirection:'row',alignItems:'center',gap:4,minHeight:40,paddingHorizontal:14,borderRadius:stdRadius.chip},
 keep:{flexDirection:'row',alignItems:'center',gap:12,minHeight:56,paddingVertical:8},
 track:{width:46,height:28,borderRadius:14,padding:3,justifyContent:'center'},knob:{width:22,height:22,borderRadius:11,backgroundColor:'#FFFFFF'},
});
