import type AsyncStorageType from '@react-native-async-storage/async-storage';
import {useEffect,useSyncExternalStore} from 'react';

/**
 * 끄기 스위치 (BL-19·BL-21·BL-25, 대표님 결정 #26·#27). OTA를 쓰지 않으므로 문제가 생기면 빌드 없이 끌 길이 여기뿐이다.
 * 켜짐 = 기기 스위치 켜짐 AND 원격(Supabase feature_flags) 켜짐. 원격은 끄기만 할 수 있다.
 * - 기기 값: routine.features.v1. 깨졌거나 없으면 항목의 기본값(모두 켜짐 = 지금까지와 같다).
 * - 원격 값: routine.features.remote.v1에 받아 둔 마지막 값. 오프라인이거나 받은 적이 없으면 원격은 아무것도 끄지 않는다.
 *   새로 받은 원격 값은 저장만 하고 다음 실행 때 적용한다(공부·보상 화면 중간에 기능이 바뀌지 않게).
 * 백업·기록 저장 모양과 무관하다(기기에만 저장). 규칙을 끈 기간은 기록 쪽(ruleOff)에 따로 남긴다.
 */
export type SwitchKind='feature'|'rule';
type SwitchInfo={kind:SwitchKind;title:string;description:string;row:boolean};
export const SWITCHES={
 nowCard:{kind:'feature',title:'홈 지금 할 일 카드',description:'내 순서대로 지금 할 일을 맨 위에 보여 줘요. 끄면 예전 카드예요.',row:true},
 threeMore:{kind:'feature',title:'3분만 더 하고 마치기',description:'벌점이 붙는 마치기 앞에 하루 한 번 보여요.',row:true},
 recall:{kind:'feature',title:'3줄 꺼내기',description:'공부를 마칠 때 3줄을 쓰고, 1·3·7·30일 뒤 다시 떠올려요. 끄면 쓴 노트는 그대로 두고 화면만 숨겨요.',row:true},
 issueFixed:{kind:'feature',title:'고쳐진 카드 알림',description:'확인 필요로 표시한 카드가 고쳐지면 카드에 바뀐 칸을 보여 줘요.',row:true},
 verbPairs:{kind:'feature',title:'자동사·타동사 짝',description:'카드 뒷면에 짝 단어와 を·が 한 줄을 보여 줘요. 누르면 짝 단어 소리가 나요.',row:true},
 goalVoice:{kind:'feature',title:'내 목소리로 듣는 목표 이유',description:'목표를 만들거나 고칠 때 이유를 15초까지 녹음하고, 긴급 해제 화면에서 눌러 들어요. 녹음은 우리 서버로 보내지 않아요. 끄면 녹음 줄과 듣기 버튼이 숨겨지고 녹음은 그대로예요.',row:true},
 goalWrap:{kind:'feature',title:'목표 끝맺음 한 장',description:'목표를 끝낼 때 기간·공부한 날·총 시간을 한 장으로 보여 줘요. 끄면 바로 끝내요.',row:true},
 japaneseQuiz:{kind:'feature',title:'문장 문제',description:'학습 > 단어에 일본어 문장 문제 5개 줄이 생겨요. 끄면 줄과 화면을 숨기고 푼 기록은 그대로예요.',row:true},
 useGate:{kind:'feature',title:'앱 열기 전 관문',description:'시간 사용을 켜도 제한 앱은 관문(두 손가락 30초 또는 단어 10장 보기)을 지나야 정한 분만큼 열려요. 끄면 예전처럼 바로 열려요.',row:true},
 commuteRadio:{kind:'feature',title:'통근 라디오',description:'학습 > 단어에서 오늘 복습 카드의 일본어 녹음을 단어 → 예문 순서로 이어 들어요. 화면을 꺼도 계속 나요.',row:true},
 reviewBalance:{kind:'feature',title:'복습 분량 고르게',description:'복습이 한 날에 몰리지 않게 다음 복습일을 조금 조정하고, 많이 쌓인 날은 일부를 1~3일 뒤로 나눠요. 끄면 예전처럼 계산해요.',row:true},
 longRadio:{kind:'feature',title:'긴 라디오',description:'학습 > 단어에서 문장별 음성으로 된 긴 일본어 글을 이어 들어요. 듣기 전에 어려운 단어를 먼저 봐요. 화면을 꺼도 계속 나요.',row:true},
 wordGrade:{kind:'feature',title:'단어 버튼별 초 보상',description:'좋음 1초 · 쉬움 2초. 끄면 새 초만 멈추고 10장 보상은 그대로예요.',row:true},
 // 규칙 (결정 #27): 끄면 그때부터 새 보상·벌점만 멈춘다. 계산은 ruleSwitches.ts.
 quitPenalty:{kind:'rule',title:'공부 중간에 마치면 벌점',description:'끄면 단계 전에 마쳐도 벌점(분·원)이 붙지 않아요.',row:true},
 lockPenalty:{kind:'rule',title:'긴급 해제 벌금',description:'끄면 긴급 해제의 돈 벌점만 멈춰요. 잠금(차단)과 휴대폰이 빼는 시간은 그대로예요. 차단까지 풀려면 설정 > 제한 앱과 권한 > 중단을 눌러요.',row:true},
 promise:{kind:'rule',title:'내일 약속 정산',description:'끄면 약속을 지켜도 놓쳐도 분·원이 오가지 않아요.',row:true},
 stake:{kind:'rule',title:'주간 예치금 정산',description:'끈 날이 낀 주의 예치금은 보너스 없이 건 만큼만 돌려받아요.',row:true},
 interest:{kind:'rule',title:'안 쓴 시간 이자',description:'끈 날에는 이자가 붙지 않아요.',row:true},
 reservation:{kind:'rule',title:'예약대로 시작 +5분',description:'끈 동안 예약대로 시작해도 +5분을 받지 않아요.',row:true},
 smallGoal:{kind:'rule',title:'작은 목표 시간 보상·차감',description:'끈 동안에는 작은 목표를 끝내도 놓쳐도 시간이 오가지 않아요. 면제권도 쓰지 않아요.',row:true},
} as const satisfies Record<string,SwitchInfo>;
export type SwitchKey=keyof typeof SWITCHES;
export type FeatureSwitches=Record<SwitchKey,boolean>;
const KEYS=Object.keys(SWITCHES) as SwitchKey[];
export const switchKeys=(kind?:SwitchKind)=>KEYS.filter(k=>!kind||SWITCHES[k].kind===kind);
/** 설정 화면에 보이는 줄 [key, 제목, 설명]. 기능이 develop에 들어올 때 SWITCHES에 한 줄씩 더한다. */
export const FEATURE_SWITCH_ROWS=KEYS.filter(k=>SWITCHES[k].row).map(k=>[k,SWITCHES[k].title,SWITCHES[k].description] as const);

