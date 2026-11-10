import type {GoalWidgetPayload} from './goalWidget';
import {goalDueLabel,goalWeekLabel} from './goalWidgetView';

/**
 * BL-35: the words on the locked-app (Shield) screen. This is the TS mirror of the Swift extension that Ian writes after
 * Apple's approval (Windows cannot compile Swift, so a test pins these rules, as goalWidgetView.ts does for the widget).
 * Words only: no button here grants time, skips the gate, or changes a reward rule. The picture is the home friend's idle frame.
 * Cases (shield-copy-draft v1): A goal known + gate on, B no goal + gate on, C gate switch off, D value unreadable/unknown shape.
 */
export const SHIELD_TITLE='공부하면 열려요';
export const SHIELD_EMPTY_SUBTITLE='오늘 할 공부를 마치면 열 수 있어요';
export const SHIELD_UNREADABLE_SUBTITLE='루틴 친구들에서 오늘 공부를 확인해요';
export const SHIELD_BUTTONS={gate:'관문으로 가기',app:'루틴 친구들 열기',close:'닫기'} as const;
export const SHIELD_NOTIFICATION={gate:{title:'관문이 기다려요',body:'눌러서 두 손가락 30초 또는 단어 10장'},app:{title:'관문이 기다려요',body:'눌러서 루틴 친구들 열기'}} as const;
/** Cut length for the quoted reason; the real number comes from Ian's device photo (not measured yet), so it is a parameter. */
export const SHIELD_WHY_MAX=24;
export const SHIELD_FRIENDS=['C01','C02','C03','C04'] as const;
export type ShieldCase='A'|'B'|'C'|'D';
export type ShieldView={case:ShieldCase;title:string;subtitle:string[];primary:string;secondary:string;notification:{title:string;body:string};friend:string};

/** A missing or unknown friend id falls back to C01, the app's default. */
export const shieldFriend=(id:unknown):string=>typeof id==='string'&&(SHIELD_FRIENDS as readonly string[]).includes(id)?id:'C01';

function quotedWhy(why:string|null|undefined,max:number){
 const text=(why??'').replace(/\s+/g,' ').trim();
 if(!text)return null; // empty reason: no line at all, never an empty pair of quotes
 const chars=[...text];
 return `"${chars.length>max?chars.slice(0,max-1).join('')+'…':text}"`;
}

export function shieldView(input:{payload:GoalWidgetPayload|{v:number}|null;gateOn:boolean|null;friend?:unknown;today:string;whyMax?:number}):ShieldView{
 const {payload,gateOn,today}=input,friend=shieldFriend(input.friend);
 const known=!!payload&&payload.v===1&&gateOn!==null;
 const base={title:SHIELD_TITLE,secondary:SHIELD_BUTTONS.close,friend};
 if(!known)return {...base,case:'D',subtitle:[SHIELD_UNREADABLE_SUBTITLE],primary:SHIELD_BUTTONS.app,notification:SHIELD_NOTIFICATION.app};
 const goal=(payload as GoalWidgetPayload).goal,week=(payload as GoalWidgetPayload).weekStart;
 const lines:string[]=[];
 if(goal){
  const first=[goal.title,goalDueLabel(goal.dueDate,today)].filter(Boolean).join(' · ');
  lines.push(first);
  const w=goalWeekLabel(goal.week,week,today);if(w)lines.push(w);
  const why=quotedWhy(goal.why,input.whyMax??SHIELD_WHY_MAX);if(why)lines.push(why);
 }else lines.push(SHIELD_EMPTY_SUBTITLE);
 return gateOn
  ?{...base,case:goal?'A':'B',subtitle:lines,primary:SHIELD_BUTTONS.gate,notification:SHIELD_NOTIFICATION.gate}
  :{...base,case:'C',subtitle:lines,primary:SHIELD_BUTTONS.app,notification:SHIELD_NOTIFICATION.app};
}
