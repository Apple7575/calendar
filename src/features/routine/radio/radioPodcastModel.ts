import type {LongProgram} from '../../../lib/longRadio';
import {collectionOf} from '../radioPodcast';

/**
 * Pure display logic for the podcast-style long radio screens.
 *
 * Progress: the app does not persist listening progress anywhere today (longRadioPlayer keeps only the live
 * `index`; "Nothing is saved"). The storage format is therefore not touched here. `RadioProgress` is the plain
 * shape the screens hand in: per episode id, how many sentences were heard (`heard`, same unit as the player's
 * `index`) and when (`at`, ms). `parseRadioProgress` turns an unknown stored value into that shape defensively.
 *
 * Seconds: progress is sentence-count based, so seconds are the episode's known approximate duration
 * (`durationSeconds`, e.g. "약 3분") scaled by heard / sentences. Without a duration we assume
 * FALLBACK_SENTENCE_SEC per sentence. These are approximations, never exact clip lengths.
 */
export type EpisodeProgressRecord={heard:number;at:number};
export type RadioProgress=Record<string,EpisodeProgressRecord|undefined>;
export type PillState='new'|'listening'|'done';
export type EpisodeProgress={state:PillState;fraction:number;totalSec:number;remainingSec:number;elapsedSec:number};

export const FALLBACK_SENTENCE_SEC=6;
export const SCROLL_HIDE_PX=12;

export function parseRadioProgress(raw:unknown):RadioProgress{
 const out:RadioProgress={};
 if(!raw||typeof raw!=='object')return out;
 for(const [id,v] of Object.entries(raw as Record<string,unknown>)){
  const r=v as {heard?:unknown;at?:unknown}|null;
  if(r&&typeof r.heard==='number'&&Number.isFinite(r.heard)&&r.heard>0)out[id]={heard:Math.floor(r.heard),at:typeof r.at==='number'&&Number.isFinite(r.at)?r.at:0};
 }
 return out;
}

export function episodeProgress(program:LongProgram,progress:RadioProgress):EpisodeProgress{
 const total=program.sentences.length,totalSec=program.durationSeconds??total*FALLBACK_SENTENCE_SEC;
 const heard=Math.min(Math.max(progress[program.id]?.heard??0,0),total);
 const fraction=total?heard/total:0,state:PillState=heard<=0?'new':heard>=total?'done':'listening';
 const elapsedSec=Math.round(totalSec*fraction);
 return {state,fraction,totalSec,elapsedSec,remainingSec:Math.max(totalSec-elapsedSec,0)};
}

const stateOf=(p:LongProgram,progress:RadioProgress)=>episodeProgress(p,progress).state;

/**
 * "이어 듣기": per program group (collectionOf) pick one episode: the one being listened to, else the next unheard
 * episode after the most recently touched one; groups with no record offer their first episode.
 * Groups with records come first (most recent first), untouched groups after, in list order.
 */
export function continueList(programs:LongProgram[],progress:RadioProgress,limit=6):LongProgram[]{
 const groups=new Map<string,LongProgram[]>();
 for(const p of programs){const k=collectionOf(p);groups.set(k,[...(groups.get(k)??[]),p])}
 const touched:{p:LongProgram;at:number}[]=[],fresh:LongProgram[]=[];
 for(const eps of groups.values()){
  let last:LongProgram|undefined;
  for(const e of eps){const r=progress[e.id];if(r&&r.heard>0&&(!last||r.at>=progress[last.id]!.at))last=e}
  if(!last){fresh.push(eps[0]);continue}
  const at=progress[last.id]!.at;
  if(stateOf(last,progress)==='listening'){touched.push({p:last,at});continue}
  const next=eps.slice(eps.indexOf(last)+1).find(e=>stateOf(e,progress)==='new');
  if(next)touched.push({p:next,at});
 }
 touched.sort((a,b)=>b.at-a.at);
 return [...touched.map(t=>t.p),...fresh].slice(0,limit);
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