// 저장소는 쓸 때만 불러온다: 규칙 계산(ruleSwitches)이 이 파일을 쓰므로, 저장소가 없는 곳(테스트·계산)에서도 불러오기가 깨지지 않게.
const storage=():typeof AsyncStorageType=>require('@react-native-async-storage/async-storage').default;
const deviceKey='routine.features.v1',remoteKey='routine.features.remote.v1';
const allOn=()=>Object.fromEntries(KEYS.map(k=>[k,true])) as FeatureSwitches;
let device:FeatureSwitches=allOn(),remote:Partial<FeatureSwitches>={},value:FeatureSwitches=allOn();
let loading:Promise<void>|null=null;
let writes:Promise<void>=Promise.resolve();
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());
const combine=()=>{value=Object.fromEntries(KEYS.map(k=>[k,device[k]&&remote[k]!==false])) as FeatureSwitches;};
/** 지금 켜진 값(기기 AND 원격). 기능·규칙은 이것만 본다. */
export const featureSwitches=()=>value;
/** 설정 화면 스위치가 보여 줄 기기 값. */
export const deviceSwitches=()=>device;
/** 원격으로 꺼져 있는지(설정 화면에 "원격으로 꺼짐"을 보여 줄 때). */
export const remoteOff=(k:SwitchKey)=>remote[k]===false;
/** 지금 꺼진 규칙 목록. 설정의 "꺼진 규칙 N개"와 오늘 탭 칩이 쓴다. */
export const offRules=(v:FeatureSwitches=value)=>switchKeys('rule').filter(k=>!v[k]);
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)};};

const parse=(raw:string|null):Record<string,unknown>|null=>{try{const v=raw?JSON.parse(raw):null;return v&&typeof v==='object'&&!Array.isArray(v)?v:null;}catch{return null;}};
/** 기기 값 읽기: false로 적힌 것만 꺼짐, 나머지(없음·깨짐)는 켜짐. */
export const parseFeatureSwitches=(raw:string|null):FeatureSwitches=>{const v=parse(raw);return Object.fromEntries(KEYS.map(k=>[k,v?.[k]!==false])) as FeatureSwitches;};
/** 원격 값 읽기: 정확히 false인 아는 key만 남긴다. */
export const parseRemoteSwitches=(raw:string|null):Partial<FeatureSwitches>=>{const v=parse(raw);return Object.fromEntries(KEYS.filter(k=>v?.[k]===false).map(k=>[k,false]));};

export function loadFeatureSwitches(){
 return loading??(loading=Promise.resolve().then(()=>Promise.all([storage().getItem(deviceKey),storage().getItem(remoteKey)])).then(([d,r])=>{device=parseFeatureSwitches(d);remote=parseRemoteSwitches(r);combine();emit();}).catch(()=>{}));
}
export function setFeatureSwitch(name:SwitchKey,enabled:boolean){
 const task=writes.catch(()=>{}).then(async()=>{await loadFeatureSwitches();const next={...device,[name]:enabled};await storage().setItem(deviceKey,JSON.stringify(next));device=next;combine();emit();});writes=task;return task;
}
/** 원격 표에서 받은 값을 저장만 한다(지금 값은 그대로, 다음 실행 때 적용). */
export async function saveRemoteSwitches(rows:Partial<FeatureSwitches>){
 await storage().setItem(remoteKey,JSON.stringify(parseRemoteSwitches(JSON.stringify(rows))));
}
export function useFeatureSwitches(){const v=useSyncExternalStore(subscribe,featureSwitches,featureSwitches);useEffect(()=>{void loadFeatureSwitches()},[]);return v;}
export function useDeviceSwitches(){const v=useSyncExternalStore(subscribe,deviceSwitches,deviceSwitches);useEffect(()=>{void loadFeatureSwitches()},[]);return v;}
/** 테스트 전용: 저장소 없이 값을 바로 정한다. */
export function setSwitchesForTest(next:{device?:Partial<FeatureSwitches>;remote?:Partial<FeatureSwitches>}|null){
 device={...allOn(),...next?.device};remote={...next?.remote};loading=next?Promise.resolve():null;combine();emit();
}
