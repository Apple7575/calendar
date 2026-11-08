import {Platform} from 'react-native';

/**
 * BL-41 ②: "이상해요" 화면 캡처. Sophie 리뷰 반영(고칠 것 1·2):
 * - 시트를 열기 직전 화면을 찍되 result:'base64'로 **메모리에만** 둔다. 기본 'tmpfile'은 고르지 않아도 tmp에 파일이 남는다.
 * - 대표님이 "화면도 같이 남기기"를 켜고 "남기기"를 누를 때만 파일로 쓴다. 자리는 cacheDirectory(iPhone 기기 백업 제외).
 *   documentDirectory는 iCloud·컴퓨터 백업에 들어가서 쓰지 않는다. iOS가 cache를 지우면 목록에 "캡처 없음"으로 보인다.
 * - 사진첩에는 저장하지 않는다. 새 네이티브 부품 없음(react-native-view-shot은 이미 앱에 있음).
 */
export type CaptureDeps={
 grab:()=>Promise<string>;
 cacheDir:()=>string|null;
 makeDir:(path:string)=>Promise<void>;
 write:(path:string,base64:string)=>Promise<void>;
 remove:(path:string)=>Promise<void>;
 exists:(path:string)=>Promise<boolean>;
};
/** 긴 변이 약 1170px(iPhone 13 Pro 화면 높이의 절반 배율)이 되게 가로 540으로 줄여 찍는다. */
export const CAPTURE_OPTIONS={format:'jpg',quality:0.6,result:'base64',width:540} as const;

function nativeDeps():CaptureDeps{
 const {captureScreen}=require('react-native-view-shot') as typeof import('react-native-view-shot');
 const FileSystem=require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
 return {
  grab:()=>captureScreen({...CAPTURE_OPTIONS}),
  cacheDir:()=>FileSystem.cacheDirectory??null,
  makeDir:async path=>{await FileSystem.makeDirectoryAsync(path,{intermediates:true}).catch(()=>{});},
  write:(path,base64)=>FileSystem.writeAsStringAsync(path,base64,{encoding:FileSystem.EncodingType.Base64}),
  remove:path=>FileSystem.deleteAsync(path,{idempotent:true}),
  exists:async path=>(await FileSystem.getInfoAsync(path)).exists,
 };
}
let deps:CaptureDeps|null=null;
const use=()=>deps??(deps=nativeDeps());
/** 테스트용. null이면 실제 부품으로 돌아간다. */
export function setCaptureDeps(next:CaptureDeps|null){deps=next;}

const SAFE_NAME=/^[a-z0-9-]{1,40}\.jpg$/;
function pathOf(name:string){
 if(!SAFE_NAME.test(name))return null;
 const dir=use().cacheDir();
 return dir?`${dir}strange/${name}`:null;
}

/** 지금 화면을 base64로 찍는다(파일 없음). 웹이거나 실패하면 null — 시트는 "이 화면은 찍을 수 없어요"로 보인다. */
export async function grabScreen():Promise<string|null>{
 if(Platform.OS==='web')return null;
 try{const b64=await use().grab();return b64||null;}catch{return null;}
}
/** "남기기" 때만 부른다. 성공하면 파일 이름, 실패하면 null(목록에는 캡처 없이 남는다). */
export async function saveCapture(id:string,base64:string):Promise<string|null>{
 const name=`${id}.jpg`,path=pathOf(name),dir=use().cacheDir();
 if(!path||!dir)return null;
 try{await use().makeDir(`${dir}strange/`);await use().write(path,base64);return name;}catch{return null;}
}
export async function deleteCapture(name:string|undefined|null){
 if(!name)return;const path=pathOf(name);if(!path)return;
 try{await use().remove(path);}catch{/* 이미 없으면 그만 */}
}
/** 목록·자세히 화면이 보여 줄 주소. iOS가 지웠으면 null. */
export async function captureUri(name:string|undefined|null):Promise<string|null>{
 if(!name)return null;const path=pathOf(name);if(!path)return null;
 try{return await use().exists(path)?path:null;}catch{return null;}
}
