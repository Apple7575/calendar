import AsyncStorage from '@react-native-async-storage/async-storage';
import {USER_SUBJECTS_KEY,parseUserSubjects,type UserSubject} from './focusSubjects';

// 내 과목: 이 기기에만(AsyncStorage) 둔다. 집중 소리·적어 둔 것(focusParkingStore)과 같은 방식이라 루틴 기록·백업에는 들어가지 않는다.
// 과목 이름은 공부 기록에 글자로 남으므로, 이 목록이 없어져도 기록은 그대로다.
let current:UserSubject[]=[],loaded:Promise<UserSubject[]>|null=null;
const listeners=new Set<(list:UserSubject[])=>void>();
export const userSubjects=()=>current;
export function loadUserSubjects():Promise<UserSubject[]>{
 // 읽기에 실패하면 빈 목록으로 덮어쓰지 않게 '안 읽음'으로 두고 다음에 다시 읽는다.
 loaded??=AsyncStorage.getItem(USER_SUBJECTS_KEY).then(parseUserSubjects).then(list=>{current=list;listeners.forEach(fn=>fn(list));return list;}).catch(e=>{loaded=null;throw e;});
 return loaded;
}
async function save(list:UserSubject[]):Promise<void>{
 current=list;loaded=Promise.resolve(list);listeners.forEach(fn=>fn(list));
 await AsyncStorage.setItem(USER_SUBJECTS_KEY,JSON.stringify(list));
}
let queue:Promise<unknown>=Promise.resolve();
/** 한 번에 하나씩 바꾼다: 저장된 목록을 먼저 읽고, 저장에 실패하면 되돌린다. change가 던진 오류(이름 겹침 등)는 그대로 돌려준다. */
export function updateUserSubjects(change:(list:UserSubject[])=>UserSubject[]):Promise<UserSubject[]>{
 const run=async()=>{
  await loadUserSubjects();
  const before=current,next=change(before);
  if(next===before)return before;
  try{await save(next);}catch(e){current=before;loaded=Promise.resolve(before);listeners.forEach(fn=>fn(before));throw e;}
  return next;
 };
 const result=queue.then(run);
 queue=result.catch(()=>{});
 return result;
}
export function subscribeUserSubjects(fn:(list:UserSubject[])=>void):()=>void{listeners.add(fn);return()=>{listeners.delete(fn);};}
