/**
 * "이상해요" 복사 글(BL-31)에 넣을 최근 발자국: 화면 이동과 버튼 누름을 최근 20개만 메모리에 둔다.
 * 저장하지 않고(앱을 끄면 사라짐), 서버로 보내지 않는다. 기기에서 복사할 때만 읽는다.
 * 담는 것은 코드에 박힌 이름뿐이다: 화면 이름(route name), 버튼 종류와 아이콘 이름, 개발자가 붙인 고정 이름(trail prop).
 * 버튼 글자(label)·화면 params·입력 글은 담지 않는다. 덱 이름처럼 사용자 글이 버튼 글자에 들어가는 곳이 있어서다.
 */
export const TRAIL_LIMIT=20;
export type TrailEntry={at:number;kind:'screen'|'tap';name:string;screen?:string};

const entries:TrailEntry[]=[];
let currentScreen:string|null=null;

/** 코드 이름만 받아도, 혹시 섞일 수 있는 글을 줄인다: 영문·숫자·한글·몇 가지 기호만, 숫자는 #, 24자. */
export function cleanTrailName(raw:string):string{
 return raw.replace(/[0-9]/g,'#').replace(/[^A-Za-z#가-힣·._:\- ]/g,'').replace(/\s+/g,' ').trim().slice(0,24)||'?';
}
function push(entry:TrailEntry){entries.push(entry);if(entries.length>TRAIL_LIMIT)entries.splice(0,entries.length-TRAIL_LIMIT);}

/** NavigationContainer onStateChange에서 부른다. 같은 화면이 이어지면 다시 적지 않는다. */
export function noteScreen(routeName:string|undefined|null,now=Date.now()){
 if(!routeName)return;
 const name=cleanTrailName(routeName);
 if(name===currentScreen)return;
 currentScreen=name;push({at:now,kind:'screen',name});
}
/** 공통 버튼(Action·Link·IconAction·Choice·NavCard·MenuRow)이 누를 때 부른다. what은 "Action·copy-outline"처럼 종류와 아이콘. */
export function noteTap(what:string,now=Date.now()){
 try{push({at:now,kind:'tap',name:cleanTrailName(what),...(currentScreen?{screen:currentScreen}:{})});}catch{/* 발자국이 버튼을 막지 않는다 */}
}
/** 공통 버튼에서 쓰는 이름: trail prop(고정 이름)이 있으면 그것, 없으면 종류·아이콘. */
export function tapName(component:string,icon?:string|null,trail?:string){return trail?`${component}·${trail}`:icon?`${component}·${icon}`:component;}

export function currentTrailScreen(){return currentScreen;}
/** 오래된 것부터 최근까지, 복사본. */
export function recentTrail():TrailEntry[]{return entries.map(e=>({...e}));}
/** 테스트용. */
export function resetTrail(){entries.length=0;currentScreen=null;}
