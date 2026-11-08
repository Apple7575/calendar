import AsyncStorage from '@react-native-async-storage/async-storage';
import {SPEECH_PROFILES,type SpeechProfile} from './speechOptions';

/**
 * BL-33 ④: 말하기 인식 시험대(0원). 정해 둔 문장을 같은 곳·같은 거리에서 v1·v2로 한 번씩 읽고, 글자 오류율(CER)을 비교한다.
 * 녹음 파일을 다시 돌리지 않고 마이크로 직접 읽는다: v2의 핵심 변화(오디오 mode)는 소리를 받을 때 일어나서 파일로는 잴 수 없다.
 * 힌트는 실제 말하기처럼 "질문"에서만 뽑는다(정답 문장을 힌트로 주면 v2가 부풀려진다). 질문과 문장에 같이 있는 낱말
 * ('오늘'·'공부'·'週末')은 v2만 힌트 덕을 본다. 실제 말하기에서도 질문 낱말이 답에 나오므로 그대로 둔다(Theo 리뷰, 결과 보고에 적는다).
 * 일본어는 같은 말을 한자·가나로 다르게 적어도 오류로 센다(두 설정에 똑같이 적용).
 * 남기는 것: 숫자만(CER·글자 수·다시 시작·틈). 이 기기 안에, 최근 MAX_RESULTS개. 서버·AI를 부르지 않는다.
 */
export type BenchLang='ko-KR'|'ja-JP';
export type BenchScript={id:string;lang:BenchLang;question:string;text:string};
export const BENCH_SCRIPTS:readonly BenchScript[]=[
 {id:'ko-day',lang:'ko-KR',question:'오늘 하루 공부는 어떻게 보냈나요?',
  text:'오늘은 아침에 일찍 일어나서 물을 한 잔 마시고 영어 단어를 복습했어요. 점심을 먹은 뒤에는 전기 기사 실기 문제를 풀었고, 틀린 문제는 노트에 다시 정리했어요. 저녁에는 친구와 통화하면서 내일 공부 계획을 이야기했어요.'},
 {id:'ja-weekend',lang:'ja-JP',question:'週末は何をしましたか？',
  text:'週末は近くの公園を散歩しました。天気がよくて、たくさんの人が犬と一緒に歩いていました。帰りにパン屋でパンを買って、家でコーヒーと一緒に食べました。'},
];
export type BenchCondition='quiet-near'|'noisy-near'|'quiet-far'|'noisy-far';
export const BENCH_CONDITIONS:readonly {id:BenchCondition;label:string;how:string}[]=[
 {id:'quiet-near',label:'조용·가까이',how:'조용한 곳에서 폰을 입에서 한 뼘 안에 들고'},
 {id:'noisy-near',label:'잡음·가까이',how:'TV나 음악을 켜 두고 폰을 한 뼘 안에 들고'},
 {id:'quiet-far',label:'조용·멀리',how:'조용한 곳에서 폰을 책상에 두고 한 걸음(약 1m) 떨어져서'},
 {id:'noisy-far',label:'잡음·멀리',how:'TV나 음악을 켜 두고 폰을 책상에 두고 한 걸음 떨어져서'},
];

/** 띄어쓰기·문장 부호를 빼고, 영문은 소문자로. 한국어·일본어는 글자 단위로 센다. */
export function benchNormalize(text:string){
 return [...text.normalize('NFC').toLowerCase()].filter(ch=>/[\p{L}\p{N}]/u.test(ch)).join('');
}
/** 글자 편집 거리. */
export function editDistance(a:string,b:string){
 const x=[...a],y=[...b];
 let prev=Array.from({length:y.length+1},(_,j)=>j);
 for(let i=1;i<=x.length;i++){
  const cur=[i];
  for(let j=1;j<=y.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));
  prev=cur;
 }
 return prev[y.length];
}
/** 글자 오류율 = (바뀐 + 빠진 + 더한 글자) ÷ 정답 글자 수. 0이 완벽, 1을 넘을 수도 있다. */
export function cer(reference:string,heard:string){
 const ref=benchNormalize(reference),hyp=benchNormalize(heard);
 return ref.length?editDistance(ref,hyp)/ref.length:hyp.length?1:0;
}

export type BenchResult={at:string;profile:SpeechProfile;condition:BenchCondition;scriptId:string;cer:number;refChars:number;heardChars:number;restarts:number;gapsMs:number[]};
const KEY='speech.bench';
export const MAX_RESULTS=60;
const isResult=(r:unknown):r is BenchResult=>{
 const x=r as BenchResult|null;
 const n=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 return !!x&&typeof x.at==='string'&&SPEECH_PROFILES.includes(x.profile)&&BENCH_CONDITIONS.some(c=>c.id===x.condition)&&BENCH_SCRIPTS.some(s=>s.id===x.scriptId)
  &&n(x.cer)&&n(x.refChars)&&n(x.heardChars)&&n(x.restarts)&&Array.isArray(x.gapsMs)&&x.gapsMs.every(n);
};
export async function loadBench():Promise<BenchResult[]>{
 try{const raw=await AsyncStorage.getItem(KEY);const list=raw?JSON.parse(raw):[];return Array.isArray(list)?list.filter(isResult):[]}catch{return []}
}
export async function saveBench(result:BenchResult){
 try{const list=await loadBench();await AsyncStorage.setItem(KEY,JSON.stringify([...list,result].slice(-MAX_RESULTS)))}catch{}
}

const pct=(n:number)=>`${Math.round(n*100)}%`;
/** 조건·언어마다 v2와 v1의 평균 CER 한 줄. 예) "시험 조용·멀리 · 한국어: v2 8%(2회) · v1 21%(1회)" */
export function benchLines(list:BenchResult[]):string[]{
 const lines:string[]=[];
 for(const c of BENCH_CONDITIONS)for(const s of BENCH_SCRIPTS){
  const parts=SPEECH_PROFILES.flatMap(p=>{
   const rows=list.filter(r=>r.condition===c.id&&r.scriptId===s.id&&r.profile===p);
   return rows.length?[`${p} ${pct(rows.reduce((n,r)=>n+r.cer,0)/rows.length)}(${rows.length}회)`]:[];
  });
  if(parts.length)lines.push(`시험 ${c.label} · ${s.lang==='ko-KR'?'한국어':'일본어'}: ${parts.join(' · ')}`);
 }
 return lines;
}
