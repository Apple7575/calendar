import { Card, createEmptyCard, fsrs, Grade, Rating, State } from "ts-fsrs";
import { DeckRow, JapaneseNote, parseNoteText, PublishedDeck } from "./japaneseDeck";
import { applyAdditionalReward,applyWordReward,initializeWordRewards } from './studyRewards';
import { applyGradeBonus,gradeBonusMinutes } from './wordGrade';
import { recallBonus } from './recallReward';
import { pushupMinutes } from './pushupReward';
import { isMyWordId, MY_DECK_ID } from './myWordsId';
import { recordStudyAnswer } from './studyHistory';
import { balanceAnswer, deferredIdsOf, splitReviewLoad } from './reviewBalance';
import { arrangeReviewOrder, inPlannedOrder } from './reviewOrder';

export type Unit = "morning" | "words" | "gym";
export type Level = "min" | "full";
export const FULL = { morning: 20, words: 20, gym: 30 };
export const MIN = { morning: 10, words: 5, gym: 10 };
export const STEPS = ["이불 개기", "양치", "간단한 청소"];
export type MorningStep = { id: string; title: string; detail: string; minimum: boolean;minutes?:number;preparation?:string };
export const DEFAULT_MORNING: MorningStep[] = [
  { id: "bed", title: STEPS[0], detail: "이불을 정리하고 잠자리에서 일어나요.", minimum: true },
  { id: "brush", title: STEPS[1], detail: "상쾌하게 양치하고 하루를 깨워요.", minimum: true },
  { id: "clean", title: STEPS[2], detail: "눈에 보이는 곳 하나만 정리해요.", minimum: false },
];
export type StoredCard = Omit<Card, "due" | "last_review"> & { due: string; last_review?: string };
export type StudyIssue = 'audio' | 'wordAudio' | 'sentenceAudio' | 'example' | 'meaning' | 'other';
export type Word = { id: string; deckId: string; front: string; back: string; card: StoredCard; fields?: JapaneseNote; kind?: "word" | "sentence"; active?: boolean;suspended?:boolean;buriedOn?:string;learnFirstAt?:string;localFields?:Partial<JapaneseNote>; favorite?: boolean; memo?: import('./lapseWords').WordMemo; issue?: {categories:StudyIssue[];note:string;updatedAt:string}; fixed?: import('./issueFixed').WordFixed };
export const STUDY_ISSUES: Record<StudyIssue,string> = {audio:'음성',wordAudio:'단어 음성',sentenceAudio:'예문 음성',example:'예문 내용·번역',meaning:'단어 뜻·읽기',other:'기타·직접 입력'};
export const REPORT_TYPES:StudyIssue[]=['wordAudio','sentenceAudio','example','meaning','other'];
export function favoriteWord(data:RoutineData,id:string):RoutineData {
  return {...data,words:data.words.map(w=>w.id===id?{...w,favorite:!w.favorite}:w)};
}
export function flagWord(data:RoutineData,id:string,categories:StudyIssue[],note:string,now=new Date(),key=routineDay(now)):RoutineData {
  if(note.length>500)throw new Error('메모는 500자까지 남길 수 있어요.');
  const clean=[...new Set(categories.filter(value=>value in STUDY_ISSUES))];
  return reconcileStudyExclusions({...data,words:data.words.map(w=>w.id===id?{...w,issue:clean.length||note.trim()?{categories:clean,note:note.trim(),updatedAt:now.toISOString()}:undefined}:w)},key);
}
export function canStudyWord(word:Word,key:string):boolean{return word.active!==false&&!word.suspended&&!word.issue&&word.buriedOn!==key;}
export function setWordStudyStatus(data:RoutineData,id:string,status:'bury'|'suspend'|'restore',key=routineDay()):RoutineData{
 return reconcileStudyExclusions({...data,words:data.words.map(w=>w.id!==id?w:status==='bury'?{...w,buriedOn:key}:status==='suspend'?{...w,suspended:true,buriedOn:undefined}:{...w,suspended:false,buriedOn:undefined})},key);
}
/** Excluded cards remain in the frozen plan, but never count as learned cards. */
export function reconcileStudyExclusions(data:RoutineData,key:string):RoutineData{
 const day=data.days[key];if(!day)return data;
 const plans=[day.additional,...Object.values(day.additionalByDeck??{})].filter((p):p is AdditionalPlan=>!!p),completed=new Set([...day.complete,...plans.flatMap(p=>p.complete)]);
 const ids=[...new Set([...(day.plan?.ids??[]),...plans.flatMap(p=>p.ids)])],words=new Map(data.words.map(w=>[w.id,w]));
 const excluded=ids.filter(id=>!completed.has(id)&&(!words.has(id)||!canStudyWord(words.get(id)!,key)));
 if(JSON.stringify(day.excludedStudyIds??[])===JSON.stringify(excluded))return data;
 return withDay(data,key,d=>({...d,excludedStudyIds:excluded}));
}
export type Deck = { id: string; name: string; active: boolean; source?: "computer"; revision?: string;newLimit?:number;
  /** S2-02: the day the lead wants every new card seen by ("YYYY-MM-DD"). Only shown, never acted on by itself. */
  finishBy?:string };
