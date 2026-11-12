import AsyncStorage from '@react-native-async-storage/async-storage';

/** Device-only presentation preference. Never changes routines, rewards, or recommendation order. */
export const HOME_BOOKMARK_KEY='routine.home.bookmarks.v1';
export const HOME_BOOKMARK_LIMIT=4;
export const HOME_BOOKMARK_OPTIONS=[
 {id:'words',label:'단어',icon:'layers-outline',title:'오늘의 단어',detail:'복습할 단어와 새 단어를 학습해요.',button:'단어 학습',screen:'Study'},
 {id:'writing',label:'손글씨',icon:'pencil-outline',title:'한 줄부터 시작해요',detail:'책을 펴고 손으로 쓰며 공부해요.',button:'손글씨 공부',screen:'BookStudy'},
 {id:'radio',label:'긴 라디오',icon:'headset-outline',title:'듣는 공부도 좋아요',detail:'일본어 이야기를 듣고 대본을 확인해요.',button:'긴 라디오 듣기',screen:'LongRadio'},
 {id:'focus',label:'집중',icon:'timer-outline',title:'첫 행동부터 집중해요',detail:'오늘 준비한 공부와 집중 시간을 확인해요.',button:'집중 공부 열기',screen:'Study'},
 {id:'speaking',label:'말하기',icon:'chatbubble-ellipses-outline',title:'소리 내어 연습해요',detail:'주제를 고르고 말하기 연습을 이어가요.',button:'말하기 열기',screen:'Study'},
 {id:'content',label:'콘텐츠',icon:'videocam-outline',title:'아이디어를 결과물로',detail:'콘텐츠 아이디어와 만들고 있는 작업을 확인해요.',button:'콘텐츠 열기',screen:'Study'},
 {id:'commute',label:'통근 라디오',icon:'walk-outline',title:'이동하며 가볍게 복습해요',detail:'통근 라디오의 짧은 복습을 이어 들어요.',button:'통근 라디오 듣기',screen:'CommuteRadio'},
 {id:'quiz',label:'문장 문제',icon:'help-circle-outline',title:'문장으로 확인해요',detail:'일본어 문장의 뜻과 빈칸 문제를 풀어요.',button:'문장 문제 풀기',screen:'JapaneseQuiz'},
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
