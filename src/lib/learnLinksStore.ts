import AsyncStorage from '@react-native-async-storage/async-storage';
import {LEARN_LINKS_KEY,parseLearnLinks,type LearnLink} from './learnLinks';

// 배움 링크는 이 기기에만 둔다(AsyncStorage). 집중 메모(focusParkingStore)와 같은 방식: 한 번에 한 변경, 저장 실패면 되돌린다.
let current:LearnLink[]=[],loaded:Promise<LearnLink[]>|null=null;
const listeners=new Set<(list:LearnLink[])=>void>();
const emit=(list:LearnLink[])=>listeners.forEach(fn=>fn(list));
export const learnLinks=()=>current;
export function loadLearnLinks():Promise<LearnLink[]>{
 // 읽기 실패는 빈 목록이 아니다: 다음 변경 때 다시 읽어 진짜 목록 위에 덮어쓰지 않는다.
 loaded??=AsyncStorage.getItem(LEARN_LINKS_KEY).then(parseLearnLinks).then(list=>{current=list;emit(list);return list;}).catch(e=>{loaded=null;throw e;});
 return loaded;
}
let queue:Promise<unknown>=Promise.resolve();
/** 화면은 이것으로만 바꾼다. 저장된 목록을 먼저 기다리고, 저장이 실패하면 목록을 되돌린 뒤 오류를 던진다. */
export function updateLearnLinks(change:(list:LearnLink[])=>LearnLink[]):Promise<LearnLink[]>{
 const run=async()=>{
  await loadLearnLinks();
  const before=current,next=change(before);
  if(next===before)return before;
  current=next;loaded=Promise.resolve(next);emit(next);
  try{await AsyncStorage.setItem(LEARN_LINKS_KEY,JSON.stringify(next));}
  catch(e){current=before;loaded=Promise.resolve(before);emit(before);throw e;}
  return next;
 };
 const result=queue.then(run);
 queue=result.catch(()=>{});
 return result;
}
export function subscribeLearnLinks(fn:(list:LearnLink[])=>void):()=>void{listeners.add(fn);return()=>{listeners.delete(fn);};}
/** 시험용: 메모리 상태를 비운다. */
export function resetLearnLinksForTest(){current=[];loaded=null;queue=Promise.resolve();}
