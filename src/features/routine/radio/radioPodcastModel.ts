import type {LongProgram} from '../../../lib/longRadio';
import {collectionOf} from '../radioPodcast';

/**
 * Pure display logic for the podcast-style long radio screens.
 *
 * Progress is saved by radioProgressStore (AsyncStorage 'radio.progress.v1'): per episode id,
 * `pos` = sentence index to resume from (0-based, same unit as the player's `index`), `furthest` = most sentences
 * reached (player index + 1, or the total once the last sentence finishes) and `at` (ms). Done = furthest >= total.
 * Saved values are untrusted: `parseRadioProgress` parses them defensively (an older `heard` field reads as furthest).
 *
 * Seconds: progress is sentence-count based, so seconds are the episode's known approximate duration
 * (`durationSeconds`, e.g. "약 3분") scaled by furthest / sentences. Without a duration we assume
 * FALLBACK_SENTENCE_SEC per sentence. These are approximations, never exact clip lengths.
 */
export type EpisodeProgressRecord={pos:number;furthest:number;at:number};
export type RadioProgress=Record<string,EpisodeProgressRecord|undefined>;
export type PillState='new'|'listening'|'done';
export type EpisodeProgress={state:PillState;fraction:number;totalSec:number;remainingSec:number;elapsedSec:number};

export const FALLBACK_SENTENCE_SEC=6;
export const SCROLL_HIDE_PX=12;
/** Upper bound for any saved count; real episodes are far shorter. */
const MAX_COUNT=100000;
const count=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.min(Math.max(Math.floor(v),0),MAX_COUNT):0;

export function parseRadioProgress(raw:unknown):RadioProgress{
 const out:RadioProgress={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [id,v] of Object.entries(raw as Record<string,unknown>)){
  if(!v||typeof v!=='object'||!id)continue;
  const r=v as {pos?:unknown;furthest?:unknown;heard?:unknown;at?:unknown};
  const furthest=count(r.furthest??r.heard),pos=count(r.pos);
  if(furthest<=0&&pos<=0)continue;
  out[id]={pos,furthest:Math.max(furthest,pos),at:typeof r.at==='number'&&Number.isFinite(r.at)?r.at:0};
 }
 return out;
}

export function episodeProgress(program:LongProgram,progress:RadioProgress):EpisodeProgress{
 const total=program.sentences.length,totalSec=program.durationSeconds??total*FALLBACK_SENTENCE_SEC;
 const heard=Math.min(Math.max(progress[program.id]?.furthest??0,0),total);
 const fraction=total?heard/total:0,state:PillState=heard<=0?'new':heard>=total?'done':'listening';
 const elapsedSec=Math.round(totalSec*fraction);
 return {state,fraction,totalSec,elapsedSec,remainingSec:Math.max(totalSec-elapsedSec,0)};
}

/** Sentence index to start from: the saved position while listening (clamped), else the beginning. */
export function resumeIndex(program:LongProgram,progress:RadioProgress):number{
 const total=program.sentences.length;
 if(!total)return 0;
 const state=episodeProgress(program,progress).state,pos=progress[program.id]?.pos??0;
 // 듣는 중이면 그 자리, 다 들은 회차를 다시 듣다 멈췄으면(pos>0) 그 자리. 다 들음 직후(pos 0)·처음은 0.
 if(state==='new'||state==='done'&&pos<=0)return 0;
 return Math.min(Math.max(pos,0),total-1);
}

const stateOf=(p:LongProgram,progress:RadioProgress)=>episodeProgress(p,progress).state;

/**
 * "이어 듣기": every episode being listened to (most recent first); then, for each program group (collectionOf) with
 * progress, the next unheard episode after its furthest-in-list finished one (groups by recency); then each untouched
 * group's first episode, in list order. No duplicates.
 */
export function continueList(programs:LongProgram[],progress:RadioProgress,limit=6):LongProgram[]{
 const groups=new Map<string,LongProgram[]>();
 for(const p of programs){const k=collectionOf(p);groups.set(k,[...(groups.get(k)??[]),p])}
 const at=(p:LongProgram)=>progress[p.id]?.at??0;
 const listening=programs.filter(p=>stateOf(p,progress)==='listening').sort((a,b)=>at(b)-at(a));
 const nexts:{p:LongProgram;at:number}[]=[],fresh:LongProgram[]=[];
 for(const eps of groups.values()){
  const touched=eps.filter(e=>stateOf(e,progress)!=='new');
  if(!touched.length){fresh.push(eps[0]);continue}
  const recent=Math.max(...touched.map(at));
  const lastDone=eps.map(e=>stateOf(e,progress)).lastIndexOf('done');
  if(lastDone<0)continue;
  const next=eps.slice(lastDone+1).find(e=>stateOf(e,progress)==='new');
  if(next)nexts.push({p:next,at:recent});
 }
 nexts.sort((a,b)=>b.at-a.at);
 const out:LongProgram[]=[];
 for(const p of [...listening,...nexts.map(n=>n.p),...fresh])if(!out.includes(p))out.push(p);
 return out.slice(0,limit);
}

