import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Linking,Platform,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {addDays} from '../../lib/dateUtils';
import {routineDay} from '../../lib/routineModel';
import {useShowcase} from '../../lib/showcase';
import {useRoutine} from '../routine/RoutineProvider';
import {Action,CardView,Choice,Copy,Field,IconAction,Link,Notice} from '../routine/ui';
import {PaperSheet,PaperState,paperStage} from './model';
import {capturePaperPhoto,openPaperPrint,paperAdapter,printPaper} from './platform';
import {paperSession} from './store';

type Phase='night'|'morning';
export function PaperRoutineCard({phase}:{phase:Phase}){
 const {accountId,ready,dayKey}=useRoutine(),showcase=useShowcase();
 const lease=useRef({owner:accountId,ready,generation:0});
 if(lease.current.owner!==accountId||lease.current.ready!==ready)lease.current={owner:accountId,ready,generation:lease.current.generation+1};
 const generation=lease.current.generation;
 if(showcase||!ready||!accountId)return null;
 const isCurrent=()=>lease.current.owner===accountId&&lease.current.ready&&lease.current.generation===generation;
 return <PaperBody key={accountId+':'+generation+':'+dayKey+':'+phase} owner={accountId} day={phase==='night'?addDays(dayKey,1):dayKey} phase={phase} isCurrent={isCurrent}/>;
}
function PaperBody({owner,day,phase,isCurrent}:{owner:string;day:string;phase:Phase;isCurrent:()=>boolean}){
 const active=useRef(true),current=()=>active.current&&isCurrent();
 const session=useMemo(()=>paperSession(owner,paperAdapter,current),[owner]);
 const [state,setState]=useState<PaperState|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[expanded,setExpanded]=useState(false),[todos,setTodos]=useState(['','','']),[confirmed,setConfirmed]=useState(false),[denied,setDenied]=useState(false),[pending,setPending]=useState<string|null>(null);
 const working=useRef(false),[printStatus,setPrintStatus]=useState(''),[infoOpen,setInfoOpen]=useState(false);
 const sheet=state?.sheets.find(s=>s.targetDay===day);
 const displayId=sheet?`${sheet.targetDay.slice(5)} · ${sheet.id.slice(-6).toUpperCase()}`:'';
 const reload=async()=>{setLoading(true);setError('');try{const next=await session.load();if(current())setState(next);}catch(e){if(current()){setState(null);setError(e instanceof Error?e.message:'기록을 불러오지 못했어요.');}}finally{if(current())setLoading(false);}};
 useEffect(()=>{active.current=true;void reload();return()=>{active.current=false;}},[session]);
 const run=async(work:()=>Promise<void>)=>{
  if(working.current||!current())return;working.current=true;setBusy(true);setError('');
  try{await work();}catch(e){if(current())setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 시도해 주세요.');}
  finally{working.current=false;if(current())setBusy(false);}
 };
 const create=()=>run(async()=>{const next=await session.create('paper-'+day+'-'+Crypto.randomUUID(),day,todos);if(current()){setState(next);setExpanded(true);}});
 const savePhoto=async(uri:string,s:PaperSheet)=>{const next=await session.attach(s.id,phase,uri,confirmed?s.id:'');if(current()){setState(next);setPending(null);setConfirmed(false);}};
 const take=()=>run(async()=>{
  if(!sheet||!confirmed)return;
  if(sheet.targetDay!==(phase==='night'?addDays(routineDay(),1):routineDay()))throw new Error('날짜가 바뀌었어요. 화면을 다시 열어 주세요.');
  setDenied(false);const result=await capturePaperPhoto(current);if(!current())return;
  if(result.kind==='denied'){setDenied(true);throw new Error('카메라 권한이 필요해요. 설정에서 허용한 뒤 다시 시도해 주세요.');}
  if(result.kind==='unsupported')throw new Error('사진 촬영·저장은 아이폰 앱에서 이용해 주세요.');
  if(result.kind!=='taken')return;setPending(result.uri);await savePhoto(result.uri,sheet);
 });
 return <CardView>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><View style={{flex:1}}><Copy variant="section">{phase==='night'?'내일 쓸 종이 한 장':'같은 종이에 아침 메모'}</Copy></View><IconAction icon="information-circle-outline" label={infoOpen?'종이 정보 접기':'종이 정보 펼치기'} onPress={()=>setInfoOpen(v=>!v)}/></View>
  <Copy muted>{day} · {loading?'기록을 불러오는 중…':sheet?paperStage(sheet)==='paired'?'밤·아침 사진 연결 완료':sheet.nightPhoto?'밤 사진 보관 중':'양식 준비됨':phase==='night'?'내일 할 일을 담아 인쇄해요.':'밤에 준비한 종이가 아직 없어요.'}</Copy>
  {phase==='night'?<Copy muted variant="caption">새벽 4시 기준 · 인쇄 날짜를 확인해요.</Copy>:null}
  {error?<><Notice tone="error">{error}</Notice><Action secondary icon="refresh-outline" label="다시 불러오기" accessibilityLabel="기록 다시 불러오기" disabled={busy} loading={loading} onPress={()=>void reload()}/></>:null}
  {!loading&&state&&!sheet&&phase==='night'?<>
   {todos.map((value,i)=><Field key={i} label={`할 일 ${i+1} (선택)`} value={value} maxLength={100} onChangeText={v=>setTodos(list=>list.map((t,j)=>j===i?v:t))}/>)}
   <Action icon="document-outline" label="양식 만들기" accessibilityLabel="내일 종이 양식 만들기" loading={busy} onPress={()=>void create()}/>
  </>:null}
  {sheet?<>
   <Copy variant="caption">종이 번호 {displayId}</Copy>
   <Link label={expanded?'양식 접기':'양식 보기'} disabled={busy} onPress={()=>setExpanded(v=>!v)}/>
   {expanded?<View style={{backgroundColor:'#fff',padding:16,borderWidth:1,borderColor:'#111',gap:12}}><Copy style={{color:'#111'}} weight="800">오늘 한 장 · {sheet.targetDay}</Copy>{[0,1,2].map(i=><Copy key={i} style={{color:'#111'}}>□ {sheet.todos[i]||'________________________________'}</Copy>)}<Copy style={{color:'#111'}}>아침 메모</Copy><Copy style={{color:'#444'}}>________________________________{`\n\n`}________________________________</Copy><Copy style={{color:'#111'}} variant="caption">인쇄본에는 전체 종이 ID가 들어가요.</Copy></View>:null}
   {phase==='night'?<>
    {Platform.OS==='ios'?<Action secondary icon="print-outline" label="인쇄" accessibilityLabel="A4 양식 수동 인쇄" loading={busy} onPress={()=>void run(async()=>{setPrintStatus('');const result=await printPaper(sheet,current);if(current()&&result!=='stale')setPrintStatus(result==='started'?'인쇄 요청을 보냈어요. 출력은 프린터에서 확인해요.':'취소했거나 시작하지 않았어요. 기록은 그대로예요.');})}/>:null}
    <Action secondary icon={Platform.OS==='web'?'document-outline':'share-outline'} label={Platform.OS==='web'?'양식 열기':'공유'} accessibilityLabel={Platform.OS==='web'?'A4 양식 열기 · 수동 인쇄':'양식 공유로 인쇄 준비'} loading={busy} onPress={()=>void run(()=>openPaperPrint(sheet,current))}/>
    {printStatus?<Notice>{printStatus}</Notice>:null}
   </>:null}
   {sheet.nightPhoto?<><Copy variant="label">밤 사진</Copy><Image source={{uri:sheet.nightPhoto.uri}} accessibilityLabel="밤에 찍은 인쇄 종이" resizeMode="contain" style={{height:180,width:'100%'}}/></>:null}
   {sheet.morningPhoto?<><Copy variant="label">아침 사진</Copy><Image source={{uri:sheet.morningPhoto.uri}} accessibilityLabel="같은 종이에 쓴 아침 메모" resizeMode="contain" style={{height:180,width:'100%'}}/></>:null}
   {!(phase==='night'?sheet.nightPhoto:sheet.morningPhoto)&&(phase==='night'||sheet.nightPhoto)?<>
    <Choice selected={confirmed} label="같은 종이예요" accessibilityLabel="인쇄된 종이 ID가 위 ID와 같아요" onPress={()=>setConfirmed(v=>!v)}/>
    {pending?<><Notice>사진을 연결하지 못했어요. 다시 저장해 주세요.</Notice><Action icon="refresh-outline" label="다시 저장" accessibilityLabel="이 사진 다시 저장" disabled={!confirmed} loading={busy} onPress={()=>void run(()=>savePhoto(pending,sheet))}/></>:<Action icon="camera-outline" label={phase==='night'?'밤 사진':'아침 사진'} accessibilityLabel={phase==='night'?'인쇄한 종이 밤 사진 찍기':'같은 종이 아침 사진 찍기'} disabled={!confirmed} loading={busy} onPress={()=>void take()}/>}
    {denied?<Link label="카메라 설정 열기" onPress={()=>void Linking.openSettings()}/>:null}
   </>:null}
  </>:null}
  <Copy muted variant="caption">기기에만 보관 · 앱 내보내기 제외 · 보상 없음</Copy>
  {infoOpen?<View style={{gap:8}}>
   {sheet?<><Copy variant="caption">전체 종이 ID {sheet.id}</Copy><Copy muted variant="caption">종이 번호는 날짜와 ID 끝 6자리예요. 짧은 번호가 같아도 다른 종이일 수 있으니, 같은 종이인지 확인할 때는 인쇄된 전체 ID를 비교해 주세요.</Copy></>:null}
   <Copy muted variant="caption">앱 JSON 백업으로는 복구할 수 없고, 앱 JSON을 복원해도 이 기록은 그대로 남아요. 아이폰 자체 백업에 포함될 수 있지만 복원을 보장하지 않아요.</Copy>
   <Copy muted variant="caption">사진을 서버로 보내거나 보상을 지급하지 않아요. 직접 공유할 때는 선택한 대상으로 양식이 전달돼요.</Copy>
   {phase==='night'?<Copy muted variant="caption">{Platform.OS==='web'?'새 창의 양식 인쇄 버튼을 눌러 주세요.':'직접 인쇄가 어려우면 HTML 양식을 저장·공유해 인쇄해 주세요.'} 밤마다 자동으로 출력하지 않으며 실제 출력 성공은 확인하지 않아요.</Copy>:null}
  </View>:null}
 </CardView>;
}
