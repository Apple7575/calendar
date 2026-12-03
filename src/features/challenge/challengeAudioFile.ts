import * as FileSystem from 'expo-file-system/legacy';

const folder=()=>`${FileSystem.documentDirectory}challenge-audio/`;
const audioPath=(id:string)=>/^[a-z0-9-]+$/i.test(id)?`${folder()}${id}.m4a`:id;

export async function saveAudioFile(uri:string,id:string){
 if(!FileSystem.documentDirectory)throw new Error('녹음을 저장할 공간을 찾지 못했어요.');
 await FileSystem.makeDirectoryAsync(folder(),{intermediates:true});
 await FileSystem.copyAsync({from:uri,to:audioPath(id)});
 return id;
}

export async function openAudioFile(path:string){return {uri:audioPath(path),close:()=>{}}}

export async function deleteAudioFile(path:string){
 const uri=audioPath(path);
 if(uri.startsWith(folder())||uri.startsWith(`${FileSystem.cacheDirectory}Audio/`)){
  await FileSystem.deleteAsync(uri,{idempotent:true});
 }
}
