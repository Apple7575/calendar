import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Switch,View} from 'react-native';
import {readsQuestion,type ArchiveAttempt,type SpeakingArchive} from '../../lib/speakingArchive';
import {furiganaLevel,setFuriganaLevel,setStructureChips,showsStructureChips} from '../../lib/speakingSettings';
import {FuriganaPicker} from './speaking/QuestionMoreMenu';
import {archiveBroken,archiveSaveFailed,deleteAudio,exportArchive,markExported,storageUsage,updateArchive,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {audioBytes,sizeLabel} from '../../lib/speakingHistoryText';
import {aiStatusLines,useSpeakingAiStatus} from '../../lib/speakingAiStatus';
import {RootScreenProps} from '../../navigation/types';
import {space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {Action,CardView,Copy,Link,Notice,Page} from './ui';

/** The app's name in the Files app: app.json "name". */
const APP_NAME='루틴 친구들';
export const FILES_HOW_TO='파일 앱 → 나의 iPhone → '+APP_NAME+' → 말하기 기록 폴더를 길게 눌러 복사한 뒤 SSD에 붙여 넣어요. 파일 앱에는 다른 앱 폴더도 같이 보이니, 말하기 기록 폴더 말고는 지우지 마세요.';
type Usage=Awaited<ReturnType<typeof storageUsage>>;

/** One recording in the largest-first list. Deleting takes a second tap on the same row. */
function RecordingRow({t,onDelete}:{t:ArchiveAttempt;onDelete:()=>Promise<void>}){
 const [asking,setAsking]=useState(false),[busy,setBusy]=useState(false);
 return <View style={{flexDirection:'row',alignItems:'center',gap:space.sm,paddingVertical:space.xs}}>
  <View style={{flex:1,minWidth:0,gap:2}}><Copy variant="label" numberOfLines={1}>{t.question}</Copy><Copy variant="caption" muted>{t.day+' · '+sizeLabel(audioBytes(t))}</Copy></View>
  {asking?<><Link muted label="취소" onPress={()=>setAsking(false)}/><Action compact variant="danger" label="정말 지우기" accessibilityLabel={'정말 지우기:'+t.id} loading={busy} disabled={busy} onPress={()=>{setBusy(true);void onDelete().finally(()=>{setBusy(false);setAsking(false)})}}/></>
  :<Link muted label="지우기" onPress={()=>setAsking(true)}/>}
 </View>;
}

/** Recording on/off, how much is kept, removing recordings, and taking it all to an SSD. */
export function SpeakingSettingsScreen({navigation}:RootScreenProps<'SpeakingSettings'>){
 const {colors:c}=useTheme(),{archive,ready}=useSpeakingArchive(),ai=aiStatusLines(useSpeakingAiStatus());
 const [usage,setUsage]=useState<Usage|null>(null),[note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const refresh=useCallback(()=>{void storageUsage().then(setUsage).catch(()=>{})},[]);
 useEffect(()=>{refresh()},[refresh,ready]);
 const recordings=useMemo(()=>archive.attempts.filter(t=>t.audio?.length).sort((a,b)=>audioBytes(b)-audioBytes(a)),[archive]);
 const setRecord=(on:boolean)=>{setError('');void updateArchive(a=>({...a,settings:{...a.settings,record:on}})).then(()=>{if(archiveSaveFailed())setError('설정을 저장하지 못했어요. 다시 눌러 주세요.')}).catch(()=>setError('설정을 저장하지 못했어요. 다시 눌러 주세요.'))};
 const setReadQuestion=(on:boolean)=>{setError('');void updateArchive(a=>{const {readQuestion:_,...rest}=a.settings;return {...a,settings:on?rest:{...rest,readQuestion:false}}}).then(()=>{if(archiveSaveFailed())setError('설정을 저장하지 못했어요. 다시 눌러 주세요.')}).catch(()=>setError('설정을 저장하지 못했어요. 다시 눌러 주세요.'))};
 const saveSetting=(fn:(a:SpeakingArchive)=>SpeakingArchive)=>{setError('');void updateArchive(fn).then(()=>{if(archiveSaveFailed())setError('설정을 저장하지 못했어요. 다시 눌러 주세요.')}).catch(()=>setError('설정을 저장하지 못했어요. 다시 눌러 주세요.'))};
 const remove=async(id:string)=>{setError('');setNote('');try{await deleteAudio(id);setNote('녹음을 지웠어요. 글 기록은 그대로 있어요.')}catch{setError('녹음을 지우지 못했어요. 다시 눌러 주세요.')}refresh()};
 const share=async()=>{setBusy(true);setError('');setNote('');try{await exportArchive();setNote('내보내기 창을 열었어요.')}catch(e){setError(e instanceof Error?e.message:'내보내지 못했어요.')}finally{setBusy(false)}};
 const moved=async()=>{setError('');try{await markExported();setNote('옮긴 날짜를 적어 두었어요.')}catch{setError('날짜를 적지 못했어요. 다시 눌러 주세요.')}};
 const trouble=archiveBroken()?'기록 파일(archive.json)을 읽지 못했어요. 원래 파일은 archive.broken으로 시작하는 이름으로 같은 폴더에 남겨 두었어요. 파일 앱에서 폴더째 옮겨 두세요.'
  :archive.recoveredBrokenAt?'기록 파일을 읽지 못해 새로 시작했어요('+archive.recoveredBrokenAt.slice(0,10)+'). 원래 파일은 archive.broken으로 시작하는 이름으로 같은 폴더에 남겨 두었어요. 파일 앱에서 폴더째 옮겨 두세요.'
  :archiveSaveFailed()?'말하기 기록을 저장하지 못하고 있어요. 폰 저장 공간이 남아 있는지 확인해 주세요.':'';
 return <Page title="말하기 설정" right={<Link label="닫기" onPress={()=>navigation.goBack()}/>}>
  {trouble?<Notice tone="warning">{trouble}</Notice>:null}
  {error?<Notice tone="warning">{error}</Notice>:null}
  {note?<Notice tone="success">{note}</Notice>:null}
  <CardView>
   <View style={{flexDirection:'row',alignItems:'center',gap:space.sm}}>
    <View style={{flex:1,gap:2}}><Copy variant="label">말하는 동안 녹음 저장</Copy><Copy variant="caption" muted>음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요).</Copy></View>
    <Switch testID="녹음 저장" accessibilityLabel="말하는 동안 녹음 저장" disabled={!ready} value={archive.settings.record} onValueChange={setRecord} trackColor={{true:c.primary,false:c.border}}/>
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:space.sm}}>
    <View style={{flex:1,gap:2}}><Copy variant="label">질문 읽어 주기</Copy><Copy variant="caption" muted>새 질문이 나오면 한 번 읽어 줘요. 꺼도 질문 옆 스피커 버튼으로 들을 수 있어요. 서버로는 질문 글만 보내요.</Copy></View>
    <Switch testID="질문 읽어 주기" accessibilityLabel="질문 읽어 주기" disabled={!ready} value={readsQuestion(archive)} onValueChange={setReadQuestion} trackColor={{true:c.primary,false:c.border}}/>
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:space.sm}}>
    <View style={{flex:1,gap:2}}><Copy variant="label">짜임 칩 보이기</Copy><Copy variant="caption" muted>질문 아래에 이 주제 답 짜임(결론 › 경험 하나 › …)을 한 줄로 보여 줘요. 말하는 중에는 사라져요.</Copy></View>
    <Switch testID="짜임 칩 보이기" accessibilityLabel="짜임 칩 보이기" disabled={!ready} value={showsStructureChips(archive)} onValueChange={on=>saveSetting(a=>setStructureChips(a,on))} trackColor={{true:c.primary,false:c.border}}/>
   </View>
   <View style={{gap:space.xs}}>
    <Copy variant="label">요미가나 단계</Copy>
    <Copy variant="caption" muted>일본어 말하기에서 한자 위에 읽는 법을 작게 붙여요. 단어를 누르면 읽기와 뜻이 나와요.</Copy>
    <FuriganaPicker level={furiganaLevel(archive)} disabled={!ready} onChange={l=>saveSetting(a=>setFuriganaLevel(a,l))}/>
   </View>
  </CardView>
  {/* 11/19 #QW5ZK 마지막 AI 연결 결과(이 폰 기록). 확인용 요청은 보내지 않는다. */}
  <CardView>
   <Copy variant="section">AI 연결 상태</Copy>
   <View testID="ai-status" style={{gap:2}}>
    <Copy variant="label">{ai.title}</Copy>
    {ai.lines.map((l,i)=><Copy key={i} variant="caption" muted={i>0}>{l}</Copy>)}
   </View>
   <Copy variant="caption" muted>마지막으로 AI를 부른 결과예요. 확인하려고 따로 부르지는 않아요(AI 횟수·비용이 들어요).</Copy>
  </CardView>
  <CardView>
   <Copy variant="section">저장한 기록</Copy>
   <Copy>{'글 기록 '+(usage?sizeLabel(usage.textBytes):'…')}</Copy>
   <Copy>{'녹음 '+(usage?sizeLabel(usage.audioBytes)+' ('+usage.audioCount+'개)':'…')}</Copy>
   {usage?.freeBytes!=null?<Copy variant="caption" muted>{'폰 남은 공간 '+sizeLabel(usage.freeBytes)}</Copy>:null}
   {archive.lastExportAt?<Copy variant="caption" muted>{'마지막 내보내기 '+archive.lastExportAt.slice(0,10)}</Copy>:null}
  </CardView>
  {recordings.length?<CardView>
   <Copy variant="section">녹음 (큰 순)</Copy>
   <Copy variant="caption" muted>녹음만 지워요. 글 기록과 보상은 남아요.</Copy>
   <View>{recordings.map(t=><RecordingRow key={t.id} t={t} onDelete={()=>remove(t.id)}/>)}</View>
  </CardView>:null}
  <CardView>
   <Copy variant="section">SSD로 옮기기</Copy>
   <Copy>{FILES_HOW_TO}</Copy>
   <Copy variant="caption" muted>기록 내보내기는 글 기록(.md)을 공유 창으로 보낸 뒤, 닫으면 데이터 파일(.json)도 한 번 더 보내요. 녹음까지 옮기려면 위 방법으로 폴더째 복사해 주세요.</Copy>
   <Action secondary label="기록 내보내기" icon="share-outline" loading={busy} disabled={busy||!ready} onPress={()=>void share()}/>
   <Action secondary label="SSD로 옮겼어요" disabled={!ready} onPress={()=>void moved()}/>
  </CardView>
 </Page>;
}
