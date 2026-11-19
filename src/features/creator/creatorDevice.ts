/**
 * 유튜버 연습의 기기 쪽 일(카메라 녹화 파일·사진 앱·다른 소리 멈추기·앱 열기).
 * - 사진은 '추가 전용' 권한만 묻는다(requestPermissionsAsync(true)). 읽기·지우기 권한은 묻지 않는다.
 * - 저장한 뒤 앱 캐시의 녹화 파일은 지운다. 영상은 서버로 보내지 않는다.
 */
import {Linking,Platform} from 'react-native';

const OWNER=Symbol('creator-recording');

/** 라디오·단어 소리·집중 소음을 멈춘다(녹화에 섞이지 않게). 실패해도 녹화는 한다. */
export async function stopOtherAudio():Promise<void>{
 const tries:Promise<unknown>[]=[];
 try{tries.push(require('../../lib/studyAudioFocus').claimStudyAudio(OWNER))}catch{}
 try{tries.push(require('../../lib/commuteRadioPlayer').pauseRadio())}catch{}
 try{tries.push(require('../../lib/longRadioPlayer').pauseLongRadio())}catch{}
 try{tries.push(require('../../lib/focusNoisePlayer').setFocusNoise('off'))}catch{}
 await Promise.all(tries.map(p=>Promise.resolve(p).catch(()=>{})));
}
/** 녹화가 끝나면 앱 기본 재생 모드로 돌려놓는다(소리가 계속 작게 나오는 일 막기). */
export async function restorePlaybackAudio():Promise<void>{
 try{
  const {Audio}=require('expo-av'),{playbackAudioMode}=require('../../lib/focusNoise');
  await Audio.setAudioModeAsync(playbackAudioMode());
 }catch{}
}

export type SaveResult={ok:true;sizeBytes?:number}|{ok:false;reason:'denied'|'failed';message:string};
export async function requestPhotoAddOnly():Promise<{granted:boolean;canAskAgain:boolean}>{
 try{const r=await require('expo-media-library').requestPermissionsAsync(true);return {granted:!!r?.granted,canAskAgain:r?.canAskAgain!==false}}
 catch{return {granted:false,canAskAgain:false}}
}
/** 사진 앱에 저장 → 크기 기록 → 캐시 파일 지우기. 저장에 실패하면 파일을 남겨 다시 시도할 수 있게 한다. */
export async function saveVideoToPhotos(uri:string):Promise<SaveResult>{
 const perm=await requestPhotoAddOnly();
 if(!perm.granted)return {ok:false,reason:'denied',message:'사진 앱에 저장하려면 사진 추가 권한이 필요해요. 설정에서 허용한 뒤 다시 저장해 주세요.'};
 let sizeBytes:number|undefined;
 const fs=require('expo-file-system/legacy');
 try{const info=await fs.getInfoAsync(uri);if(info?.exists&&typeof info.size==='number')sizeBytes=info.size}catch{}
 try{await require('expo-media-library').saveToLibraryAsync(uri)}
 catch{return {ok:false,reason:'failed',message:'사진 앱에 저장하지 못했어요. 휴대폰 저장 공간을 확인하고 다시 저장해 주세요.'}}
 await deleteCacheFile(uri);
 return {ok:true,...(sizeBytes?{sizeBytes}:{})};
}
export async function deleteCacheFile(uri:string|null|undefined):Promise<void>{
 if(!uri)return;
 try{await require('expo-file-system/legacy').deleteAsync(uri,{idempotent:true})}catch{}
}
export const openSettings=()=>{void Linking.openSettings().catch(()=>{})};
/** 사진 앱 열기(iOS). 안 되면 아무 일도 하지 않는다. */
export async function openPhotos():Promise<boolean>{
 if(Platform.OS!=='ios')return false;
 try{await Linking.openURL('photos-redirect://');return true}catch{return false}
}
/** 유튜브 앱(없으면 웹). canOpenURL은 Info.plist 등록이 필요해서 쓰지 않고, 열어 보고 안 되면 웹으로. */
export async function openYouTubeApp():Promise<void>{
 try{await Linking.openURL('youtube://');return}catch{}
 await Linking.openURL('https://m.youtube.com/').catch(()=>{});
}
/** 원본 영상: 유튜브 주소(유니버설 링크라 앱이 있으면 앱에서 열린다). */
export async function openYouTubeVideo(videoId:string):Promise<void>{
 await Linking.openURL(`https://www.youtube.com/watch?v=${videoId}`).catch(()=>{});
}
