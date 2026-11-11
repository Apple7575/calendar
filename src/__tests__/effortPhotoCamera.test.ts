import {captureEffortPhoto,discardEffortPhotos,pruneEffortPhotos} from '../lib/effortPhotoCamera';
jest.mock('react-native',()=>({Platform:{OS:'ios'}}));
jest.mock('expo-file-system',()=>{
 const files=new Set<string>();let exists=false;
 class Directory{uri:string;constructor(p:any,n:string){this.uri=p.uri+'/'+n}get exists(){return exists}create(){exists=true}list(){return [...files].filter(p=>p.startsWith(this.uri+'/')).map(p=>new File(p))}}
 class File{uri:string;constructor(p:any,n?:string){this.uri=n?p.uri+'/'+n:p}get exists(){return files.has(this.uri)}delete(){files.delete(this.uri)}move(to:any){files.delete(this.uri);files.add(to.uri)}}
 return {Directory,File,Paths:{cache:{uri:'cache'}},__files:files};
});
jest.mock('expo-image-picker',()=>({requestCameraPermissionsAsync:jest.fn(),launchCameraAsync:jest.fn()}));
jest.mock('expo-image-manipulator',()=>({SaveFormat:{JPEG:'jpeg'},manipulateAsync:jest.fn()}));
jest.mock('expo-crypto',()=>({CryptoDigestAlgorithm:{SHA256:'sha256'},digestStringAsync:jest.fn(async()=> 'a'.repeat(64)),randomUUID:()=> 'take'}));
const picker=require('expo-image-picker'),resize=require('expo-image-manipulator'),files:Set<string>=require('expo-file-system').__files;
beforeEach(()=>{jest.clearAllMocks();files.clear();picker.requestCameraPermissionsAsync.mockResolvedValue({granted:true});picker.launchCameraAsync.mockResolvedValue({canceled:false,assets:[{uri:'camera',width:4000,height:3000}]});resize.manipulateAsync.mockImplementation(async()=>{files.add('small');return {uri:'small',base64:'jpeg'}});files.add('camera')});
test('fits 1024 × 768, strips metadata, removes camera original and resized cache, then removes kept photo',async()=>{
 const photo=await captureEffortPhoto();
 expect(resize.manipulateAsync).toHaveBeenCalledWith('camera',[{resize:{width:1024,height:768}}],{compress:.8,format:'jpeg',base64:true});
 expect(picker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({exif:false}));
 expect([...files]).toEqual(['cache/effort-photo/take.jpg']);
 await discardEffortPhotos([photo!]);expect(files.size).toBe(0);
});
test('portrait preserves aspect ratio and fits height 768',async()=>{
 picker.launchCameraAsync.mockResolvedValue({canceled:false,assets:[{uri:'camera',width:3000,height:4000}]});
 const p=await captureEffortPhoto();expect(resize.manipulateAsync.mock.calls[0][1]).toEqual([{resize:{width:576,height:768}}]);await discardEffortPhotos([p!]);
});
test('resize error still removes the camera original',async()=>{
 resize.manipulateAsync.mockRejectedValueOnce(new Error('resize'));
 await expect(captureEffortPhoto()).rejects.toThrow('resize');expect(files.has('camera')).toBe(false);
});
test('permission denial and cancellation do not create a feature copy',async()=>{
 picker.requestCameraPermissionsAsync.mockResolvedValueOnce({granted:false});
 await expect(captureEffortPhoto()).rejects.toThrow();expect(picker.launchCameraAsync).not.toHaveBeenCalled();
 picker.launchCameraAsync.mockResolvedValueOnce({canceled:true});expect(await captureEffortPhoto()).toBeNull();
});
test('reopening removes only this feature cache, preserving the desk photo',()=>{
 files.add('cache/effort-photo/old.jpg');files.add('doc/desk-photo/tomorrow.jpg');pruneEffortPhotos();
 expect(files.has('cache/effort-photo/old.jpg')).toBe(false);expect(files.has('doc/desk-photo/tomorrow.jpg')).toBe(true);
});
