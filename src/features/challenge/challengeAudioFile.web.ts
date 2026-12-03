function files<T>(mode:IDBTransactionMode,apply:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('routine-challenge-audio',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('takes');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,transaction=db.transaction('takes',mode),request=apply(transaction.objectStore('takes'));
   transaction.oncomplete=()=>{db.close();resolve(request.result)};
   transaction.onabort=()=>{db.close();reject(transaction.error??request.error)};
  };
 });
}

export async function saveAudioFile(uri:string,id:string){
 const response=await fetch(uri);
 if(!response.ok)throw new Error('녹음 파일을 읽지 못했어요.');
 const blob=await response.blob();
 await files('readwrite',store=>store.put(blob,id));
 return id;
}

export async function openAudioFile(path:string){
 if(path.startsWith('blob:'))return {uri:path,close:()=>{}};
 const blob=await files('readonly',store=>store.get(path));
 if(!(blob instanceof Blob))throw new Error('저장된 녹음을 찾지 못했어요.');
 const uri=URL.createObjectURL(blob);
 return {uri,close:()=>URL.revokeObjectURL(uri)};
}

export async function deleteAudioFile(path:string){
 if(path.startsWith('blob:')){URL.revokeObjectURL(path);return;}
 await files('readwrite',store=>store.delete(path));
}
