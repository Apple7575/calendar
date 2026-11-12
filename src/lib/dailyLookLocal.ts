import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import {Directory,File,Paths} from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as Picker from 'expo-image-picker';
import * as Manipulator from 'expo-image-manipulator';
import {assertDailyLookPhoto,type DailyLookPhoto} from './dailyLookModel';
import {copyDailyLookPhoto,dailyLookDirectory,freshDailyLookCache,type DailyLookFilePorts} from './dailyLookFiles';
import {captureDailyLook} from './dailyLookCamera';
import {createDailyLookStore} from './dailyLookStore';

/** Source-review target only. Creating/connecting these native ports requires Ada approval. */
export function createDailyLookLocal(){
  const files:DailyLookFilePorts={cacheRoot:Paths.cache.uri,documentRoot:Paths.document.uri,
    stat:uri=>{const file=new File(uri);return {exists:file.exists,size:file.exists?file.size:0};},
    ensureDirectory:uri=>{new Directory(uri).create({intermediates:true,idempotent:true});},
    copy:(source,target)=>{new File(source).copy(new File(target));}};
  const freshCache=(uri:string)=>{freshDailyLookCache(uri,files);return new File(uri);};
  const store=createDailyLookStore({read:key=>AsyncStorage.getItem(key),write:(key,value)=>AsyncStorage.setItem(key,value),uuid:Crypto.randomUUID,now:()=>new Date(),
    copy:async(scope,source,fileName)=>{
      if(Platform.OS==='web')throw new Error('unsupported');
      copyDailyLookPhoto(scope,source,fileName,files);
    }});
  return {store,uuid:Crypto.randomUUID,now:()=>new Date(),supported:Platform.OS==='ios'||Platform.OS==='android',
    capture:(role:Parameters<typeof captureDailyLook>[0],current:()=>boolean)=>captureDailyLook(role,{
      supported:()=>Platform.OS==='ios'||Platform.OS==='android',permission:Picker.getCameraPermissionsAsync,request:Picker.requestCameraPermissionsAsync,
      take:async kind=>{
        const result=await Picker.launchCameraAsync({mediaTypes:['images'],cameraType:kind==='face'?Picker.CameraType.front:Picker.CameraType.back,quality:0.85,allowsEditing:false,exif:false,base64:false});
        if(result.canceled)return null;const asset=result.assets[0];freshCache(asset.uri);
        const image=await Manipulator.manipulateAsync(asset.uri,[],{compress:0.85,format:Manipulator.SaveFormat.JPEG,base64:false});
        return {uri:image.uri,width:image.width,height:image.height};
      },seal:async uri=>{
        const bytes=await freshCache(uri).bytes();const hash=await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,bytes);
        return {uri,hash:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')};
      },uuid:Crypto.randomUUID,now:()=>new Date()
    },current),
    photoUri:(scope:string,sessionId:string,role:'face'|'outfit',photo:DailyLookPhoto):string=>{
      // Validate all components independently; never accept an arbitrary URI from metadata.
      assertDailyLookPhoto(sessionId,role,photo);
      const target=new File(dailyLookDirectory(scope,files),photo.fileName);if(!target.exists)throw new Error('photo missing');return target.uri;
    }
  };
}
