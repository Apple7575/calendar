import {newPenaltyReceipts,publishPenaltyFeedback,type FeedbackSaveOptions,type PenaltyReceipt} from '../../lib/experienceFeedback';
import {priorityGate,reconcilePriorityPlans} from '../../lib/priorityPlan';
import {syncPriorityGate} from '../../lib/screenTime';
import {syncEveningCompletion} from '../../lib/screenTime';
import {finishedEveningByDeadline,reconcileEveningPenalties} from '../../lib/eveningPenalty';
import {handwritingAccess,settleHandwritingRewards} from '../../lib/handwriting';
﻿import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { mergePlayLog } from "../../lib/playLog";
import { getScreenTimeStatus, ScreenTimeStatus, syncRoutineRewards,syncFocusWindow,syncRestWindow,adjustStudyRewards } from "../../lib/screenTime";
import { restWindowUntil } from "../../lib/useGate";
import { studyLedger,undoStudyAnswer } from '../../lib/studyHistory';
import { emptyData, getDay, reconcileStudyExclusions, RoutineData, routineDay, settleMorningWords } from "../../lib/routineModel";
import { migrateDailyPlan } from "../../lib/dailyPlan";
import { reconcileAdditionalRewards } from "../../lib/studyRewards";
import { receiveLearningSummaries } from "../../lib/learningCloud";
import { mergeLearningSummaries } from "../../lib/learningSummary";
import { settleBookTimer } from "../../lib/bookStudy";
import { receiveDecks } from "../../lib/deckCloud";
import { advanceBoriGrowth } from "../../lib/boriGrowth";
import { isCloudAccount,latestRoutineBackup,uploadRoutineBackup } from "../../lib/routineBackup";
import { AUTO_BACKUP_RETRY_MS,autoBackupDue } from "../../lib/routineBackupPolicy";
import { migrateN3Deck, mergeStudyDeck } from "../../lib/n3Deck";
import {advanceHabitOrder,initializeHabitOrder,retireHabitGoals} from '../../lib/habitOrder';
import {wordDailyCap} from '../../lib/studyRewards';
import {reconcileMoneyRewards} from '../../lib/moneyRewards';
import {reconcileEmergency} from '../../lib/emergencyUnlock';
import {reconcileCommitments} from '../../lib/commitments';
import {featureSwitches,loadFeatureSwitches,useFeatureSwitches} from '../../lib/featureSwitches';
import {syncRuleOff} from '../../lib/ruleSwitches';
import {settleReservationReward} from '../../lib/studyReservation';
import {openSavedData,setAsideCount} from '../../lib/safeLoad';
import {planRestore} from '../../lib/setAsideRestore';
import {focusLockUntil,penaltyMinutesOnDay,rewardSyncExtras} from '../../lib/focusPenalty';
import {pushupMinutes} from '../../lib/pushupReward';
import {breakAlarmAt,prepareBreakAlarm,syncBreakAlarm} from '../../lib/breakAlarm';
import {useRestAlarmSetting} from './useRestAlarmSetting';
import {streakWidgetPayload} from '../../lib/streakWidget';
import {writeStreakWidget} from '../../lib/streakWidgetStorage';
import {goalWidgetPayload} from '../../lib/goalWidget';
import {writeGoalWidget} from '../../lib/goalWidgetStorage';
import {goalWidgetForLockScreen} from '../../lib/goalWidgetView';
import {useHideLockSubject} from './useHideLockSubject';
import {appIconSlot} from '../../lib/appIcon';
import {syncAppIcon} from '../../lib/appIconSync';
import {notificationFace} from '../../lib/notificationFace';
import {connectGradeSwitch} from '../../lib/wordGrade';

// BL-26: the button-seconds reward follows the device switch (settings > new features). Off stops new seconds only.
connectGradeSwitch(()=>featureSwitches().wordGrade);
void loadFeatureSwitches();

