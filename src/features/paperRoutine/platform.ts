import {Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {handwritingPhotoActions} from '../../lib/handwritingPhoto';
import {assertPaperId,PaperSheet} from './model';
import type {PaperAdapter} from './store';
import {paperHtml} from './printHtml';

// Exact SDK54/expo-print15.0.8 public API. Module installation belongs to root's fresh CI tree.
type ExpoPrint15={printAsync:(options:{html:string})=>Promise<void>};
export async function printPaper(sheet:PaperSheet,isCurrent:()=>boolean):Promise<'started'|'canceled'|'stale'> {
 if(!isCurrent())return 'stale';
 if(Platform.OS!=='ios')throw new Error('인앱 수동 인쇄는 아이폰에서 이용해 주세요. 양식 공유도 사용할 수 있어요.');
 let printing:ExpoPrint15;
 try{printing=require('expo-print') as ExpoPrint15;}catch{throw new Error('이 앱에는 인쇄 기능이 아직 포함되지 않았어요. 양식 공유로 준비해 주세요.');}
 try{
  await printing.printAsync({html:paperHtml(sheet)});
  return isCurrent()?'started':'stale';
 }catch(error){
  if(!isCurrent())return 'stale';
  const code=error&&typeof error==='object'&&'code' in error?error.code:undefined;
  if(code==='ERR_PRINT_INCOMPLETE')return 'canceled';
  throw new Error('인쇄 요청을 마치지 못했어요. 다시 시도하거나 양식을 공유해 주세요.');
 }
}

function photoDirectory(scope:string,id:string){
 if(!/^u(?:[0-9a-f]{4}){1,256}$/.test(scope))throw new Error('저장 계정을 확인해 주세요.');assertPaperId(id);
 const {Directory,Paths}=require('expo-file-system') as typeof import('expo-file-system');
 return new Directory(Paths.document,'paper-routine',scope,id);
}
export const paperAdapter:PaperAdapter={
 get:key=>AsyncStorage.getItem(key),set:(key,value)=>AsyncStorage.setItem(key,value),now:()=>Date.now(),
 ownsPhoto:(uri,scope,id)=>{
  if(Platform.OS==='web')return false;
  const root=photoDirectory(scope,id).uri.replace(/\/$/,'')+'/';
  if(!uri.startsWith(root)||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/i.test(uri.slice(root.length)))return false;
  const {File}=require('expo-file-system') as typeof import('expo-file-system');const file=new File(uri);return file.exists&&file.size>0;
 },
 copyPhoto:async(uri,scope,id)=>{
  if(Platform.OS==='web')throw new Error('사진 저장은 아이폰 앱에서 이용해 주세요.');
  const {File,Paths}=require('expo-file-system') as typeof import('expo-file-system');
  const cache=Paths.cache.uri.replace(/\/$/,'')+'/';
  if(!uri.startsWith(cache)||uri.slice(cache.length).split('/').some(p=>p==='..')||/[?#%]/.test(uri))throw new Error('이번 촬영 파일을 다시 확인해 주세요.');
  const dir=photoDirectory(scope,id);dir.create({intermediates:true,idempotent:true});
  const file=new File(dir,Crypto.randomUUID()+'.jpg');if(file.exists)throw new Error('사진 파일을 새로 준비해 주세요.');
  new File(uri).copy(file);if(!file.exists||file.size<=0)throw new Error('사진을 저장하지 못했어요.');return file.uri;
 }
};
export async function capturePaperPhoto(isCurrent:()=>boolean):Promise<{kind:'taken';uri:string}|{kind:'denied'|'canceled'|'unsupported'|'stale'}>{
 if(Platform.OS==='web')return {kind:'unsupported'};
 const picker=require('expo-image-picker') as typeof import('expo-image-picker');
 const permission=await picker.requestCameraPermissionsAsync();
 if(!isCurrent())return {kind:'stale'};if(!permission.granted)return {kind:'denied'};
 const result=await picker.launchCameraAsync({mediaTypes:['images'],quality:1,exif:true});
 if(!isCurrent())return {kind:'stale'};
 const asset=result.canceled?null:result.assets?.[0];if(!asset)return {kind:'canceled'};
 const manipulator=require('expo-image-manipulator') as typeof import('expo-image-manipulator');
 const small=await manipulator.manipulateAsync(asset.uri,handwritingPhotoActions(asset),{compress:.8,format:manipulator.SaveFormat.JPEG});
 if(!isCurrent())return {kind:'stale'};
 return {kind:'taken',uri:small.uri};
}
/** No expo-print is installed. Native offers an HTML share sheet, never print completion. */
export async function openPaperPrint(sheet:PaperSheet,isCurrent:()=>boolean){
 if(!isCurrent())throw new Error('계정이 바뀌었어요. 다시 열어 주세요.');
 const html=paperHtml(sheet);
 if(Platform.OS==='web'){
  const browser=globalThis as unknown as {window?:{open:(url:string,target:string)=>{document:{write:(html:string)=>void;close:()=>void}}|null}};
  const page=browser.window?.open('','_blank');if(!page)throw new Error('팝업을 허용한 뒤 양식을 다시 열어 주세요.');
  page.document.write(html);page.document.close();return;
 }
 const sharing=require('expo-sharing') as typeof import('expo-sharing');
 if(!(await sharing.isAvailableAsync()))throw new Error('이 기기에서는 양식 공유를 열 수 없어요.');
 if(!isCurrent())return;
 const {File,Paths}=require('expo-file-system') as typeof import('expo-file-system');
 const file=new File(Paths.cache,'paper-'+Crypto.randomUUID()+'.html');file.create();file.write(html);
 if(!isCurrent())return;
 await sharing.shareAsync(file.uri,{mimeType:'text/html',UTI:'public.html',dialogTitle:'오늘 한 장 · 양식 저장·수동 인쇄'});
}
