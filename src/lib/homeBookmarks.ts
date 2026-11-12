import AsyncStorage from '@react-native-async-storage/async-storage';

/** Device-only presentation preference. Never changes routines, rewards, or recommendation order. */
export const HOME_BOOKMARK_KEY='routine.home.bookmarks.v1';
export const HOME_BOOKMARK_LIMIT=4;
export const HOME_BOOKMARK_OPTIONS=[
 {id:'words',label:'단어',icon:'layers-outline',title:'오늘의 단어',detail:'복습할 단어와 새 단어를 학습해요.',button:'단어 학습',screen:'Study'},
 {id:'writing',label:'손글씨',icon:'pencil-outline',title:'한 줄부터 시작해요',detail:'책을 펴고 손으로 쓰며 공부해요.',button:'손글씨 공부',screen:'BookStudy'},
 {id:'radio',label:'라디오',icon:'headset-outline',title:'듣는 공부도 좋아요',detail:'일본어 이야기를 듣고 대본을 확인해요.',button:'일본어 라디오',screen:'LongRadio'},
 {id:'morning',label:'아침',icon:'sunny-outline',title:'가볍게 여는 하루',detail:'내가 정한 아침 루틴을 이어가요.',button:'아침 루틴',screen:'GuidedRoutine'},
 {id:'evening',label:'저녁',icon:'moon-outline',title:'오늘을 정리해요',detail:'내가 정한 저녁 루틴을 이어가요.',button:'저녁 루틴',screen:'GuidedRoutine'},
 {id:'workout',label:'운동',icon:'barbell-outline',title:'몸을 움직이는 시간',detail:'헬스장 또는 집에서 한 운동을 기록해요.',button:'운동 기록',screen:'RoutineWorkout'},
 {id:'plan',label:'계획',icon:'calendar-outline',title:'다음 행동을 정해요',detail:'오늘 가장 중요한 공부부터 준비해요.',button:'오늘 계획',screen:'PriorityPlan'},
] as const;
export type HomeBookmarkId=typeof HOME_BOOKMARK_OPTIONS[number]['id'];
export type HomeBookmarkTab='recommend'|HomeBookmarkId;
export const DEFAULT_HOME_BOOKMARKS:readonly HomeBookmarkId[]=['words','writing','radio'];
export function normalizeHomeBookmarks(value:unknown):HomeBookmarkId[]{
 if(!Array.isArray(value))return [...DEFAULT_HOME_BOOKMARKS];
 return [...new Set(value.filter((id):id is HomeBookmarkId=>HOME_BOOKMARK_OPTIONS.some(option=>option.id===id)))].slice(0,HOME_BOOKMARK_LIMIT);
}
export function parseHomeBookmarks(raw:string|null):HomeBookmarkId[]{
 if(raw===null)return [...DEFAULT_HOME_BOOKMARKS];
 try{return normalizeHomeBookmarks(JSON.parse(raw));}catch{return [...DEFAULT_HOME_BOOKMARKS];}
}
export async function loadHomeBookmarks(){return parseHomeBookmarks(await AsyncStorage.getItem(HOME_BOOKMARK_KEY));}
export async function saveHomeBookmarks(value:readonly HomeBookmarkId[]){
 const normalized=normalizeHomeBookmarks(value);
 await AsyncStorage.setItem(HOME_BOOKMARK_KEY,JSON.stringify(normalized));
 return normalized;
}
