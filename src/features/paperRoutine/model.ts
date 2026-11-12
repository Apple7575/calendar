export type PaperPhoto={uri:string;takenAt:string};
export type PaperSheet={id:string;targetDay:string;createdAt:string;todos:string[];morningMemo:string;nightPhoto?:PaperPhoto;morningPhoto?:PaperPhoto};
export type PaperState={version:1;sheets:PaperSheet[]};
const UUID='[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const ID=new RegExp('^paper-\\d{4}-\\d{2}-\\d{2}-'+UUID+'$','i');
export function validDay(day:string){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;}
export function assertPaperId(id:string){if(!ID.test(id))throw new Error('종이 ID를 확인해 주세요.');}
const isTime=(t:unknown):t is string=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(t)&&Number.isFinite(Date.parse(t));
function assertPhoto(p:PaperPhoto){if(!p||typeof p.uri!=='string'||p.uri.length>3000||!/^file:\/\//.test(p.uri)||!isTime(p.takenAt))throw new Error('저장된 사진 정보를 확인하지 못했어요.');}
export function createPaperSheet(id:string,targetDay:string,todos:string[],createdAt:string):PaperSheet{
 assertPaperId(id);
 if(!validDay(targetDay)||!id.startsWith('paper-'+targetDay+'-')||!isTime(createdAt)||todos.length>3||todos.some(t=>typeof t!=='string'||t.length>100))throw new Error('종이 날짜와 할 일을 확인해 주세요.');
 return {id,targetDay,createdAt,todos:todos.map(t=>t.trim()),morningMemo:''};
}
export function paperStage(s:PaperSheet){return s.morningPhoto?'paired':s.nightPhoto?'nightCaptured':'prepared';}
export function attachPaperPhoto(s:PaperSheet,phase:'night'|'morning',photo:PaperPhoto,confirmedId:string):PaperSheet{
 assertPhoto(photo);
 if(s.nightPhoto!==undefined)assertPhoto(s.nightPhoto);
 if(s.morningPhoto!==undefined)assertPhoto(s.morningPhoto);
 if(s.id!==confirmedId)throw new Error('인쇄된 종이 ID가 같은지 확인해 주세요.');
 if(phase==='morning'&&!s.nightPhoto)throw new Error('어젯밤 사진을 먼저 연결해 주세요.');
 const key=phase==='night'?'nightPhoto':'morningPhoto';
 if(s[key])throw new Error('이미 연결한 사진은 그대로 보관해요.');
 return {...s,[key]:photo};
}
export function parsePaperState(raw:string|null):PaperState{
 if(raw===null)return {version:1,sheets:[]};
 const state=JSON.parse(raw) as PaperState;
 if(!state||state.version!==1||!Array.isArray(state.sheets)||state.sheets.length>1000)throw new Error('종이 기록 형식을 확인하지 못했어요.');
 const ids=new Set<string>();
 for(const s of state.sheets){
  if(!s||!Array.isArray(s.todos)||typeof s.id!=='string'||typeof s.targetDay!=='string'||typeof s.createdAt!=='string'||typeof s.morningMemo!=='string'||s.morningMemo.length>1000)throw new Error('종이 기록을 확인하지 못했어요.');
  createPaperSheet(s.id,s.targetDay,s.todos,s.createdAt);
  if(ids.has(s.id))throw new Error('중복된 종이 ID가 있어요.');ids.add(s.id);
  if(s.nightPhoto!==undefined)assertPhoto(s.nightPhoto);if(s.morningPhoto!==undefined){assertPhoto(s.morningPhoto);if(s.nightPhoto===undefined)throw new Error('밤 사진 연결을 확인하지 못했어요.');}
 }
 return state;
}
/** Fixed-width UTF-16 hex is injective, path-safe, and includes no raw owner text. */
export function paperScope(owner:string){
 if(!owner||owner.length>256)throw new Error('계정 준비가 끝난 뒤 다시 열어 주세요.');
 return 'u'+Array.from({length:owner.length},(_,i)=>owner.charCodeAt(i).toString(16).padStart(4,'0')).join('');
}
export const paperStorageKey=(owner:string)=>'routine.paper-routine.v1.'+paperScope(owner);
