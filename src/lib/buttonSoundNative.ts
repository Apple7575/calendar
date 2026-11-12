import {AppState,Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {validButtonSound,type ButtonSoundPreference} from './buttonSoundStore';

export type ButtonSoundResult='requested'|'unsupported'|'failed'|'suppressed';
type NativeSound={
  scopeVersion:()=>number;
  beginScope:()=>string;
  endScope:(token:string)=>void;
  play:(soundId:string,volume:string,token:string)=>Promise<ButtonSoundResult>;
};
// No expo-av fallback: an old binary / Expo Go must remain honestly unsupported.
const candidate=Platform.OS==='ios'?requireOptionalNativeModule<Partial<NativeSound>>('RoutineButtonSound'):null;
function scopedNative():NativeSound|null{
  try {
    return candidate&&typeof candidate.scopeVersion==='function'&&candidate.scopeVersion()===1&&
      typeof candidate.beginScope==='function'&&typeof candidate.endScope==='function'&&typeof candidate.play==='function'
      ?candidate as NativeSound:null;
  } catch {return null}
}
// Old native binaries (including the earlier unscoped play API) fail closed.
const native=scopedNative();
export const buttonSoundSupported=!!native;
let inFlight=false,lastRequest=-Infinity;
let activeScope:string|null=null;
export type ButtonSoundNativeScope=Readonly<{token:string;close:()=>void}>;

export function beginButtonSoundScope():ButtonSoundNativeScope|null{
  if(!native)return null;
  try {
    const token=native.beginScope();
    if(typeof token!=='string'||!token)return null; // Never accept an async/proxy capability.
    activeScope=token;
    return {token,close:()=>{
      if(activeScope===token)activeScope=null;
      try {native.endScope(token)} catch {/* JS remains closed; no fallback playback. */}
    }};
  } catch {return null}
}

/** A request is not evidence that audio was audible (silent switch/system volume applies). */
export async function requestButtonSound(preference:ButtonSoundPreference,token:string|null):Promise<ButtonSoundResult>{
  if(!validButtonSound(preference)||!preference.soundId)return 'suppressed';
  if(!native)return 'unsupported';
  if(!token||activeScope!==token)return 'suppressed';
  if(AppState.currentState!=='active')return 'suppressed';
  const now=Date.now();
  if(inFlight||now-lastRequest<180)return 'suppressed';
  inFlight=true;lastRequest=now;
  try {
    const result=await native.play(preference.soundId,preference.volume,token);
    return ['requested','unsupported','suppressed','failed'].includes(result)?result:'failed';
  } catch {return 'failed'} finally {inFlight=false}
}
