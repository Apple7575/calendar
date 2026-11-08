/**
 * BL-41: 어디서든 "이상해요" 시트를 여는 작은 알림판. 두 손가락·화면 제목·구석 버튼이 open()을 부르고,
 * 앱 맨 바깥 StrangeHost 하나가 듣고 있다가 시트를 띄운다. 화면 코드가 시트를 직접 들고 있지 않게 하려는 것.
 */
export type StrangeOpen=(where:string)=>void;
const listeners=new Set<StrangeOpen>();
export function onStrangeOpen(fn:StrangeOpen){listeners.add(fn);return()=>{listeners.delete(fn);};}
/** where: 'twofinger' | 'title' | 'corner' | 'settings' … 듣는 곳이 없으면(테스트·웹 일부) 아무 일도 없다. */
export function openStrange(where:string){for(const fn of listeners){try{fn(where);}catch{/* 시트가 실패해도 화면은 그대로 */}}}