export type RoutineValue = {
  accountId?:string;data: RoutineData; ready: boolean; error: string | null; dayKey: string; now: Date;
  native: ScreenTimeStatus | null; refreshNative: () => Promise<void>;
  syncingDecks: boolean; deckError: string | null; syncDecks: () => Promise<number>;
  backupState: {busy:boolean;lastAt:string|null;error:string|null}; backupNow:()=>Promise<void>; restoreBackup:()=>Promise<void>; restoreSetAside:()=>Promise<{back:number;stay:number}>;
  update: (fn: (current: RoutineData) => RoutineData, feedback?:FeedbackSaveOptions) => Promise<void>;
  /** Shows the change at once and saves behind it; the phone is paid only from what reached the disk. Throws if it cannot start; the promise rejects if the save failed and the change was taken back. */
  updateNow: (fn: (current: RoutineData) => RoutineData, feedback?:FeedbackSaveOptions) => Promise<void>;
  /** What is on the disk now. Anything paid to the phone must come from this, not from data, which can be ahead of the disk. */
  readSaved:()=>RoutineData;
  undoStudy:()=>Promise<void>;retryStudyAdjustment:()=>void;
};
export const RoutineContext = createContext<RoutineValue | null>(null);
const Context = RoutineContext;
/** Every saved change passes through the same settling, so rewards are the same however it is saved. */
function settleChange(state:RoutineData,fn:(current:RoutineData)=>RoutineData,day:string):RoutineData{
  const before=initializeHabitOrder(reconcileStudyExclusions(reconcileAdditionalRewards(state,day),day),day);
  return reconcileMoneyRewards(before,advanceBoriGrowth(advanceHabitOrder(before,reconcileStudyExclusions(reconcileAdditionalRewards(reconcilePriorityPlans(settleHandwritingRewards(settleMorningWords(fn(before),day)),day),day),day),day),day),day);
}
type UnsavedAnswer={feedback?:PenaltyReceipt[];fn:(current:RoutineData)=>RoutineData;day:string;owner:string;resolve:()=>void;reject:(e:unknown)=>void};
type FeedbackBoundary={restoreGeneration?:number;settlementGeneration?:number};
export function RoutineProvider({ userId, children,initialData,cloudUserId }: { userId?: string; children: ReactNode;initialData?:RoutineData;cloudUserId?:string }) {
  // data is what the disk holds: rewards, backups and widgets follow it. ahead is the same plus word answers still being saved; only the screens see it.
  const [data, setData] = useState<RoutineData>(emptyData);
  const [ahead,setAhead]=useState<RoutineData|null>(null);
  const unsaved=useRef<{answers:UnsavedAnswer[];head:RoutineData|null;scheduled:boolean}>({answers:[],head:null,scheduled:false});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [native, setNative] = useState<ScreenTimeStatus | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [syncingDecks, setSyncingDecks] = useState(false);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [adjustmentAttempt,setAdjustmentAttempt]=useState(0);
  const [backupState,setBackupState]=useState<{busy:boolean;lastAt:string|null;error:string|null}>({busy:false,lastAt:null,error:null});
  const backupBusy=useRef(false),lastBackedUp=useRef<RoutineData|null>(null),identity=useRef(userId);identity.current=userId;
  const cloudChecked=useRef(false),settlementFeedbackArmed=useRef(false),settlementFeedbackGeneration=useRef(0);
  const loadedIdentity=useRef<string|undefined>(undefined);
  const receiving = useRef(false);
  const current = useRef(data);
  const alive = useRef(true);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const key = `routine.v1.${userId ?? "signed-out"}`;
  const expectedDay = routineDay(now);
  const refreshNative = useCallback(async () => {
    try { const status = await getScreenTimeStatus(); if (alive.current) setNative(status); }
    catch (e) { if (alive.current) setError(e instanceof Error ? e.message : "앱 제한 상태를 확인하지 못했어요."); }
  }, []);
  const dropUnsaved=useCallback((e:unknown)=>{
    const lost=unsaved.current.answers.splice(0);unsaved.current.head=null;setAhead(null);lost.forEach(a=>a.reject(e));
  },[]);
  useEffect(() => {
    dropUnsaved(new Error("데이터를 불러온 뒤 다시 시도해 주세요."));
    settlementFeedbackArmed.current=false;
    settlementFeedbackGeneration.current++;
    alive.current = true;let live=true;cloudChecked.current=false;loadedIdentity.current=undefined;lastBackedUp.current=null;setReady(false);setError(null);setBackupState({busy:false,lastAt:null,error:null});
    // BL-25: 끄기 스위치를 먼저 읽어서, 열자마자 도는 정산도 꺼진 규칙을 안다.
    Promise.all([loadFeatureSwitches(),AsyncStorage.getItem(key)]).then(async ([,raw]) => {
      if (!alive.current||!live) return;
      let recovered=null;
      if(!raw&&isCloudAccount(userId)){try{recovered=await latestRoutineBackup(userId!);if(live)cloudChecked.current=true;}catch(e){if(live)setBackupState({busy:false,lastAt:null,error:e instanceof Error?e.message:"백업을 확인하지 못했어요."});}}
      else cloudChecked.current=true;
      if(!live)return;
      const parsed = recovered?.data ?? (raw ? JSON.parse(raw) as RoutineData : initialData ?? emptyData());
      // Repair what build 50 saved in a shape the check refuses, then set aside any line that still fails (S1-08), and save.
      const saved = openSavedData(parsed);
      // The record as it was before lines were set aside, once more as a whole, for going back.
      if (raw && setAsideCount(saved) > setAsideCount(parsed)) await AsyncStorage.setItem(`${key}.before-safe-load`, raw);
      const migrated = migrateN3Deck(saved);
      if (migrated !== saved && raw && !await AsyncStorage.getItem(`${key}.backup.n3-unified.v1`)) {
        await AsyncStorage.setItem(`${key}.backup.n3-unified.v1`, raw);
      }
      const grown = initializeHabitOrder(reconcileStudyExclusions(reconcileAdditionalRewards(settleMorningWords(settleBookTimer(migrateDailyPlan(retireHabitGoals(advanceBoriGrowth(migrated, routineDay())))),routineDay()),routineDay()),routineDay()),routineDay());
      if (recovered||grown !== parsed) await AsyncStorage.setItem(key, JSON.stringify(grown));
      if (!alive.current||!live) return;
      if(recovered){lastBackedUp.current=grown;setBackupState({busy:false,lastAt:recovered.createdAt,error:null});}
      loadedIdentity.current=userId;current.current = grown; setData(grown); setReady(true);
    }).catch(e => { if (alive.current&&live) setError(e instanceof Error ? e.message : "저장한 데이터를 읽지 못했어요."); });
    const tick = () => { setNow(new Date()); void refreshNative(); };
    tick();
    const timer = setInterval(() => { if (AppState.currentState === "active") tick(); }, 15000);
    const listener = AppState.addEventListener("change", state => { if (state === "active") tick(); });
    return () => {live=false; alive.current = false; clearInterval(timer); listener.remove(); };
  }, [key, refreshNative,initialData,dropUnsaved]);
  const update = useCallback((fn: (current: RoutineData) => RoutineData, feedback?:FeedbackSaveOptions,boundary?:FeedbackBoundary) => {
    const operation = queue.current.catch(() => {}).then(async () => {
      if (!userId || identity.current!==userId || loadedIdentity.current!==userId || !alive.current || !ready) throw new Error("데이터를 불러온 뒤 다시 시도해 주세요.");
      if(boundary?.restoreGeneration!==undefined&&boundary.restoreGeneration!==settlementFeedbackGeneration.current)throw new Error('복원할 데이터의 계정 또는 세대가 바뀌었어요.');
      if (routineDay() !== expectedDay) {
        setNow(new Date());
        throw new Error("새 하루가 시작됐어요. 화면을 확인하고 다시 시도해 주세요.");
      }
      const generation=settlementFeedbackGeneration.current,before = current.current,next = settleChange(before,fn,expectedDay);
      await AsyncStorage.setItem(key, JSON.stringify(next));
      if(boundary?.restoreGeneration!==undefined&&generation!==settlementFeedbackGeneration.current)throw new Error('복원 중 계정 또는 데이터 세대가 바뀌었어요.');
      if (alive.current&&identity.current===userId) {
        // Commit the import's UI-only silence boundary after disk success, before its data renders.
        if(boundary?.restoreGeneration!==undefined&&next!==before){settlementFeedbackGeneration.current++;settlementFeedbackArmed.current=false;}
        current.current = next; setData(next); setError(null);
        if(feedback&&generation===settlementFeedbackGeneration.current&&(boundary?.settlementGeneration===undefined||boundary.settlementGeneration===generation))publishPenaltyFeedback(userId,newPenaltyReceipts(before,next,feedback.penaltyReason,feedback.nativeConfirmed));
        // Answers made during this save were worked out without it, so they are laid on top of it again.
        const waiting=unsaved.current;
        if(waiting.answers.length){try{waiting.head=waiting.answers.reduce((state,a)=>settleChange(state,a.fn,a.day),next);setAhead(waiting.head);}catch(e){dropUnsaved(e);}}
      }
    });
    queue.current = operation;
    return operation;
  }, [key, userId, ready, expectedDay,dropUnsaved]);
  // Writes in the same queue as update, so saves stay in order. One write carries every answer made so far.
  const saveUnsaved=useCallback(async()=>{
    // Let the next card reach the screen before the big JSON.stringify.
    await new Promise(resolve=>setTimeout(resolve,0));
    const waiting=unsaved.current;waiting.scheduled=false;
    const snapshot=waiting.head,batch=[...waiting.answers],before=current.current;
    if(!snapshot||!batch.length)return;
    const owner=waiting.answers[0].owner;
    try{
      if(identity.current!==owner||loadedIdentity.current!==owner||!alive.current)throw new Error("데이터를 불러온 뒤 다시 시도해 주세요.");
      await AsyncStorage.setItem(`routine.v1.${owner}`,JSON.stringify(snapshot));
      // Only what this write carried: a failure or account change may have replaced the list meanwhile.
      waiting.answers=waiting.answers.filter(a=>!batch.includes(a));
      if(alive.current&&identity.current===owner){
        current.current=snapshot;setData(snapshot);setError(null);
        const requested=new Map(batch.flatMap(a=>(a.feedback??[]).map(r=>[r.key,r] as const)));
        const receipts=newPenaltyReceipts(before,snapshot,'').flatMap(r=>{const candidate=requested.get(r.key);return candidate?[{...r,reason:candidate.reason,nativeConfirmed:candidate.nativeConfirmed}]:[]});
        if(receipts.length)publishPenaltyFeedback(owner,receipts);
        if(!waiting.answers.length){waiting.head=null;setAhead(null);}
      }
      batch.forEach(a=>a.resolve());
    }catch(e){dropUnsaved(e);}
  },[dropUnsaved]);
  const updateNow=useCallback((fn:(current:RoutineData)=>RoutineData,feedback?:FeedbackSaveOptions)=>{
    if (!userId || identity.current!==userId || loadedIdentity.current!==userId || !alive.current || !ready) throw new Error("데이터를 불러온 뒤 다시 시도해 주세요.");
    if (routineDay() !== expectedDay) { setNow(new Date()); throw new Error("새 하루가 시작됐어요. 화면을 확인하고 다시 시도해 주세요."); }
    const waiting=unsaved.current;
    const before=waiting.head??current.current;
    waiting.head=settleChange(before,fn,expectedDay);setAhead(waiting.head);
    const receipts=feedback?newPenaltyReceipts(before,waiting.head,feedback.penaltyReason,feedback.nativeConfirmed):undefined;
    const saved=new Promise<void>((resolve,reject)=>{waiting.answers.push({fn,day:expectedDay,owner:userId,resolve,reject,feedback:receipts});});
    if(!waiting.scheduled){waiting.scheduled=true;queue.current=queue.current.catch(()=>{}).then(saveUnsaved);}
    return saved;
  },[userId,ready,expectedDay,saveUnsaved]);
  useEffect(()=>{
    if(!ready)return;
    if(reconcilePriorityPlans(data,expectedDay)!==data){void update(s=>s).catch(()=>{});return;}
    const subjects=[...new Set((data.handwritingReceipts??[]).filter(r=>r.rewardStatus==='pending').map(r=>r.subject))];
    if(subjects.some(subject=>handwritingAccess(data,subject).ready))void update(s=>s).catch(()=>{});
  },[ready,now,data.handwritingReceipts,data.bookTimer,data.bookSessions,update]);
  // Copies closed play stretches from the phone so they reach backups. Unchanged status writes nothing.
  useEffect(()=>{
    if(!ready||!native||mergePlayLog(current.current,native)===current.current)return;
    void update(s=>mergePlayLog(s,native)).catch(()=>{});
  },[ready,native,update]);
  const undoStudy=useCallback(async()=>{
    // What the learner sees may still be saving. If that save fails, the answer before it must not be undone instead.
    const eventId=(unsaved.current.head??current.current).studyUndo?.eventId;
    await update(s=>{
      if(s.studyUndo?.eventId!==eventId)throw new Error('방금 채점이 저장되지 않아 취소할 수 없어요.');
      const next=undoStudyAnswer(s,expectedDay),from=studyLedger(getDay(s,expectedDay)),to=studyLedger(getDay(next,expectedDay));
      if(!native?.supportsOrderBonus){delete from.order;delete to.order;}
      if(JSON.stringify(from)!==JSON.stringify(to)&&native?.enabled&&native.rewardMode){
        if(!native.supportsStudyUndo)throw new Error('보상까지 되돌리려면 채점 취소를 지원하는 새 아이폰 빌드가 필요해요.');
        return {...next,pendingStudyAdjustment:{eventId:s.studyUndo!.eventId,day:expectedDay,from,to}};
      }
      return next;
    });
  },[update,expectedDay,native?.enabled,native?.rewardMode,native?.supportsStudyUndo,native?.supportsOrderBonus]);
  // 마지막으로 올린 백업 내용의 지문(기기에 남김). 자동 백업은 이것과 같으면 새 파일을 만들지 않는다.
  const autoFingerprint=useRef<string|null>(null);
  /** 백업 한 번. auto면 내용이 지난번에 올린 것과 같을 때 건너뛴다. 동시에 두 번 돌지 않는다(backupBusy). */
  const runBackup=useCallback(async(auto:boolean):Promise<void>=>{
    if(!isCloudAccount(userId))throw new Error('실제 앱 계정으로 로그인하면 백업할 수 있어요.');
    if(!ready||backupBusy.current)return;
    backupBusy.current=true;setBackupState(s=>({...s,busy:true,error:null}));const snapshot=current.current;
    try{
      if(!cloudChecked.current){const previous=await latestRoutineBackup(userId!);if(previous)throw new Error('기존 백업이 있어요. 먼저 백업 복구로 확인해 주세요.');cloudChecked.current=true;}
      const at=await uploadRoutineBackup(snapshot,userId!,{skipIfFingerprint:auto?autoFingerprint.current:null,onFingerprint:f=>{autoFingerprint.current=f;void AsyncStorage.setItem(`${key}.auto-backup-hash`,f).catch(()=>{});}});
      if(identity.current===userId){lastBackedUp.current=snapshot;setBackupState(s=>({busy:false,lastAt:at??s.lastAt,error:null}));}}
    catch(e){if(identity.current===userId)setBackupState(s=>({...s,busy:false,error:e instanceof Error?e.message:'백업 실패'}));throw e;}
    finally{backupBusy.current=false;}
  },[userId,ready,key]);
  const backupNow=useCallback(()=>runBackup(false),[runBackup]);
  const restoreBackup=useCallback(async()=>{
    const generation=settlementFeedbackGeneration.current;
    if(!isCloudAccount(userId))throw new Error('백업한 계정으로 로그인해 주세요.');
    const backup=await latestRoutineBackup(userId!);if(!backup)throw new Error('아직 저장된 백업이 없어요.');
    if(!alive.current||identity.current!==userId||loadedIdentity.current!==userId||generation!==settlementFeedbackGeneration.current)throw new Error('복원할 데이터의 계정 또는 세대가 바뀌었어요.');
    await AsyncStorage.setItem(`${key}.before-restore`,JSON.stringify(current.current));
    await update(s=>{void s;return migrateN3Deck(backup.data);},undefined,{restoreGeneration:generation});
    if(identity.current===userId&&settlementFeedbackGeneration.current>=generation&&settlementFeedbackGeneration.current<=generation+1){cloudChecked.current=true;setBackupState({busy:false,lastAt:backup.createdAt,error:null});}
  },[userId,update,key]);
  // Idea #67: the record as it was is kept once more first, then the plan is made from the latest saved state.
  const restoreSetAside=useCallback(async()=>{
    const generation=settlementFeedbackGeneration.current;
    if(!alive.current||identity.current!==userId||loadedIdentity.current!==userId)throw new Error('복원할 데이터의 계정 또는 세대가 바뀌었어요.');
    await AsyncStorage.setItem(`${key}.before-restore-aside`,JSON.stringify(current.current));
    let result={back:0,stay:0};
    await update(s=>{const plan=planRestore(s);result={back:plan.back,stay:plan.stay};return plan.next;},undefined,{restoreGeneration:generation});
    return result;
  },[update,key,userId]);
  // 자동 백업: 바뀐 뒤 5초 기다렸다가, 마지막 자동 백업에서 6시간이 지났을 때만 올린다(11/14 용량 초과 사고). 시각은 기기에 남겨 앱을 다시 켜도 이어진다.
  // 내용이 지난번에 올린 것과 같으면(지문 비교) 새 파일 없이 시각만 남긴다. 실패하면 30분 쉬었다가 다시 해 본다.
  const autoAt=useRef<number|null|undefined>(undefined),autoRetryAt=useRef(0);
  useEffect(()=>{autoAt.current=undefined;autoFingerprint.current=null;autoRetryAt.current=0;if(!userId)return;
    void AsyncStorage.multiGet([`${key}.auto-backup-at`,`${key}.auto-backup-hash`]).then(rows=>{const v=Object.fromEntries(rows);autoFingerprint.current=v[`${key}.auto-backup-hash`]||null;const at=v[`${key}.auto-backup-at`];autoAt.current=at?Number(at):null}).catch(()=>{autoAt.current=null});},[key,userId]);
  useEffect(()=>{
    const due=()=>autoAt.current!==undefined&&autoBackupDue(autoAt.current)&&Date.now()>=autoRetryAt.current;
    if(!ready||!cloudChecked.current||!isCloudAccount(userId)||data===lastBackedUp.current||!due())return;
    const timer=setTimeout(()=>{if(!due())return;void runBackup(true).then(()=>{const at=Date.now();autoAt.current=at;void AsyncStorage.setItem(`${key}.auto-backup-at`,String(at)).catch(()=>{});}).catch(()=>{autoRetryAt.current=Date.now()+AUTO_BACKUP_RETRY_MS;});},5000);
    return()=>clearTimeout(timer);
  },[ready,userId,data,runBackup,backupState.busy,key]);
  const dayKey = expectedDay;
  const syncDecks = useCallback(async () => {
    if (!userId || loadedIdentity.current!==userId || !ready || receiving.current) return 0;
    receiving.current = true; setSyncingDecks(true); setDeckError(null);
    try {
      const owner=cloudUserId??userId;
      const decks = await receiveDecks(owner);
      if (!alive.current) return 0;
      let changed = 0;
      if (decks.length) await update(current => decks.reduce((state, deck) => {
        const next = mergeStudyDeck(state, deck); if (next !== state) changed++; return next;
      }, current));
      if(isCloudAccount(owner)){
        const summaries=await receiveLearningSummaries(owner);
        if(summaries.length)await update(s=>({...s,learningSummaries:mergeLearningSummaries(s.learningSummaries??[],summaries)}));
      }
      return changed;
    } catch (e) { if (alive.current) setDeckError(e instanceof Error ? e.message : "덱을 받지 못했어요."); return -1; }
    finally { receiving.current = false; if (alive.current) setSyncingDecks(false); }
  }, [userId,cloudUserId, ready, update]);
  useEffect(() => {
    if (ready) void syncDecks();
    const listener = AppState.addEventListener("change", state => { if (state === "active" && ready) void syncDecks(); });
    return () => listener.remove();
  }, [ready, syncDecks]);
  // 기록이 저장되거나 04시에 하루가 바뀌면 연속 실천 위젯에 같은 값을 넘긴다. 홈의 연속 실천과 같은 계산이다.
  useEffect(()=>{if(ready)writeStreakWidget(streakWidgetPayload(data,dayKey));},[ready,data,dayKey]);
  // BL-65: 잠금 화면 목표 위젯. BL-45 스위치를 읽기 전에는 쓰지 않는다(이유가 잠금 화면에 먼저 나가지 않게).
  const [hideLockSubject,,hideLockSubjectLoaded]=useHideLockSubject();
  useEffect(()=>{if(ready&&hideLockSubjectLoaded)writeGoalWidget(goalWidgetForLockScreen(goalWidgetPayload(data,dayKey),hideLockSubject));},[ready,data,dayKey,hideLockSubject,hideLockSubjectLoaded]);
  // 앱 아이콘: 12시 기준 오전·오후 칸마다 그날 동물의 표정으로 바꾼다(appIcon.ts). 앱이 열려 있을 때만 바뀐다.
  const iconSlot=appIconSlot(now.getHours());
  useEffect(()=>{if(ready)void syncAppIcon(dayKey,now.getHours(),streakWidgetPayload(data,dayKey).todayDone);},[ready,data,dayKey,iconSlot]);// eslint-disable-line react-hooks/exhaustive-deps
  const today=getDay(data,dayKey),paid=today.paid;
  const bonus=today.bonus;
  const adjustment=data.pendingStudyAdjustment;
  useEffect(()=>{
    if(!ready||!adjustment)return;
    let active=true;
    const operation=adjustment.day===dayKey?adjustStudyRewards(adjustment.day,adjustment.from,adjustment.to):Promise.resolve();
    void operation.then(async()=>{
      if(!active)return;
      await update(s=>s.pendingStudyAdjustment?.eventId===adjustment.eventId?{...s,pendingStudyAdjustment:undefined}:s);await refreshNative();
    }).catch(e=>{if(active)setError(e instanceof Error?e.message:'학습 보상을 되돌리지 못했어요. 다시 시도해 주세요.');});
    return()=>{active=false};
  },[ready,adjustment,adjustmentAttempt,dayKey,update,refreshNative]);
  const priority=priorityGate(data,dayKey,now.getTime());
  useEffect(()=>{if(ready&&native?.supportsPriorityGate)void syncPriorityGate(dayKey,data.priorityPolicy?.enabled?data.priorityPolicy.from:'',priority.complete).then(refreshNative).catch(e=>setError(e.message));},[ready,native?.supportsPriorityGate,native?.enabled,native?.rewardMode,dayKey,data.priorityPolicy?.enabled,data.priorityPolicy?.from,priority.complete,refreshNative]);
  const t=data.bookTimer;
  const focusUntil=focusLockUntil(t);
  useEffect(()=>{
    if(ready&&native?.policyVersion&&native.policyVersion>=2)void syncFocusWindow(focusUntil).then(refreshNative).catch(e=>setError(e.message));
  },[ready,native?.policyVersion,focusUntil,refreshNative]);
  // BL-59 (decision #51): the phone opens a rest earned by study without the gate, until this time.
  const restUntil=restWindowUntil(t,now.getTime());
  useEffect(()=>{
    if(ready&&native?.supportsRestWindow)void syncRestWindow(restUntil).then(refreshNative).catch(e=>setError(e.message));
  },[ready,native?.supportsRestWindow,restUntil,refreshNative]);
  // BL-25: 규칙 스위치를 끄고 켠 시각을 기록(ruleOff)에 남긴다. 정산은 이 기간에 걸린 몫을 건너뛴다.
  const switches=useFeatureSwitches();
  useEffect(()=>{if(ready&&syncRuleOff(data)!==data)void update(s=>syncRuleOff(s)).catch(e=>setError(e.message));},[ready,data,switches]);// eslint-disable-line react-hooks/exhaustive-deps
  // Promises, interest and stakes settle as soon as they are due: on open, on a new day, and whenever the saved data changes.
  useEffect(()=>{if(!ready)return;const announce=settlementFeedbackArmed.current,generation=settlementFeedbackGeneration.current;settlementFeedbackArmed.current=true;if(reconcileCommitments(data)!==data)void update(s=>reconcileCommitments(s),announce?{penaltyReason:'약속한 시각에 시작하지 못했어요'}:undefined,{settlementGeneration:generation}).catch(e=>setError(e.message));},[ready,data,dayKey,Math.floor(now.getTime()/60000)]);// eslint-disable-line react-hooks/exhaustive-deps
  // S1-10: starting focus as reserved pays 5 minutes once a day; settled here like the promises above.
  useEffect(()=>{if(ready&&settleReservationReward(data)!==data)void update(s=>settleReservationReward(s)).catch(e=>setError(e.message));},[ready,data]);
  // The phone keeps a fixed-size log. A new receipt can replace the oldest row without changing its length.
  useEffect(()=>{if(ready&&native?.supportsEmergencyUnlock&&reconcileEmergency(data,native.emergencyLog)!==data)void update(s=>reconcileEmergency(s,native.emergencyLog)).catch(e=>setError(e.message));},[ready,native?.supportsEmergencyUnlock,native?.emergencyLog,data.emergencyPending?.id,data.emergencyUnlocks?.length]);
  const eveningOnTime=finishedEveningByDeadline(data,dayKey,now.getTime());
  const eveningSync=useRef<{account?:string;day:string;completed:boolean;attempts:number;failedAtMinute?:number}|undefined>(undefined);
  const eveningSyncMinute=Math.floor(now.getTime()/60000);
  useEffect(()=>{
   if(!ready||!native?.enabled||!native.rewardMode||!native.supportsEveningRoutinePenalty){eveningSync.current=undefined;return;}
   if(native.day!==dayKey)return;
   const previous=eveningSync.current;
   const same=previous&&previous.account===userId&&previous.day===dayKey&&previous.completed===eveningOnTime?previous:undefined;
   if(same&&(same.failedAtMinute===undefined||same.attempts>=3||eveningSyncMinute<=same.failedAtMinute))return;
   const request={account:userId,day:dayKey,completed:eveningOnTime,attempts:(same?.attempts??0)+1};
   eveningSync.current=request;
   // Retry a failed write in a later minute, up to two times for the same state.
   void syncEveningCompletion(dayKey,eveningOnTime).then(refreshNative).catch(e=>{
    if(eveningSync.current!==request)return;
    eveningSync.current={...request,failedAtMinute:Math.floor(Date.now()/60000)};
    if(alive.current)setError(e.message);
   });
  },[ready,userId,native?.enabled,native?.rewardMode,native?.supportsEveningRoutinePenalty,native?.day,dayKey,eveningOnTime,eveningSyncMinute,refreshNative]);
  const eveningReceipts=native?.supportsEveningRoutinePenalty?native.eveningPenaltyByDay:undefined;
  const eveningDeviceDay=native?.day;
  useEffect(()=>{
   if(ready&&eveningReceipts&&eveningDeviceDay&&reconcileEveningPenalties(data,eveningDeviceDay,eveningReceipts)!==data){
    void update(s=>reconcileEveningPenalties(s,eveningDeviceDay,eveningReceipts)).catch(e=>setError(e.message));
   }
  },[ready,eveningReceipts,eveningDeviceDay,data.eveningPenaltyByDay,update]);
  const breakAlarm=breakAlarmAt(t),[ringAlarm]=useRestAlarmSetting();
  // S2-12: the rest end is a time the user chose, so its face never worries.
  const breakFace=breakAlarm===null?undefined:notificationFace({at:breakAlarm,kind:'chosen',today:dayKey,todayDone:streakWidgetPayload(data,dayKey).todayDone});
  useEffect(()=>{if(ready)void syncBreakAlarm(breakAlarm,ringAlarm,breakFace).catch(e=>setError(e.message));},[ready,breakAlarm,ringAlarm,breakFace]);
  // S2-24: ask for the real alarm when focus starts with the bell on, before the first rest ends (once; nothing is saved).
  const focusing=t?.phase==='focus'&&!!t.running;
  useEffect(()=>{if(ready&&focusing&&ringAlarm)void prepareBreakAlarm(true);},[ready,focusing,ringAlarm]);
  useEffect(() => {
    let active = true;
      if (ready && !adjustment && native?.enabled && native.rewardMode) {
      syncRoutineRewards(dayKey,native.policyVersion&&native.policyVersion>=2?{...paid,book:bonus?.book??0,extra:bonus?.words??0,quick:bonus?.quick??0,wordDailyCap:wordDailyCap(data,dayKey),...(native.supportsOrderBonus?{order:bonus?.order??0}:{}),...(native.supportsFreeStudyRewards?{freeStudy:bonus?.freeStudy??0}:{}),...rewardSyncExtras(data,dayKey,native)}:paid).then(() => refreshNative()).catch(e => {
        if (active && alive.current) setError(e instanceof Error ? e.message : "이용 시간 연결에 실패했어요.");
      });
    }
    return () => { active = false; };
    }, [ready, adjustment,dayKey, paid.morning, paid.words, paid.gym,bonus?.book,bonus?.words,bonus?.quick,bonus?.order,bonus?.freeStudy,bonus?.handwriting,bonus?.focusBreak,bonus?.speaking,bonus?.content,bonus?.promise,bonus?.reservation,bonus?.japaneseRecitation,pushupMinutes(data.days[dayKey]),penaltyMinutesOnDay(data,dayKey),native?.supportsMinuteHandwriting,native?.supportsSpeakingRewards,native?.supportsContentRewards,native?.supportsPromiseRewards,wordDailyCap(data,dayKey),native?.supportsOrderBonus,native?.supportsFreeStudyRewards,native?.supportsHandwritingRewards,native?.policyVersion, native?.enabled, native?.rewardMode, refreshNative]);
  const retryStudyAdjustment=useCallback(()=>setAdjustmentAttempt(n=>n+1),[]);
  const readSaved=useCallback(()=>current.current,[]);
  const shown=ahead??data;
  // When a save only catches up with what is already on screen, nothing here changes and no screen redraws.
  const value=useMemo(()=>({accountId:userId, data:shown, ready, error, native, refreshNative, dayKey, now, update,updateNow,readSaved,undoStudy,retryStudyAdjustment, syncingDecks, deckError, syncDecks,backupState,backupNow,restoreBackup,restoreSetAside }),[userId,shown,ready,error,native,refreshNative,dayKey,now,update,updateNow,readSaved,undoStudy,retryStudyAdjustment,syncingDecks,deckError,syncDecks,backupState,backupNow,restoreBackup,restoreSetAside]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useRoutine() {
  const value = useContext(Context);
  if (!value) throw new Error("RoutineProvider is required");
  return value;
}
export function useOptionalRoutine() { return useContext(Context); }

