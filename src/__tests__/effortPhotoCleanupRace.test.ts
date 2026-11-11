import {captureEffortPhoto,discardEffortPhotos,pruneEffortPhotos} from '../lib/effortPhotoCamera';
import {runEffortPhoto} from '../lib/effortPhotoFlow';
import {cancelEffortPhoto,effortPhotoMinutes} from '../lib/effortPhoto';
import {emptyData,routineDay} from '../lib/routineModel';

// No device files or real deletion: every camera and filesystem operation is in memory.
jest.mock('react-native',()=>({Platform:{OS:'ios'}}));
jest.mock('expo-file-system',()=>{
 const files=new Set<string>();
 class Directory{
  uri:string;constructor(p:{uri:string},n:string){this.uri=p.uri+'/'+n}
  get exists(){return true}create(){}
  list(){return [...files].filter(p=>p.startsWith(this.uri+'/')).map(p=>new File(p))}
 }
 class File{
  uri:string;constructor(p:string|{uri:string},n?:string){this.uri=n?(p as {uri:string}).uri+'/'+n:p as string}
  get exists(){return files.has(this.uri)}delete(){files.delete(this.uri)}
  move(to:{uri:string}){files.delete(this.uri);files.add(to.uri)}
 }
 return {Directory,File,Paths:{cache:{uri:'cache'}},__files:files};
});
jest.mock('expo-image-picker',()=>({requestCameraPermissionsAsync:jest.fn(async()=>({granted:true})),launchCameraAsync:jest.fn()}));
jest.mock('expo-image-manipulator',()=>({SaveFormat:{JPEG:'jpeg'},manipulateAsync:jest.fn()}));
jest.mock('expo-crypto',()=>({CryptoDigestAlgorithm:{SHA256:'sha256'},digestStringAsync:jest.fn(),randomUUID:jest.fn()}));

const files:Set<string>=require('expo-file-system').__files;
const picker=require('expo-image-picker'),resizer=require('expo-image-manipulator'),crypto=require('expo-crypto');
let serial=0;
async function capture(label:string){
 const camera='camera/'+label,resized='resize/'+label;
 files.add(camera);
 picker.launchCameraAsync.mockResolvedValueOnce({canceled:false,assets:[{uri:camera,width:1024,height:768}]});
 resizer.manipulateAsync.mockImplementationOnce(async()=>{files.add(resized);return {uri:resized,base64:label}});
 crypto.digestStringAsync.mockResolvedValueOnce((++serial).toString(16).padStart(64,'0'));
 crypto.randomUUID.mockReturnValueOnce(label);
 return (await captureEffortPhoto())!;
}
beforeEach(()=>{jest.clearAllMocks();files.clear();serial=0;});

test('discarding an old batch preserves pictures captured by another mounted session',async()=>{
 const old=await capture('old'),fresh=await capture('fresh');
 await discardEffortPhotos([old]);
 expect(files.has(old.uri)).toBe(false);
 expect(files.has(fresh.uri)).toBe(true);
 await discardEffortPhotos([fresh]);
});

test('late request finalization after unmount does not erase the new screen pictures',async()=>{
 const before=await capture('old-before'),after=await capture('old-after');
 const now=new Date(2026,10,11,10).getTime(),day=routineDay(new Date(now));
 let data=emptyData(),current=true,resolve!:(value:unknown)=>void;
 const running=runEffortPhoto({id:'old-attempt',day,before,after},{
  update:async fn=>{data=fn(data)},now:()=>now,isCurrent:()=>current,
  analyze:()=>new Promise(r=>{resolve=r}),discard:discardEffortPhotos,
 });
 await Promise.resolve();await Promise.resolve();
 // EffortPhotoCard unmount: invalidate this generation, cancel its row, discard its pictures.
 current=false;data=cancelEffortPhoto(data,'old-attempt');await discardEffortPhotos([before,after]);
 // New EffortPhotoCard mount has new local refs and can capture before the old reply settles.
 pruneEffortPhotos();
 const freshBefore=await capture('fresh-before'),freshAfter=await capture('fresh-after');
 resolve({id:'old-attempt',stage:'complete'});await running;
 expect(effortPhotoMinutes(data,day)).toBe(0);
 expect(files.has(freshBefore.uri)).toBe(true);
 expect(files.has(freshAfter.uri)).toBe(true);
 await discardEffortPhotos([freshBefore,freshAfter]);
});

test('an empty stale cleanup cannot sweep another session active picture',async()=>{
 const fresh=await capture('still-active');
 await discardEffortPhotos([]);
 expect(files.has(fresh.uri)).toBe(true);
 await discardEffortPhotos([fresh]);
});
