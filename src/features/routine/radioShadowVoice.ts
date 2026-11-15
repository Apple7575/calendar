import type {AVPlaybackStatus} from 'expo-av';
import {playbackAudioMode} from '../../lib/focusNoise';
import {claimStudyAudio} from '../../lib/studyAudioFocus';

/**
 * 따라 말하기 "방금 말한 내 목소리": 음성 인식이 캐시 폴더에 남긴 한 번의 녹음만 잠깐 들고 있다가 지운다.
 * 저장·업로드하지 않는다. 지우기에 실패해도(이미 없음 등) 조용히 넘어간다: 캐시 폴더라 iOS가 언젠가 비운다.
 */
export function deleteShadowTake(uri:string|null|undefined){
 if(!uri)return;
 try{
  const {File,Paths}=require('expo-file-system') as typeof import('expo-file-system');
  if(!uri.startsWith(Paths.cache.uri))return; // only the recognizer's cache file, never anything else on the phone
  const file=new File(uri);if(file.exists)file.delete();
 }catch{/* already gone */}
}

type Sound={unloadAsync:()=>Promise<unknown>;playAsync:()=>Promise<unknown>};
/** 한 번에 하나만 재생. stop은 불러올 때·재생 중 모두 소리를 남기지 않는다. */
export function createShadowVoicePlayer(owner:symbol){
 let epoch=0,sound:Sound|null=null;
 const unload=async()=>{const old=sound;sound=null;if(old)await old.unloadAsync().catch(()=>{})};
 return {
  stop:async()=>{epoch++;await unload()},
  /** 끝까지 들으면 onDone. 열지 못하면 throw(호출한 쪽이 안내). */
  play:async(uri:string,onDone:()=>void)=>{
   const token=++epoch;await unload();
   const A=(require('expo-av') as typeof import('expo-av')).Audio;
   await claimStudyAudio(owner);await A.setAudioModeAsync(playbackAudioMode());
   if(token!==epoch)return;
   const {sound:loaded}=await A.Sound.createAsync({uri},{shouldPlay:false},(status:AVPlaybackStatus)=>{
    if(token!==epoch)return;
    if(!status.isLoaded){if(status.error){void unload();onDone()}return}
    if(status.didJustFinish){void unload();onDone()}
   });
   if(token!==epoch){await loaded.unloadAsync().catch(()=>{});return}
   sound=loaded;await loaded.playAsync();
  },
 };
}
