import type {SelfCheckResult} from './selfCheck';
import {selfCheckLines} from './selfCheck';
import {recentFeatureErrors} from './featureErrors';
import type {TrailEntry} from './trail';

/**
 * 어디서든 "이상해요"(BL-31, 결정 #20): 누르면 지금 상황을 한 번에 글로 만들어 클립보드에 복사한다. 보내지 않는다.
 * 담는 것: 빌드 번호 · 기기 종류와 iOS 버전 · 누른 곳 · 지금 화면 · 최근 이동과 버튼 20개 · 자동 확인 결과 · 최근 칸막이 오류(칸 이름·종류·시각).
 * 담지 않는 것: 일기·사진·금액·입력 글·버튼 글자·화면 params·오류 메시지 원문. 이 파일은 받은 값만 글로 만든다(부작용 없음).
 */
export type StrangeDevice={orientation:'가로'|'세로';keyboard:boolean;sound:string};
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
 /** BL-118: 화면 방향·키보드·재생 중 소리. 값은 고정 낱말뿐이다. */
 device?:StrangeDevice;
 /** BL-134: 탭을 누른 뒤 첫 프레임까지 걸린 ms. 코드의 탭 이름과 숫자뿐이다. */
 tabTimings?:{tab:string;ms:number}[];
};

const WHERE:Record<string,string>={settings:'설정','focus.menu':'큰 타이머 ⋯ 메뉴',twofinger:'두 손가락',title:'화면 제목',corner:'구석 버튼'};
const two=(n:number)=>String(n).padStart(2,'0');
/** 누른 순간 기준 상대 시간(−3분 12초). 절대 시각은 맨 윗줄 하나만 둔다: "시각+화면" 묶음은 생활 패턴이 된다(Sophie 사전 의견 ①). */
export function ago(t:number,now:number){const s=Math.max(0,Math.round((now-t)/1000)),m=Math.floor(s/60);return m?`−${m}분 ${s%60}초`:`−${s}초`;}
const day=(d:Date)=>`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
export function whereLabel(where:string){return WHERE[where]??(where.startsWith('rest.')?`잠시 쉬어요 칸(${where.slice(5)})`:where);}

/** 자동 확인 줄. 기록 불러오기 실패 문구에는 금액·날짜가 섞일 수 있어 오류 종류만 남긴다(Sophie ③). 나머지 detail은 코드에 박힌 문구다. 한 줄 80자. */
const clip=(line:string)=>[...line].length>80?[...line].slice(0,79).join('')+'…':line;
export function safeSelfCheck(results:SelfCheckResult[]):SelfCheckResult[]{return results.map(r=>r.id==='records'&&r.state==='fail'?{...r,detail:'불러오지 못했어요. (오류 문구는 담지 않아요)'}:r);}

/** 복사를 시작한 버튼 자기 자신(−0초)은 정보가 없어 뺀다. 1초 안에 찍힌 마지막 버튼 하나만 뺀다(BL-118). */
export function trimSelfTap(trail:TrailEntry[],now:number):TrailEntry[]{
 const last=trail[trail.length-1];
 return last&&last.kind==='tap'&&now-last.at<1000?trail.slice(0,-1):trail;
}
export function buildStrangeReport(input:StrangeReportInput):string{
 const p={...input,trail:trimSelfTap(input.trail,input.now.getTime())};
 const lines:string[]=[];
 lines.push(`[이상해요] ${day(p.now)}`);
 lines.push(`빌드: ${p.installedBuild??'알 수 없음'} (앱 안 확인표 ${p.checklistBuild}) · ${p.platform}${p.osVersion!=null?' '+p.osVersion:''}`);
 if(p.device)lines.push(`화면: ${p.device.orientation} · 키보드 ${p.device.keyboard?'열림':'닫힘'} · 소리 ${p.device.sound}`);
 lines.push(`누른 곳: ${whereLabel(p.where)}`);
 lines.push(`지금 화면: ${p.screen??'알 수 없음'}`);
 if(p.tabTimings?.length)lines.push(clip(`탭 전환(누름→첫 프레임, 오래된 것 → 최근): ${p.tabTimings.map(t=>`${t.tab} ${t.ms}ms`).join(' · ')}`));
 lines.push(`최근 이동·버튼 ${p.trail.length}개 (오래된 것 → 최근, 누른 순간 기준):`);
 if(!p.trail.length)lines.push('  (없음)');
 const now=p.now.getTime();
 for(const e of p.trail)lines.push(`  ${ago(e.at,now)} ${e.kind==='screen'?'화면':'버튼'} ${e.name}${e.kind==='tap'&&e.screen?` @${e.screen}`:''}`);
 lines.push(...selfCheckLines(safeSelfCheck(p.selfCheck)).map(clip));
 lines.push(p.errors.length?`최근 칸막이 오류 ${p.errors.length}개:`:'최근 칸막이 오류: 없음');
 for(const e of p.errors)lines.push(`  ${ago(e.at,now)} ${e.area} (${e.kind})`);
 return lines.join('\n');
}

/** 최근 칸막이 오류(BL-25 featureErrors): 칸 이름·종류·시각 최근 3개. 메시지 원문은 거기서부터 없다. */
const defaultErrors=():StrangeError[]=>recentFeatureErrors();
let errorSource:()=>StrangeError[]=defaultErrors;
/** 테스트용으로 바꿔 끼운다. null이면 BL-25 기본으로 돌아간다. */
export function setStrangeErrorSource(next:(()=>StrangeError[])|null){errorSource=next??defaultErrors;}
/** 공급자가 실패하거나 이상한 값을 줘도 복사는 된다. 칸 이름·종류·시각만 남긴다. */
export function recentStrangeErrors():StrangeError[]{
 try{return errorSource().slice(-3).map(e=>({area:String(e.area).slice(0,40),kind:String(e.kind).slice(0,20),at:Number(e.at)||0}));}catch{return [];}
}