/** "새로 나온": episodes never started. Newer episodes are later in the list, so they come first. */
export function newEpisodes(programs:LongProgram[],progress:RadioProgress,limit=5):LongProgram[]{
 return programs.filter(p=>stateOf(p,progress)==='new').reverse().slice(0,limit);
}

const minutes=(sec:number)=>Math.max(1,Math.round(sec/60));
export function pillLabel({state,remainingSec,totalSec}:{state:PillState;remainingSec:number;totalSec:number}):string{
 if(state==='done')return '다 들음';
 if(state==='listening')return remainingSec<60?'1분 미만':`${minutes(remainingSec)}분 남음`;
 return totalSec<60?'1분 미만':`${minutes(totalSec)}분`;
}

const clock=(sec:number)=>{const s=Math.max(0,Math.floor(sec));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
export function timeLabels(positionSec:number,totalSec:number){
 const pos=Math.min(Math.max(positionSec,0),Math.max(totalSec,0));
 return {elapsed:clock(pos),remaining:`-${clock(Math.max(totalSec,0)-pos)}`};
}

/** Chapter-bar boundaries as ratios 0..1 (n+1 values: 0, ..., 1). Pass a count (equal) or per-sentence durations. */
export function segmentBounds(input:number|readonly number[]):number[]{
 const parts=typeof input==='number'?Array.from({length:Math.max(0,Math.floor(input))},()=>1):input.map(d=>Math.max(0,d));
 const sum=parts.reduce((a,b)=>a+b,0),weights=sum>0?parts:parts.map(()=>1),total=sum>0?sum:parts.length;
 const out=[0];let acc=0;
 for(const w of weights){acc+=w;out.push(acc/total)}
 if(out.length>1)out[out.length-1]=1;else out.push(1);
 return out;
}

/** Episodes after `currentId` in the program (collection) — the "계속 재생" list. Unknown id gives []. */
export function nextInQueue(program:{episodes:LongProgram[]},currentId:string):LongProgram[]{
 const i=program.episodes.findIndex(e=>e.id===currentId);
 return i<0?[]:program.episodes.slice(i+1);
}

export type ScrollHideState={hidden:boolean;acc:number};
/** Hide bottom controls after >12px of same-direction scroll (down hides, up shows); edges always show. */
export function scrollHideReducer(state:ScrollHideState,{y,dy,contentHeight,viewport}:{y:number;dy:number;contentHeight:number;viewport:number}):ScrollHideState{
 if(y<=0||contentHeight<=viewport||y+viewport>=contentHeight-1)return {hidden:false,acc:0};
 if(dy===0)return state;
 const acc=state.acc!==0&&Math.sign(state.acc)!==Math.sign(dy)?dy:state.acc+dy;
 if(acc>SCROLL_HIDE_PX)return {hidden:true,acc:0};
 if(acc<-SCROLL_HIDE_PX)return {hidden:false,acc:0};
 return {hidden:state.hidden,acc};
}

/** Full player: approximate clock for the current sentence (episode seconds scaled by index / sentences). */
export function playerClock(program:LongProgram,index:number){
 const total=program.sentences.length,totalSec=program.durationSeconds??total*FALLBACK_SENTENCE_SEC;
 const at=total?Math.min(Math.max(index,0),total)/total:0,positionSec=totalSec*at;
 return {...timeLabels(positionSec,totalSec),positionSec,totalSec,remainingSec:Math.max(totalSec-positionSec,0)};
}
/** Queue line: "30문장 · 3분" (the episode tag is already on the card above). */
export const queueMeta=(p:LongProgram)=>`${p.sentences.length}${p.unit??'문장'} · ${pillLabel(episodeProgress(p,{}))}`;

/** Swipe on the full player's handle: down far enough (80) or fast enough minimises it. dy px, vy px/ms. */
export const MINIMIZE_PX=80,SWIPE_FAST=0.8;
export const shouldMinimize=(dy:number,vy:number)=>dy>=MINIMIZE_PX||(vy>=SWIPE_FAST&&dy>12);
/** Swipe on the mini player: to the left far enough or fast enough closes it (stops the radio). */
export const shouldCloseMini=(dx:number,vx:number)=>dx<=-MINIMIZE_PX||(vx<=-SWIPE_FAST&&dx<-12);

