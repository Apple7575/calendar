import {Platform} from 'react-native';

/**
 * BL-64 (아이디어 #37, 대표님 선택 11/8): 내 목소리로 듣는 목표 이유.
 * 목표 폼에서 15초까지 녹음해 두고, 긴급 해제 화면에서 눌러야만 듣는다(저절로 틀지 않는다).
 * 우리 서버로는 보내지 않는다(이 폰과 아이폰 자체 백업에만 있다, Sophie 11/8): 목표마다 앱 문서 폴더의 파일 하나(goal-voice/<목표 id>.m4a). 루틴 기록·백업·서버에 넣지 않고,
 * 글자로 바꾸지도 않는다. 파일이 없으면(다른 폰, 복원, 예시 모드) 듣기 버튼이 그냥 안 보인다.
 * 긴급 해제의 벌점·문구·기다림은 그대로다.
 */
export const GOAL_VOICE_SECONDS=15;
const FOLDER='goal-voice';

/** 목표 id로만 파일 이름을 만든다. 이상한 id(경로·빈 값·긴 값)는 null. */
export const goalVoiceName=(goalId:string)=>/^[A-Za-z0-9_-]{1,64}$/.test(goalId)?`${goalId}.m4a`:null;
export const goalVoiceSupported=()=>Platform.OS!=='web';

type FS=typeof import('expo-file-system');
const fs=():FS=>require('expo-file-system');
function target(goalId:string){
 const name=goalVoiceName(goalId);if(!name)return null;
 const {Directory,File,Paths}=fs(),dir=new Directory(Paths.document,FOLDER);
 return {dir,file:new File(dir,name)};
}

/** 이 목표의 목소리 파일 주소. 없거나 웹이면 null. */
export function goalVoiceUri(goalId:string):string|null{
 if(!goalVoiceSupported())return null;
 try{const t=target(goalId);return t?.file.exists?t.file.uri:null;}catch{return null;}
}
/** 녹음한 것을 이 목표의 목소리로 둔다. 예전 것은 바꾼다. */
export function keepGoalVoice(goalId:string,takeUri:string){
 const t=target(goalId);if(!t)throw new Error('목소리를 저장하지 못했어요.');
 const {File}=fs();
 t.dir.create({intermediates:true,idempotent:true});
 if(t.file.exists)t.file.delete();
 new File(takeUri).move(t.file);
}
/** 목표를 지우거나 목소리를 지울 때. 없으면 조용히 넘어간다. */
export function deleteGoalVoice(goalId:string){
 try{const t=target(goalId);if(t?.file.exists)t.file.delete();}catch{}
}
/** 저장하지 않은 녹음은 버린다. */
export function discardGoalVoiceTake(takeUri:string){
 try{const {File}=fs(),f=new File(takeUri);if(f.exists)f.delete();}catch{}
}
