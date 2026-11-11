import {speakingRecords,spokenChars,type SpeakingRecord} from './speaking';
import {speakingTopic} from './speakingTopics';
import type {RoutineData} from './routineModel';

/** BL-85: what the coach pointed out the day before, shown once more the next day. Nothing is saved: it is read from the records. */
export type YesterdayFix={recordId:string;day:string;topicTitle:string;question:string;missed:string;missedKo?:string;followUp:string;label:string};

/** The last settled answer from the day just before `dayKey` that has a coach note. Older days and today's own answers are not shown. */
export function yesterdayFix(data:RoutineData,dayKey:string):YesterdayFix|null{
 const day=previousDay(dayKey);if(!day)return null;
 const rows=speakingRecords(data).filter(r=>r.day===day&&r.status==='settled'&&!!r.feedback?.missed?.trim());
 const r=rows[rows.length-1];if(!r||!r.feedback)return null;
 return {recordId:r.id,day,topicTitle:r.topicTitle,question:r.question,missed:r.feedback.missed,...(r.feedback.missedKo?{missedKo:r.feedback.missedKo}:{}),followUp:r.feedback.followUp,label:speakingTopic(r.topicId)?.missedLabel??'빠뜨린 점'};
}
function previousDay(key:string){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(key);if(!m)return null;
 const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]-1));
 return d.toISOString().slice(0,10);
}

/**
 * BL-94: speed and filler words of one answer. The filler list is short and exact-word only, so a word inside a longer word never counts.
 * The phone's speech recognizer often drops fillers, so a count of 0 does not mean none were said.
 */
const FILLERS_KO=['음','으음','어','에','그','저','뭐','막','약간','이제','그니까','그러니까','뭐랄까','있잖아','있잖아요'];
const FILLERS_EN=['um','uh','er','erm','hmm'];
const FILLER_PHRASES_EN=['you know','i mean'];
export type SpeakingPace={perMinute:number;fillers:number;top:string[]};
const MIN_SECONDS=10,MIN_CHARS=20;

export function speakingPace(r:Pick<SpeakingRecord,'answer'|'answerChars'|'seconds'>):SpeakingPace|null{
 const chars=typeof r.answerChars==='number'&&r.answerChars>0?r.answerChars:spokenChars(r.answer);
 const seconds=typeof r.seconds==='number'&&Number.isFinite(r.seconds)?r.seconds:0;
 if(seconds<MIN_SECONDS||chars<MIN_CHARS)return null;
 const counts=new Map<string,number>();
 const text=' '+r.answer.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ')+' ';
 // Keep the trailing space for the next match: "you know you know" contains two phrases.
 for(const p of FILLER_PHRASES_EN){const n=(text.match(new RegExp(' '+p+'(?= )','g'))??[]).length;if(n>0)counts.set(p,n)}
 for(const w of text.trim().split(' ')){if(FILLERS_KO.includes(w)||FILLERS_EN.includes(w))counts.set(w,(counts.get(w)??0)+1)}
 const top=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3).map(([w,n])=>w+' '+n+'번');
 return {perMinute:Math.round(chars/(seconds/60)),fillers:[...counts.values()].reduce((a,b)=>a+b,0),top};
}
