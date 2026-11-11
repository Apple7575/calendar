import {Platform} from 'react-native';
import type {EffortPhoto} from './effortPhotoFlow';

type FS=typeof import('expo-file-system');
const fs=():FS=>require('expo-file-system');
const folder=()=>{const {Directory,Paths}=fs();return new Directory(Paths.cache,'effort-photo')};
const owned=new Set<string>();

/** Includes the camera original and resize cache. Never touches the photo library or the desk-photo file. */
function erase(uri:string){
 if(Platform.OS==='web'){if(uri.startsWith('blob:'))URL.revokeObjectURL(uri);owned.delete(uri);return;}
 const {File}=fs(),file=new File(uri);if(file.exists)file.delete();owned.delete(uri);
}
export async function discardEffortPhotos(photos:EffortPhoto[]){
 const errors:unknown[]=[];
 // A late request may finish after another screen starts capturing. Only erase its own pictures.
 for(const uri of new Set(photos.map(p=>p.uri)))try{erase(uri)}catch(e){errors.push(e)}
 if(errors.length)throw new Error('사진 파일을 지우지 못했어요. 화면을 다시 열어 삭제를 재시도해 주세요.');
}
/** Removes leftovers from a terminated session, in this feature's cache directory only. */
export function pruneEffortPhotos(){
 if(Platform.OS==='web')return;
 const dir=folder();if(!dir.exists)return;
 for(const entry of dir.list()){
  const {File}=fs();if(entry instanceof File)entry.delete();
 }
}
export async function captureEffortPhoto():Promise<EffortPhoto|null>{
 if(Platform.OS==='web')throw new Error('사진 촬영은 아이폰에서 확인해 주세요.');
 const picker=require('expo-image-picker') as typeof import('expo-image-picker');
 const resizer=require('expo-image-manipulator') as typeof import('expo-image-manipulator');
 const crypto=require('expo-crypto') as typeof import('expo-crypto');
 if(!(await picker.requestCameraPermissionsAsync()).granted)throw new Error('아이폰 설정에서 카메라 권한을 켜 주세요.');
 const picked=await picker.launchCameraAsync({mediaTypes:['images'],quality:1,exif:false});
 if(picked.canceled||!picked.assets[0])return null;
 const asset=picked.assets[0];owned.add(asset.uri);
 let small:string|undefined,kept:string|undefined;
 try{
  // Fits within 1024 × 768 without stretching, including portrait photos.
  const scale=Math.min(1,1024/asset.width,768/asset.height);
  const resized=await resizer.manipulateAsync(asset.uri,[{resize:{width:Math.max(1,Math.round(asset.width*scale)),height:Math.max(1,Math.round(asset.height*scale))}}],{compress:.8,format:resizer.SaveFormat.JPEG,base64:true});
  small=resized.uri;owned.add(small);
  if(!resized.base64)throw new Error('사진을 읽지 못했어요. 다시 찍어 주세요.');
  const hash=await crypto.digestStringAsync(crypto.CryptoDigestAlgorithm.SHA256,resized.base64);
  const dir=folder();dir.create({idempotent:true,intermediates:true});
  const {File}=fs(),file=new File(dir,crypto.randomUUID()+'.jpg');
  new File(small).move(file);owned.delete(small);small=undefined;kept=file.uri;owned.add(kept);
  return {uri:kept,hash,base64:resized.base64};
 }catch(error){if(kept)erase(kept);throw error;}
 finally{erase(asset.uri);if(small)erase(small);}
}
