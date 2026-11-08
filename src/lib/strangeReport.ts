import type {SelfCheckResult} from './selfCheck';
import {selfCheckLines} from './selfCheck';
import type {TrailEntry} from './trail';

/**
 * 어디서든 "이상해요"(BL-31, 결정 #20): 누르면 지금 상황을 한 번에 글로 만들어 클립보드에 복사한다. 보내지 않는다.
 * 담는 것: 빌드 번호 · 기기 종류와 iOS 버전 · 누른 곳 · 지금 화면 · 최근 이동과 버튼 20개 · 자동 확인 결과 · 최근 칸막이 오류(칸 이름·종류·시각).
 * 담지 않는 것: 일기·사진·금액·입력 글·버튼 글자·화면 params·오류 메시지 원문. 이 파일은 받은 값만 글로 만든다(부작용 없음).
 */
export type StrangeError={area:string;kind:string;at:number};
export type StrangeReportInput={
 now:Date;
 /** 누른 곳: 'settings' | 'focus.menu' | 'rest.<칸 이름>' */
 where:string;
 installedBuild:string|null;checklistBuild:number;
 platform:string;osVersion:string|number|null;
 screen:string|null;
 trail:TrailEntry[];
 selfCheck:SelfCheckResult[];
 errors:StrangeError[];
};

const WHERE:Record<string,string>={settings:'설정','focus.menu':'큰 타이머 ⋯ 메뉴'};
const two=(n:number)=>String(n).padStart(2,'0');
const hms=(t:number)=>{const d=new Date(t);return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;};
const day=(d:Date)=>`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
export function whereLabel(where:string){return WHERE[where]??(where.startsWith('rest.')?`잠시 쉬어요 칸(${where.slice(5)})`:where);}

/** 자동 확인 줄의 detail에는 오류 메시지가 들어갈 수 있어(기록 불러오기 실패) 80자로 자른다. */
const clip=(line:string)=>[...line].length>80?[...line].slice(0,79).join('')+'…':line;

export function buildStrangeReport(p:StrangeReportInput):string{
 const lines:string[]=[];
 lines.push(`[이상해요] ${day(p.now)}`);
 lines.push(`빌드: ${p.installedBuild??'알 수 없음'} (앱 안 확인표 ${p.checklistBuild}) · ${p.platform}${p.osVersion!=null?' '+p.osVersion:''}`);
 lines.push(`누른 곳: ${whereLabel(p.where)}`);
 lines.push(`지금 화면: ${p.screen??'알 수 없음'}`);
 lines.push(`최근 이동·버튼 ${p.trail.length}개 (오래된 것 → 최근):`);
 if(!p.trail.length)lines.push('  (없음)');
 for(const e of p.trail)lines.push(`  ${hms(e.at)} ${e.kind==='screen'?'화면':'버튼'} ${e.name}${e.kind==='tap'&&e.screen?` @${e.screen}`:''}`);
 lines.push(...selfCheckLines(p.selfCheck).map(clip));
 lines.push(p.errors.length?`최근 칸막이 오류 ${p.errors.length}개:`:'최근 칸막이 오류: 없음');
 for(const e of p.errors)lines.push(`  ${hms(e.at)} ${e.area} (${e.kind})`);
 lines.push('무엇이 이상했나요? (여기에 한두 줄 적어 주세요)');
 return lines.join('\n');
}

let errorSource:()=>StrangeError[]=()=>[];
/** 최근 칸막이 오류를 어디서 읽을지. BL-25(featureErrors.recentFeatureErrors)가 들어오면 앱 시작 때 한 번 끼운다. */
export function setStrangeErrorSource(next:(()=>StrangeError[])|null){errorSource=next??(()=>[]);}
/** 공급자가 실패하거나 이상한 값을 줘도 복사는 된다. 칸 이름·종류·시각만 남긴다. */
export function recentStrangeErrors():StrangeError[]{
 try{return errorSource().slice(-3).map(e=>({area:String(e.area).slice(0,40),kind:String(e.kind).slice(0,20),at:Number(e.at)||0}));}catch{return [];}
}
