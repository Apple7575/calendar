import type {RoutineData} from './routineModel';
import {featureSwitches,type FeatureSwitches} from './featureSwitches';

/**
 * 규칙 끄기 (BL-25, 대표님 결정 #27·#32). 잠금·약속·돈 규칙도 끄기 스위치로 멈출 수 있다.
 * - 끄면 그 시각부터 그 규칙의 새 보상·벌점만 멈춘다. 이미 받은 보상과 낸 벌점은 되돌리지 않는다.
 * - 나중에 정산하는 규칙(약속·이자·예치금·예약 보상)은 끈 기간을 기록(ruleOff)에 남기고, 다시 켜도 그 기간에 걸린 몫은
 *   정산하지 않는다(몰아서 계산하지 않음). 끈 기간이 아직 열려 있으면(to 없음) 지금도 꺼진 것으로 본다.
 * - 잠금(차단)은 건드리지 않는다(결정 #32 A). lockPenalty는 긴급 해제의 돈 벌점만 멈춘다.
 * 저장된 값은 믿지 않는다: 모양이 틀린 줄은 없는 것으로 읽고, 불러오기를 막지 않는다.
 */
export const RULE_KEYS=['quitPenalty','lockPenalty','promise','stake','interest','reservation','smallGoal'] as const;
export type RuleKey=typeof RULE_KEYS[number];
export type RuleOffPeriod={rule:RuleKey;from:number;to?:number};
const MAX_PERIODS=100;
const time=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const isRule=(k:unknown):k is RuleKey=>typeof k==='string'&&(RULE_KEYS as readonly string[]).includes(k);

export function readRuleOff(data:RoutineData):RuleOffPeriod[]{
 const raw=(data as {ruleOff?:unknown}).ruleOff;if(!Array.isArray(raw))return [];
 const out:RuleOffPeriod[]=[];
 for(const p of raw as Partial<RuleOffPeriod>[]){
  if(!p||typeof p!=='object'||!isRule(p.rule)||!time(p.from))continue;
  if(p.to!==undefined&&!(time(p.to)&&p.to>=p.from))continue;
  out.push(p.to===undefined?{rule:p.rule,from:p.from}:{rule:p.rule,from:p.from,to:p.to});
 }
 return out;
}
/** 지금 스위치가 꺼져 있는지. */
export const ruleLiveOff=(rule:RuleKey,v:FeatureSwitches=featureSwitches())=>v[rule]===false;
/** 시각 t에 이 규칙이 꺼져 있었는지(지금 꺼져 있거나, 남겨 둔 끈 기간 안). */
export function ruleOffAt(data:RoutineData,rule:RuleKey,t:number,v?:FeatureSwitches){
 if(ruleLiveOff(rule,v))return true;
 return readRuleOff(data).some(p=>p.rule===rule&&t>=p.from&&(p.to===undefined||t<=p.to));
}
/** 기간 [from, to] 중 한 번이라도 꺼져 있었는지. */
export function ruleOffDuring(data:RoutineData,rule:RuleKey,from:number,to:number,v?:FeatureSwitches){
 if(ruleLiveOff(rule,v))return true;
 return readRuleOff(data).some(p=>p.rule===rule&&p.from<=to&&(p.to===undefined||p.to>=from));
}
/**
 * 스위치와 기록을 맞춘다: 꺼졌는데 열린 기간이 없으면 연다, 켜졌는데 열린 기간이 있으면 닫는다. 바뀐 것이 없으면 같은 객체.
 * 깨진 줄은 이때 버린다. 오래된 닫힌 기간부터 버려 최대 100줄.
 */
export function syncRuleOff(data:RoutineData,now=Date.now(),v:FeatureSwitches=featureSwitches()):RoutineData{
 const raw=(data as {ruleOff?:unknown}).ruleOff,list=readRuleOff(data);let changed=raw!==undefined&&(!Array.isArray(raw)||list.length!==raw.length);
 for(const rule of RULE_KEYS){
  const open=list.findIndex(p=>p.rule===rule&&p.to===undefined);
  if(ruleLiveOff(rule,v)&&open<0){list.push({rule,from:now});changed=true;}
  else if(!ruleLiveOff(rule,v)&&open>=0){list[open]={rule,from:list[open].from,to:Math.max(list[open].from,now)};changed=true;}
 }
 if(!changed)return data;
 while(list.length>MAX_PERIODS){const i=list.findIndex(p=>p.to!==undefined);list.splice(i<0?0:i,1);}
 if(!list.length){const {ruleOff:_gone,...rest}=data as RoutineData&{ruleOff?:unknown};return rest as RoutineData;}
 return {...data,ruleOff:list};
}