export type AdditionalPlan={kind:'new'|'review'|'quick';ids:string[];complete:string[];completedIds:string[];responses:number;lastWordId?:string;reward?:{granted:number;withheld:number}};
export type Day = {
  paid: Record<Unit, number>; morning: boolean[];
  morningRewardLevel?:Level;
  morningPlan?: MorningStep[];
  plan?: { ids: string[]; reviewIds: string[]; newLimit: number; /** BL-127: due Review cards held back for a later day. */ deferredIds?: string[] };
  complete: string[]; responses: number; studySeconds: number;
  lastStudyWordId?: string;
  additional?:AdditionalPlan;additionalByDeck?:Record<string,AdditionalPlan>;
  bonus?:{words?:number;book?:number;quick?:number;order?:number;freeStudy?:number;handwriting?:number;speaking?:number;content?:number;promise?:number;focusBreak?:number;reservation?:number;recall?:number;japaneseRecitation?:number};
  recallPaid?:import('./recallReward').RecallPaid;
  pushupCredits?:import('./pushupReward').PushupCredit[];
  japaneseRecitation?:string;
  rewardedFreeSessionIds?:string[];
  orderProgress?:import('./habitOrder').HabitOrderProgress;
  evening?:boolean[];eveningPlan?:MorningStep[];guidedTimer?:import('./dailyPlan').GuidedTimer;
  eveningDoneAt?:number;
  guidedLevels?:Partial<Record<'morning'|'evening',Level>>;
  rewardedStudyIds?:string[];extraPendingIds?:string[];
  excludedStudyIds?:string[];
  wordRewardCap?:number;
  wordRewards?:import('./studyRewards').WordRewards;
  gradeBonus?:import('./wordGrade').GradeBonus;
  speakingRewards?:import('./speaking').SpeakingDayRewards;
};
export type RoutineData = {
  primaryGoal?:import('./primaryGoal').PrimaryGoal;goals?:import('./routineGoals').Goal[];
  album?:Record<string,import('./friendAlbum').AlbumWeek>;
  priorityPolicy?:import('./priorityPlan').PriorityPolicy;priorityDays?:Record<string,import('./priorityPlan').PriorityDay>;
  focusRamp?:import('./focusRamp').FocusRamp;focusPlans?:import('./focusRamp').FocusPlan[];focusPenalties?:import('./focusPenalty').FocusPenalty[];threeMore?:import('./threeMore').ThreeMore;ruleOff?:import('./ruleSwitches').RuleOffPeriod[];
  goalHalfway?:Record<string,import('./goalHalfway').GoalHalfwayRow>;
  speakingRecords?:import('./speaking').SpeakingRecord[];speakingConsentAt?:string;
  /** BL-101: GPT conversations pasted in. Counts and marks only, kept apart from the capped speaking records. */
  speakingImports?:import('./speakingImport').SpeakingImport[];
  emergencyUnlocks?:import('./emergencyUnlock').EmergencyUnlock[];emergencyPending?:import('./emergencyUnlock').EmergencyPending;
  weeklyStakes?:Record<string,import('./commitments').WeeklyStakeRow>;dayPromises?:Record<string,import('./commitments').DayPromiseRow>;promiseReasons?:Record<string,import('./missedPromiseReason').PromiseReasonRow>;promiseLater?:Record<string,import('./missedPromiseReason').PromiseLaterRow>;
  studyReservations?:import('./studyReservation').StudyReservation[];interestDays?:Record<string,import('./commitments').InterestDay>;interestSince?:string;weeklyReviews?:Record<string,import('./commitments').WeeklyReview>;weeklyNotes?:Record<string,import('./commitments').WeeklyNote>;
  contentUploads?:import('./content').ContentUpload[];contentSeenLinks?:string[];contentIdeas?:import('./content').ContentIdea[];
  focusBreakPayouts?:import('./focusBreakReward').FocusBreakPayout[];
  money?:import('./moneyRewards').MoneyWallet;playLog?:import('./playLog').PlayLog;
  version: 1; decks: Deck[]; words: Word[]; days: Record<string, Day>; newLimit: number; morningSteps?: MorningStep[];
  boriStage?: import("./boriGrowth").BoriGrowthStage;
  eveningSteps?:MorningStep[];bookSessions?:import('./bookStudy').BookSession[];bookTimer?:import('./bookStudy').BookTimer;
  eveningPenaltyByDay?:Record<string,number>;
  learningSummaries?:import('./learningSummary').LearningSummary[];
  recallNotes?:import('./recall').RecallNote[];japaneseQuizAnswers?:import('./japaneseQuiz').QuizAnswer[];recallSkips?:string[];
  studyRewardPolicy?:import('./studyRewards').StudyRewardPolicy;
  habitOrderPolicy?:import('./habitOrder').HabitOrderPolicy;
  freeStudyPolicy?:{unlockAfter:import('./freeStudy').FreeStudyUnlock};
  handwritingReceipts?:import('./handwriting').HandwritingReceipt[];
  outputDraft?:import('./handwriting').OutputDraft;
  handwritingPending?:{id:string;imageHash:string;subject:string;analysis:import('./handwriting').HandwritingAnalysis;declared?:boolean;pages?:import('./handwriting').PendingPage[]};
  setAside?:import('./safeLoad').SetAsideRecord[];
  reviewHistory?:import('./studyHistory').ReviewEvent[];studyUndo?:import('./studyHistory').StudyUndo;pendingStudyAdjustment?:import('./studyHistory').StudyAdjustment;
};
export const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: false });
export const emptyData = (): RoutineData => ({ version: 1, decks: [], words: [], days: {}, newLimit: 10 });
export const emptyDay = (): Day => ({ paid: { morning: 0, words: 0, gym: 0 }, morning: [false, false, false], complete: [], responses: 0, studySeconds: 0 });
export function routineDay(now: Date = new Date()): string {
  const d = new Date(now); if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function dayEnd(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d + 1, 4);
}
export function encodeCard(card: Card): StoredCard {
  return { ...card, due: card.due.toISOString(), last_review: card.last_review?.toISOString() };
}
export function decodeCard(card: StoredCard): Card {
  return { ...card, due: new Date(card.due), last_review: card.last_review ? new Date(card.last_review) : undefined };
}
export function getDay(data: RoutineData, key: string): Day { return data.days[key] ?? emptyDay(); }
export function withDay(data: RoutineData, key: string, update: (day: Day) => Day): RoutineData {
  return { ...data, days: { ...data.days, [key]: update(getDay(data, key)) } };
}
export function morningSteps(data: RoutineData, key: string): MorningStep[] {
  const day = getDay(data, key);
  return day.morningPlan ?? (day.morning.some(Boolean) || day.paid.morning > 0 ? DEFAULT_MORNING : data.morningSteps ?? DEFAULT_MORNING);
}
export function saveMorningSteps(data: RoutineData, steps: MorningStep[]): RoutineData {
  if (!steps.length || steps.length > 12 || !steps.some(s => s.minimum) || new Set(steps.map(s => s.id)).size !== steps.length || steps.some(s => !s.title.trim() || s.title.trim().length > 60 || s.detail.length > 160 || (s.preparation!==undefined&&(typeof s.preparation!=='string'||s.preparation.length>160)) || (s.minutes!==undefined&&(!Number.isInteger(s.minutes)||s.minutes<1||s.minutes>120)))) throw new Error("행동은 1~12개, 이름은 1~60자, 시간은 1~120분으로 입력하고 최소 목표를 하나 이상 선택해 주세요.");
  return { ...data, morningSteps: steps.map(s => ({ ...s, title: s.title.trim(), detail: s.detail.trim() })) };
}
export function checkMorning(data: RoutineData, key: string, level: Level, index?: number): RoutineData {
  const steps = morningSteps(data, key);
  const required = steps.map((s, i) => level === "full" || s.minimum ? i : -1).filter(i => i >= 0);
  // 행동을 마친 단계(전체·작게)를 남겨 둔다. 단어를 다른 화면에서 끝내도 같은 단계로 지급하기 위해서다.
  let next = withDay(data, key, day => ({ ...day, ...(index !== undefined && !day.guidedLevels?.morning ? { guidedLevels: { ...day.guidedLevels, morning: level } } : {}), morningPlan: steps.map(s => ({ ...s })), morning: steps.map((_, i) => !!day.morning[i] || i === index) }));
  if (required.length && required.every(i => getDay(next, key).morning[i]) && morningWords(next, key, level).met) next = earn(next, key, "morning", level);
  return next;
}
/** 아침 루틴의 마지막 필수 항목인 단어 장수. 기본 10장, '오늘은 작게'는 5장(2026-11-06 팀장 결정). */
export const MORNING_WORD_TARGET = 10;
export const MORNING_WORD_SMALL = 5;
const MORNING_WORD_CHOICES = [10, 15, 20];
/** 주간 점검에서 고른 장수. commitments.activeWeeklyRules와 같은 규칙(그 주보다 앞선 주의 마지막 선택)을, 순환 import 없이 저장값에서 직접 읽는다. */
function weeklyMorningWords(data: RoutineData, key: string): number {
  const raw: unknown = data.weeklyReviews; if (!raw || typeof raw !== "object" || Array.isArray(raw)) return MORNING_WORD_TARGET;
  const [y, m, d] = key.split("-").map(Number), monday = new Date(y, m - 1, d); monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const week = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
  let value = MORNING_WORD_TARGET;
  for (const [k, r] of Object.entries(raw as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k >= week || !r || typeof r !== "object" || typeof (r as { doneAt?: unknown }).doneAt !== "string") continue;
    const rule = (r as { rule?: { kind?: unknown; value?: unknown } }).rule;
    if (rule?.kind === "morningWords" && MORNING_WORD_CHOICES.includes(rule.value as number)) value = rule.value as number;
  }
  return value;
}
/** 그날의 장수. level을 주지 않으면 그날 고른 단계를 쓰고, 고르지 않았으면 전체(주간 규칙)로 본다. */
export function morningWordTarget(data: RoutineData, key: string, level?: Level): number {
  return (level ?? getDay(data, key).guidedLevels?.morning) === "min" ? MORNING_WORD_SMALL : weeklyMorningWords(data, key);
}
/** 오늘 끝낸 카드(오늘 학습·추가 학습에서 '다시'가 아닌 답으로 내일 이후로 넘긴 카드). */
export function completedStudyIds(day: Day): string[] { return [...new Set([...day.complete, ...(day.additional?.completedIds ?? []), ...Object.values(day.additionalByDeck ?? {}).flatMap(p => p.completedIds)])]; }
/** 오늘 끝낸 카드 수와 필요한 장수. 학습할 카드가 모자라면 필요한 장수를 줄여서, 카드가 없어도 아침 루틴이 막히지 않는다. */
export function morningWords(data: RoutineData, key: string, level?: Level) {
  const finished = new Set(completedStudyIds(getDay(data, key)).filter(id => !isMyWordId(id))), active = new Set(data.decks.filter(d => d.active && d.id !== MY_DECK_ID).map(d => d.id)); // BL-91: own words are study-only
  const available = data.words.filter(w => active.has(w.deckId) && canStudyWord(w, key) && !finished.has(w.id)).length;
  const target = morningWordTarget(data, key, level), done = finished.size, required = Math.min(target, done + available);
  return { target, done, required, available, met: done >= required, reduced: required < target };
}
/** 화면과 상관없이 아침 보상을 맞춘다: 필수 행동을 다 했고 단어도 채웠는데 아직 지급 전이면, 그날 단계(없으면 작게)로 지급한다. 바뀔 것이 없으면 같은 객체를 돌려준다. */
export function settleMorningWords(data: RoutineData, key: string): RoutineData {
  const day = data.days[key];
  if (!day || day.paid.morning > 0 || !day.morningPlan) return data;
  const level: Level = day.guidedLevels?.morning ?? "min", steps = morningSteps(data, key);
  const required = steps.map((s, i) => level === "full" || s.minimum ? i : -1).filter(i => i >= 0);
  if (!required.length || !required.every(i => day.morning[i]) || !morningWords(data, key, level).met) return data;
  return earn(data, key, "morning", level);
}
export function earn(data: RoutineData, key: string, unit: Unit, level: Level): RoutineData {
  if(unit==='words')return data;
  return withDay(data, key, day => ({ ...day, ...(unit==='morning'?{morningRewardLevel:level==='full'||morningRewardLevel(day)==='full'?'full':'min'}:{}), paid: { ...day.paid, [unit]: Math.max(day.paid[unit], (level === "full" ? FULL : MIN)[unit]) } }));
}
/** Older records used 5/10 minutes. The stored level distinguishes a new small payout from a legacy full payout. */
export function morningRewardLevel(day:Day):Level|undefined{
 return day.morningRewardLevel==='full'||day.morningRewardLevel==='min'?day.morningRewardLevel:day.paid.morning>=10?'full':day.paid.morning>0?'min':undefined;
}
/** Saved values are never trusted: a broken value counts as nothing and never blocks loading. */
export const speakingBonus=(day:Day|undefined)=>{const v=day?.bonus?.speaking;return typeof v==='number'&&Number.isSafeInteger(v)&&v>0?v:0};
/** Only sums of the two platforms' rewards are real. Anything else counts as nothing, and the device would refuse it. */
export const contentBonus=(day:Day|undefined)=>{const v=day?.bonus?.content;return v===60||v===120||v===180?v:0};
/** A kept promise is worth exactly 10 minutes; any other saved value counts as nothing. */
export const promiseBonus=(day:Day|undefined)=>day?.bonus?.promise===10?10:0;
/** Starting focus as reserved (S1-10) is worth exactly 5 minutes; any other saved value counts as nothing. */
export const reservationBonus=(day:Day|undefined)=>day?.bonus?.reservation===5?5:0;
/** Stage minutes paid by a rest (focusBreakReward.ts). Checked against its rows on load; a broken value counts as nothing here. */
export const focusBreakBonus=(day:Day|undefined)=>{const v=day?.bonus?.focusBreak;return typeof v==='number'&&Number.isSafeInteger(v)&&v>0?v:0};
export const JAPANESE_RECITATION_MINUTES=20;
export const japaneseRecitationBonus=(day:Day|undefined)=>day?.bonus?.japaneseRecitation===JAPANESE_RECITATION_MINUTES?JAPANESE_RECITATION_MINUTES:0;
export function earned(day: Day): number { return reservationBonus(day) + focusBreakBonus(day) + promiseBonus(day) + contentBonus(day) + speakingBonus(day) + day.paid.morning + day.paid.words + day.paid.gym + (day.bonus?.book??0) + (day.bonus?.words??0) + (day.bonus?.quick??0) + (day.bonus?.order??0) + (day.bonus?.freeStudy??0) + (day.bonus?.handwriting??0) + gradeBonusMinutes(day) + recallBonus(day) + japaneseRecitationBonus(day) + pushupMinutes(day); }
export function achieved(day: Day): boolean { return earned(day) > 0; }
/** BL-93: only a text value counts. A broken value from an old backup must not stop planning or set the card aside. */
export const learnFirstMark = (w:Word) => typeof w.learnFirstAt==='string'?w.learnFirstAt:'';
/** A mark takes effect from the routine day after it was made, so 'tomorrow first' never changes today. */
const readyMark = (w:Word,key:string) => { const mark=learnFirstMark(w); return mark&&routineDay(new Date(mark))<key?mark:''; };
const firstMarkedOn = (key:string) => (a:Word,b:Word) => { const x=readyMark(a,key),y=readyMark(b,key); return x&&y?x.localeCompare(y):Number(!x)-Number(!y); };
export function planStudy(data: RoutineData, key: string): RoutineData {
  if (getDay(data, key).plan) return data;
  const active = new Set(data.decks.filter(d => d.active && d.id !== MY_DECK_ID).map(d => d.id)); // BL-91: own words are study-only
  const pool = data.words.filter(w => active.has(w.deckId) && canStudyWord(w,key));
  const due = pool.filter(w => w.card.state !== State.New && new Date(w.card.due) < dayEnd(key))
    .sort((a, b) => a.card.due.localeCompare(b.card.due));
  // BL-127: a heavy day keeps part of its Review cards for the next days.
  const deferred = splitReviewLoad(data, key, due), review = arrangeReviewOrder(due.filter(w => !deferred.has(w.id)), key);
  // BL-93: marked words go first inside the same daily count, so the reward pace does not change.
  const fresh = data.decks.filter(d=>d.active&&d.id!==MY_DECK_ID).flatMap(deck=>pool.filter(w=>w.deckId===deck.id&&w.card.state===State.New).sort(firstMarkedOn(key)).slice(0,deck.newLimit??data.newLimit));
  return withDay(data, key, day => ({ ...day, plan: { ids: [...review, ...fresh].map(w => w.id), reviewIds: review.map(w => w.id), newLimit: data.newLimit, ...(deferred.size ? { deferredIds: [...deferred] } : {}) } }));
}
export function studyProgress(day: Day) {
  const excludedIds=new Set(day.excludedStudyIds??[]),ids=day.plan?.ids.filter(id=>!excludedIds.has(id))??[],reviewIds=day.plan?.reviewIds.filter(id=>!excludedIds.has(id))??[];
  const total = ids.length;
  const done = ids.filter(id=>day.complete.includes(id)).length;
  const reviewDone = reviewIds.filter(id => day.complete.includes(id)).length;
  const minimum = Math.min(5, reviewIds.length),excluded=(day.plan?.ids.length??0)-total;
  return { total, done, excluded, remaining: Math.max(0, total - done), minimum,
    full: total > 0 && done >= total, min: minimum > 0 && reviewDone >= minimum };
}
export function studyDeckProgress(data:RoutineData,key:string,deckId?:string){
 const day=getDay(data,key);if(!deckId)return studyProgress(day);
 const ids=new Set(data.words.filter(w=>w.deckId===deckId).map(w=>w.id));
 return studyProgress({...day,complete:day.complete.filter(id=>ids.has(id)),plan:day.plan?{...day.plan,ids:day.plan.ids.filter(id=>ids.has(id)),reviewIds:day.plan.reviewIds.filter(id=>ids.has(id))}:undefined});
}
/** skip: an `id:reps` card already answered on screen whose save has not run yet (StudyScreens shows the next card first). */
export function pendingWords(data: RoutineData, key: string, level: Level,deckId?:string,skip?:string): Word[] {
  const day = getDay(data, key);
  const ids = new Set(level === "min" ? day.plan?.reviewIds : day.plan?.ids);
  // BL-128: review cards follow the mixed order saved in the plan.
  const sorted = inPlannedOrder(data.words.filter(w => ids.has(w.id) && canStudyWord(w,key) && !day.complete.includes(w.id)&&(!deckId||w.deckId===deckId)&&(!skip||`${w.id}:${w.card.reps}`!==skip))
    .sort((a, b) => a.card.due.localeCompare(b.card.due) || a.id.localeCompare(b.id)), day.plan?.ids ?? []);
  // BL-93: marked words lead among the new cards only; each review card keeps its place.
  const fresh = sorted.filter(w => w.card.state === State.New).sort(firstMarkedOn(key));
  let next = 0;
  return sorted.map(w => w.card.state === State.New ? fresh[next++] : w);
}
/** Finish ready/new/day-review cards first, then learn ahead within this routine day. */
export function nextStudyWord(data: RoutineData, key: string, level: Level, now: Date,deckId?:string,skip?:string): Word | undefined {
  return pickStudyWord(pendingWords(data,key,level,deckId,skip),key,now,getDay(data,key).lastStudyWordId);
}
export function pickStudyWord(pending:readonly Word[],key:string,now:Date,lastId?:string):Word|undefined{
  const end = dayEnd(key);
  const ready = pending.find(w => w.card.state === State.New ||
    (w.card.state === State.Review && new Date(w.card.due) < end) || new Date(w.card.due) <= now);
  if (ready) return ready;
  const ahead = pending.filter(w => (w.card.state === State.Learning || w.card.state === State.Relearning) && new Date(w.card.due) < end);
  return ahead.find(w => w.id !== lastId) ?? ahead[0];
}
export function additionalCandidates(data: RoutineData, key: string, kind: 'new' | 'review' | 'quick',deckId?:string): Word[] {
  const decks = new Set(data.decks.filter(d => d.active && (deckId === MY_DECK_ID || d.id !== MY_DECK_ID)).map(d => d.id)); // BL-91: own deck only when asked for by id
  const daily = new Set(getDay(data, key).plan?.ids ?? []);
  const day=getDay(data,key),used=new Set([...daily,...(day.rewardedStudyIds??[]),...(day.extraPendingIds??[]),...(day.wordRewards?.countedIds??[])]);
  const deferred=new Set(deferredIdsOf(day)); // Decision #67: a held-back card earns no extra reward, so a paid quick round never picks it.
  return data.words.filter(w => decks.has(w.deckId) && canStudyWord(w,key)&&(!deckId||w.deckId===deckId) &&
    (kind === 'new' ? w.card.state === State.New && !daily.has(w.id) : w.card.state !== State.New) &&
    (kind!=='quick'||(!used.has(w.id)&&!deferred.has(w.id))))
    .sort((a,b) => Number(used.has(a.id))-Number(used.has(b.id))||a.card.due.localeCompare(b.card.due)||a.id.localeCompare(b.id));
}
/** BL-127: held-back cards still waiting today, for the note above extra review. */
export function deferredReviewCount(data:RoutineData,key:string,deckId?:string):number{const deferred=new Set(deferredIdsOf(getDay(data,key))),end=dayEnd(key);return additionalCandidates(data,key,'review',deckId).filter(w=>deferred.has(w.id)&&new Date(w.card.due)<end).length;}
export function additionalPlan(data:RoutineData,key:string,deckId?:string){return deckId?getDay(data,key).additionalByDeck?.[deckId]:getDay(data,key).additional;}
function extraDay(day:Day,plan:AdditionalPlan,deckId?:string):Day{return deckId?{...day,additionalByDeck:{...day.additionalByDeck,[deckId]:plan}}:{...day,additional:plan};}
export function pendingAdditionalWords(data: RoutineData, key: string,deckId?:string,skip?:string): Word[] {
  const plan = additionalPlan(data,key,deckId);
  const ids = new Set(plan?.ids ?? []), done = new Set(plan?.complete ?? []);
  return inPlannedOrder(data.words.filter(w => ids.has(w.id) && canStudyWord(w,key) && !done.has(w.id)&&(!skip||`${w.id}:${w.card.reps}`!==skip))
    .sort((a,b) => a.card.due.localeCompare(b.card.due) || a.id.localeCompare(b.id)), plan?.ids ?? []);
}
export function nextAdditionalWord(data: RoutineData, key: string, now: Date,deckId?:string,skip?:string): Word | undefined {
  return pickAdditionalWord(pendingAdditionalWords(data,key,deckId,skip),now,additionalPlan(data,key,deckId)?.lastWordId);
}
export function pickAdditionalWord(pending:readonly Word[],now:Date,lastId?:string):Word|undefined{
  const ready = pending.find(w => w.card.state === State.New || new Date(w.card.due) <= now);
  return ready ?? pending.find(w => w.id !== lastId) ?? pending[0];
}
export function additionalProgress(data:RoutineData,key:string,deckId?:string){
 const day=getDay(data,key),plan=additionalPlan(data,key,deckId),excluded=new Set(day.excludedStudyIds??[]),ids=plan?.ids.filter(id=>!excluded.has(id))??[];
 const done=ids.filter(id=>plan?.complete.includes(id)).length;
 return {total:ids.length,done,excluded:(plan?.ids.length??0)-ids.length,remaining:pendingAdditionalWords(data,key,deckId).length,full:ids.length>0&&done===ids.length,min:false};
}
/** A persistent custom-study batch in the same deck. It never rewrites the daily goal. */
export function startAdditionalStudy(data: RoutineData, key: string, kind: 'new' | 'review' | 'quick', count = 10, now = new Date(),deckId?:string): RoutineData {
  if(routineDay(now)!==key)throw new Error('새 하루가 시작됐어요. 학습을 다시 열어 주세요.');
  if(!Number.isSafeInteger(count)||count<1)throw new Error('추가 분량은 1장 이상의 정수로 선택해 주세요.');
  if(kind==='quick'&&!data.studyRewardPolicy?.quickEnabled)throw new Error('짧은 복습 보상 설정과 오늘 남은 횟수를 확인해 주세요.');
  if(pendingAdditionalWords(data,key,deckId).length){if(kind==='quick'&&additionalPlan(data,key,deckId)?.kind!=='quick')throw new Error('하던 추가 학습을 먼저 마쳐 주세요.');return data;}
  if(kind==='quick')count=3;
  const candidates=additionalCandidates(data,key,kind,deckId).slice(0,count);
  if(kind==='quick'&&candidates.length<3)throw new Error('오늘 아직 보상받지 않은 복습 카드가 3장 필요해요.');
  if(!candidates.length)throw new Error(kind==='new'?'남은 새 단어가 없어요. 복습 더 하기를 선택해 주세요.':'복습할 카드가 아직 없어요. 새 단어 더 하기를 선택해 주세요.');
  return withDay(data,key,day=>extraDay(day,{kind,ids:arrangeReviewOrder(candidates,key).map(w=>w.id),complete:[],reward:{granted:0,withheld:0},
    completedIds:additionalPlan(data,key,deckId)?.completedIds??[],responses:additionalPlan(data,key,deckId)?.responses??0},deckId));
}
export function answerAdditionalWord(data: RoutineData,key: string,id: string,grade: Grade,now: Date,seconds: number,deckId?:string,presentedReps?:number): RoutineData {
  if(data.pendingStudyAdjustment)throw new Error('이전 채점의 보상을 되돌리는 중이에요. 잠시 후 다시 시도해 주세요.');
  if(routineDay(now)!==key)throw new Error('새 하루가 시작됐어요. 학습을 다시 열어 주세요.');
  const day=getDay(data,key),plan=additionalPlan(data,key,deckId),word=data.words.find(w=>w.id===id);
  if(!plan||!word||!canStudyWord(word,key)||!plan.ids.includes(id)||plan.complete.includes(id)||deckId&&word.deckId!==deckId)return data;
  if(presentedReps!==undefined?word.card.reps!==presentedReps:nextAdditionalWord(data,key,now,deckId)?.id!==id)return data;
  data=initializeWordRewards(data,key);
  const card=balanceAnswer(data,word,scheduler.next(decodeCard(word.card),now,grade).card),done=grade!==Rating.Again&&card.due>=dayEnd(key);
  const next={...data,words:data.words.map(w=>w.id===id?{...w,card:encodeCard(card)}:w)};
  const saved=withDay(next,key,d=>extraDay({...(isMyWordId(id)?d:applyGradeBonus(d,id,grade)),responses:d.responses+1,studySeconds:d.studySeconds+Math.max(0,Math.min(seconds,120))},
    {...plan,responses:plan.responses+1,lastWordId:id,complete:done?[...plan.complete,id]:plan.complete,
      completedIds:done?[...new Set([...plan.completedIds,id])]:plan.completedIds},deckId));
  // Decision #67: a held-back card was today's review anyway, so finishing it here pays no extra reward.
  const rewarded=done&&!deferredIdsOf(day).includes(id);
  return recordStudyAnswer(data,rewarded?applyAdditionalReward(saved,key,id,additionalPlan(saved,key,deckId)):saved,key,id,grade,now,seconds,'additional');
}
export function answerWord(data: RoutineData, key: string, id: string, grade: Grade, now: Date, seconds: number, level: Level = 'full',deckId?:string,presentedReps?:number): RoutineData {
  if(data.pendingStudyAdjustment)throw new Error('이전 채점의 보상을 되돌리는 중이에요. 잠시 후 다시 시도해 주세요.');
  if (routineDay(now) !== key) throw new Error("새 하루가 시작됐어요. 오늘 학습을 다시 열어 주세요.");
  const day = getDay(data, key);
  const word = data.words.find(w => w.id === id);
  if (!word || !canStudyWord(word,key) || !day.plan?.ids.includes(id) || day.complete.includes(id)) return data;
  if(deckId&&word.deckId!==deckId||level==='min'&&!day.plan.reviewIds.includes(id)||presentedReps!==undefined&&word.card.reps!==presentedReps)return data;
  if (word.card.state !== State.New && new Date(word.card.due) > now) {
    const sameDayReview = word.card.state === State.Review && new Date(word.card.due) < dayEnd(key);
    const learnAhead = (word.card.state === State.Learning || word.card.state === State.Relearning) && new Date(word.card.due)<dayEnd(key) &&
      (presentedReps!==undefined||nextStudyWord(data, key, level, now,deckId)?.id === id);
    if (!sameDayReview && !learnAhead) return data;
  }
  data=initializeWordRewards(data,key);
  const card = balanceAnswer(data, word, scheduler.next(decodeCard(word.card), now, grade).card);
  const complete = grade !== Rating.Again && card.due >= dayEnd(key);
  let next = { ...data, words: data.words.map(w => w.id === id ? { ...w, card: encodeCard(card) } : w) };
  next = withDay(next, key, d => ({ ...(isMyWordId(id)?d:applyGradeBonus(d,id,grade)), complete: complete ? [...d.complete, id] : d.complete,
    responses: d.responses + 1, studySeconds: d.studySeconds + Math.max(0, Math.min(seconds, 120)), lastStudyWordId: id }));
  if(complete)next=applyWordReward(next,key,id);
  return recordStudyAnswer(data,next,key,id,grade,now,seconds,'daily',level);
}
export function addDeck(data: RoutineData, name: string, rows: DeckRow[], id: string, now = new Date()): RoutineData {
  const clean = rows.map(r => ({ ...r, front: r.front.trim(), back: r.back.trim() })).filter(r => r.front && r.back);
  if (!clean.length) throw new Error("앞면과 뒷면이 있는 단어가 없어요.");
  if (clean.length > 10000) throw new Error("한 번에 10,000개까지 가져올 수 있어요.");
  return { ...data, decks: [...data.decks, { id, name, active: true }],
    words: [...data.words, ...clean.map((r, i) => ({ ...r, id: `${id}:${i}`, deckId: id, card: encodeCard(createEmptyCard(now)) }))] };
}

