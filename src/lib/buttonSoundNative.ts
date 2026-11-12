import {AppState,Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {validButtonSound,type ButtonSoundPreference} from './buttonSoundStore';

export type ButtonSoundResult='requested'|'unsupported'|'failed'|'suppressed';
type NativeSound={play:(soundId:string,volume:string)=>Promise<ButtonSoundResult>};
// No expo-av fallback: an old binary / Expo Go must remain honestly unsupported.
const native=Platform.OS==='ios'?requireOptionalNativeModule<NativeSound>('RoutineButtonSound'):null;
export const buttonSoundSupported=!!native;
let inFlight=false,lastRequest=-Infinity;

/** A request is not evidence that audio was audible (silent switch/system volume applies). */
export async function requestButtonSound(preference:ButtonSoundPreference):Promise<ButtonSoundResult>{
  if(!validButtonSound(preference)||!preference.soundId)return 'suppressed';
  if(!native)return 'unsupported';
  if(AppState.currentState!=='active')return 'suppressed';
  const now=Date.now();
  if(inFlight||now-lastRequest<180)return 'suppressed';
  inFlight=true;lastRequest=now;
  try {
    const result=await native.play(preference.soundId,preference.volume);
    return ['requested','unsupported','suppressed','failed'].includes(result)?result:'failed';
  } catch {return 'failed'} finally {inFlight=false}
}
