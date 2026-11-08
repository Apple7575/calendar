import React,{useEffect,useState} from 'react';
import {AppState,Platform,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../../lib/supabase';
import {alertToSend,KRW_PER_USD,kstDayKey,loadAiUsage,loadAiUsageState,MONTHLY_ALERT_KRW,type AiUsageSummary} from '../../lib/aiUsage';
import {CardView,Copy,LoadingState,Notice,Page} from './ui';

/**
 * BL-22 (결정 #19): 설정 탭 "AI 사용·비용". 숫자는 서버가 센 것(ai_usage)을 읽기만 한다.
 * 집계가 없거나 실패해도 AI 기능은 그대로 쓰고, 이 화면만 "아직 집계 없음"으로 보인다.
 */
export function AiUsagePanel({summary,loading,failed=false}:{summary:AiUsageSummary|null;loading:boolean;failed?:boolean}){
 if(loading)return <LoadingState label="AI 사용량을 불러오는 중"/>;
 if(!summary&&failed)return <CardView><Copy variant="section">불러오지 못했어요</Copy><Copy muted>AI 사용량을 지금 읽을 수 없어요. 잠시 뒤 다시 열어 주세요. AI 기능은 그대로 쓸 수 있어요.</Copy></CardView>;
 if(!summary)return <CardView><Copy variant="section">아직 집계 없음</Copy><Copy muted>서버가 AI 사용을 세기 시작하면 여기에 오늘 횟수와 이번 달 비용이 보여요. AI 기능은 그대로 쓸 수 있어요.</Copy></CardView>;
 return <View style={{gap:12}}>
  {summary.warnings.length?<Notice tone="warning">{summary.warnings.join(' · ')} — 상한의 80%를 넘었어요.</Notice>:null}
  <CardView><Copy variant="section">이번 달 비용</Copy><Copy size={24} weight="800">약 {summary.monthKrw.toLocaleString('ko-KR')}원</Copy>
   <Copy muted size={12}>{`API 정가로 환산한 값이라 실제 청구액이 아니에요. 1달러 ${KRW_PER_USD.toLocaleString('ko-KR')}원으로 계산했어요(추정). 알림선 ${MONTHLY_ALERT_KRW.toLocaleString('ko-KR')}원은 제안 값이에요.`}</Copy></CardView>
  <CardView><Copy variant="section">오늘 기능별 횟수</Copy>
   {summary.features.map(f=><View key={f.fn} style={{flexDirection:'row',justifyContent:'space-between'}}><Copy>{f.label}</Copy><Copy weight={f.warn?'800':'500'}>{f.limit===null?`${f.today}회`:`${f.today}/${f.limit}회`}</Copy></View>)}
   <Copy muted size={12}>{summary.features.some(f=>f.enforce)?'상한(제안)에 닿은 기능은 내일까지 쉬어요.':'상한은 제안 값이에요. 지금은 세기만 하고 막지 않아요.'}</Copy></CardView>
 </View>;
}

export function AiUsageScreen(){
 const [summary,setSummary]=useState<AiUsageSummary|null>(null),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false);
 useEffect(()=>{let alive=true;void loadAiUsageState(supabase).then(r=>{if(!alive)return;setSummary(r.summary);setFailed(r.failed);setLoading(false);void notifyAiUsageOnce(r.summary);});return()=>{alive=false};},[]);
 return <Page title="AI 사용·비용"><AiUsagePanel summary={summary} loading={loading} failed={failed}/></Page>;
}

const ALERT_KEY='aiUsage.alertDay';
type AlertDeps={getItem:(k:string)=>Promise<string|null>;setItem:(k:string,v:string)=>Promise<void>;notify:(body:string)=>Promise<void>;today:string};
async function localNotify(body:string){
 const Notifications=require('expo-notifications');
 await Notifications.scheduleNotificationAsync({content:{title:'AI 사용량 알림',body},trigger:null});
}
/** 상한 80%를 넘으면 하루 한 번만 로컬 알림. 실패해도 던지지 않는다. */
export async function notifyAiUsageOnce(summary:AiUsageSummary|null,deps?:AlertDeps){
 try{
  const d=deps??{getItem:k=>AsyncStorage.getItem(k),setItem:(k,v)=>AsyncStorage.setItem(k,v),notify:localNotify,today:kstDayKey()};
  const body=alertToSend(summary,await d.getItem(ALERT_KEY),d.today);
  if(!body)return;
  await d.setItem(ALERT_KEY,d.today);
  await d.notify(body);
 }catch{/* 알림은 덤이다 */}
}

/** 앱이 앞으로 올 때 한 번 확인한다. RootNavigator의 다른 게이트 옆에 둔다. 웹에서는 아무것도 하지 않는다. */
export function AiUsageAlertGate(){
 useEffect(()=>{
  if(Platform.OS==='web')return;
  const check=()=>{void loadAiUsage(supabase).then(s=>notifyAiUsageOnce(s));};
  check();
  const sub=AppState.addEventListener('change',s=>{if(s==='active')check();});
  return()=>sub.remove();
 },[]);
 return null;
}