/** CSV/TSV text including quoted commas, newlines and escaped quotes. */
export const parseDeckText = parseNoteText;

/** Content updates keep FSRS and all frozen daily plans intact. */
export function mergePublishedDeck(data: RoutineData, deck: PublishedDeck, now = new Date()): RoutineData {
  const id = `pc:${deck.id}`;
  const existing = data.decks.find(d => d.id === id);
  if (existing?.revision === deck.revision) return data;
  const words = new Map(data.words.map(w => [w.id, w.deckId === id ? { ...w, active: false } : w]));
  for (const fields of deck.notes) {
    for (const kind of (["word", ...(fields.Make_Sentence_Card ? ["sentence"] : [])] as ("word" | "sentence")[])) {
      const wordId = `${id}:${encodeURIComponent(fields.ID)}:${kind}`;
      const old = words.get(wordId);
      const effectiveFields={...fields,...old?.localFields};
      words.set(wordId, { ...old, id: wordId, deckId: id, kind, fields:effectiveFields, active: true,
        front: kind === "word" ? effectiveFields.Word : effectiveFields.Sentence,
        back: kind === "word" ? effectiveFields.Word_Meaning : effectiveFields.Sentence_Meaning,
        card: old?.card ?? encodeCard(createEmptyCard(now)) });
    }
  }
  const record: Deck = { id, name: deck.name, active: existing?.active ?? true, source: "computer", revision: deck.revision,newLimit:existing?.newLimit,...(existing?.finishBy?{finishBy:existing.finishBy}:{}) };
  return { ...data, words: [...words.values()], decks: existing ? data.decks.map(d => d.id === id ? record : d) : [...data.decks, record] };
}
