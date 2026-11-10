import AsyncStorage from '@react-native-async-storage/async-storage';
import {RECALL_QUESTIONS,type RecallQuestion} from '../../supabase/functions/_shared/recall';
import {kstDayKey} from './aiUsage';
import {localRecallQuestions,MORNING_RECALL_AI_DEFAULT,morningRecallQuestions,validateRecallQuestions,type MorningRecallInput} from './morningRecall';
import {supabase} from './supabase';

/**
 * BL-96 아침 회상의 AI 호출. 하루 1회이고 날짜는 서버 집계와 같은 KST 자정 기준이다(4시에 바뀌는 루틴 날이 아니다).
 * 호출 전에 "오늘 시도함"을 먼저 저장해서, 앱이 죽어도 같은 날 두 번 돈이 들지 않는다.
 * 어떤 실패든 로컬 질문으로 끝나고 그날은 다시 부르지 않는다.
 */
export type MorningRecallResult={source:'ai'|'local';questions:RecallQuestion[]};
type DayRecord={day:string;questions:RecallQuestion[]|null};

const KEY='morning-recall-ai-v1:';
const TIMEOUT_MS=30000;
let inflight:Promise<MorningRecallResult>|null=null;

async function ask(input:MorningRecallInput):Promise<unknown>{
 const controller=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;
 const late=new Promise<never>((_,no)=>{timer=setTimeout(()=>{controller.abort();no(new Error('timeout'));},TIMEOUT_MS);});
 try{
  const {data,error}=await Promise.race([supabase.functions.invoke('handwriting-study',{body:{mode:'recall',subject:input.subject,lines:input.lines},signal:controller.signal}),late]);
  if(error)throw error;
  return data;
 }finally{clearTimeout(timer);}
}

async function run(input:MorningRecallInput,now:number):Promise<MorningRecallResult>{
 const local:MorningRecallResult={source:'local',questions:morningRecallQuestions(input)};
 if(!MORNING_RECALL_AI_DEFAULT||input.lines.length<RECALL_QUESTIONS)return local;
 try{
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||!user)return local;
  const key=KEY+user.id,day=kstDayKey(now);
  const raw=await AsyncStorage.getItem(key);
  const saved=raw?JSON.parse(raw) as DayRecord:null;
  if(saved?.day===day){
   if(!saved.questions)return local;
   try{return {source:'ai',questions:validateRecallQuestions({questions:saved.questions},input.lines)};}catch{return local;}
  }
  await AsyncStorage.setItem(key,JSON.stringify({day,questions:null} satisfies DayRecord));
  const questions=validateRecallQuestions(await ask(input),input.lines);
  await AsyncStorage.setItem(key,JSON.stringify({day,questions} satisfies DayRecord)).catch(()=>{});
  return {source:'ai',questions};
 }catch{return local;}
}

export function loadMorningRecall(input:MorningRecallInput,now:number=Date.now()):Promise<MorningRecallResult>{
 if(inflight)return inflight;
 inflight=run(input,now).finally(()=>{inflight=null;});
 return inflight;
}
