// BL-81 (#62, Diana design/desk-photo, Sophie's privacy rules): one photo of tomorrow's desk, taken at night and seen before the first focus.
// One fixed file in the app's documents; never in the routine record, our server or the photo library.
import React from 'react';
import {Image,Text} from 'react-native';
import {DeskPhotoMorningRow,DeskPhotoNightCard} from '../features/routine/DeskPhoto';
import {deleteDeskPhoto,deskPhotoFirstFocusAhead,deskPhotoStage,keepDeskPhoto,pruneDeskPhoto,readDeskPhoto} from '../lib/deskPhoto';
import type {RoutineData} from '../lib/routineModel';

jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('expo-file-system',()=>{
 const files=new Map<string,{mtime:number}>();
 class Directory{uri:string;constructor(p:any,n:string){this.uri=p.uri+'/'+n}create(){}}
 class File{uri:string;constructor(a:any,b?:string){this.uri=b?a.uri+'/'+b:a}get exists(){return files.has(this.uri)}get modificationTime(){return files.get(this.uri)?.mtime??null}delete(){files.delete(this.uri)}move(to:any){const f=files.get(this.uri);if(!f)throw new Error('no file');files.delete(this.uri);files.set(to.uri,f)}}
 return {Paths:{document:{uri:'doc'}},Directory,File,__files:files};
});
jest.mock('expo-image-picker',()=>({requestCameraPermissionsAsync:jest.fn(),launchCameraAsync:jest.fn()}));
jest.mock('expo-image-manipulator',()=>({manipulateAsync:jest.fn(),SaveFormat:{JPEG:'jpeg'}}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../lib/haptics',()=>({tapLight:()=>{}}));
jest.mock('../lib/showcase',()=>({...jest.requireActual('../lib/showcase'),useShowcase:()=>(globalThis as any).__showcaseOn===true}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',textMuted:'#666',primary:'#262',inputBg:'#eee'}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Pressable,Text:T,View}=require('react-native');
 const press=({label,onPress}:any)=>R.createElement(Pressable,{onPress},R.createElement(T,null,label));
 return {CardView:({children}:any)=>R.createElement(View,null,children),Copy:({children}:any)=>R.createElement(T,null,children),Notice:({children}:any)=>R.createElement(T,null,children),Link:press,Action:press};
});
const fsMock=require('expo-file-system'),picker=require('expo-image-picker'),resizer=require('expo-image-manipulator'),renderer=require('react-test-renderer');
const files:Map<string,{mtime:number}>=fsMock.__files;
const STORED='doc/desk-photo/tomorrow.jpg';
const at=(day:number,h=22)=>new Date(2026,10,day,h).getTime();
const put=(uri:string,mtime:number)=>files.set(uri,{mtime});
const SERVER_LINE='사진은 우리 서버로는 보내지 않아요. 이 폰(과 아이폰 자체 백업)에만 있어요.';

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{files.clear();jest.clearAllMocks();picker.requestCameraPermissionsAsync.mockResolvedValue({granted:true});});

describe('when the photo is seen and removed',()=>{
 test('that night, the next morning, and gone after that',()=>{
  expect(deskPhotoStage('2026-11-09','2026-11-09')).toBe('tonight');
  expect(deskPhotoStage('2026-11-09','2026-11-10')).toBe('morning');
  expect(deskPhotoStage('2026-11-09','2026-11-11')).toBe('expired');
  expect(deskPhotoStage('2026-11-12','2026-11-09')).toBe('expired');
 });
 test('opening the app two days later removes it, used or not; the next day it stays',()=>{
  put(STORED,at(9));
  pruneDeskPhoto('2026-11-10');expect(files.has(STORED)).toBe(true);
  pruneDeskPhoto('2026-11-11');expect(files.has(STORED)).toBe(false);
 });
 test('a photo taken at 00:30 still belongs to the evening before',()=>{
  put(STORED,at(10,0)+30*60000);
  pruneDeskPhoto('2026-11-10');expect(files.has(STORED)).toBe(true);
  pruneDeskPhoto('2026-11-11');expect(files.has(STORED)).toBe(false);
 });
 test('a file with no time is treated as old and removed',()=>{
  files.set(STORED,{mtime:null as unknown as number});
  pruneDeskPhoto('2026-11-10');expect(files.has(STORED)).toBe(false);
 });
 test('the first focus of the day hides it, a timer or a finished session both count',()=>{
  const today='2026-11-10',iso=new Date(at(10,9)).toISOString(),yesterday=new Date(at(9,21)).toISOString();
  expect(deskPhotoFirstFocusAhead({} as RoutineData,today)).toBe(true);
  expect(deskPhotoFirstFocusAhead({bookSessions:[{startedAt:yesterday}]} as unknown as RoutineData,today)).toBe(true);
  expect(deskPhotoFirstFocusAhead({bookSessions:[{startedAt:iso}]} as unknown as RoutineData,today)).toBe(false);
  expect(deskPhotoFirstFocusAhead({bookTimer:{startedAt:iso}} as unknown as RoutineData,today)).toBe(false);
 });
});

describe('one file on this phone',()=>{
 test('nothing there reads as no photo',()=>{expect(readDeskPhoto()).toBeNull();});
 test('a new photo replaces the old one and the address changes, so the old picture is not shown from memory',()=>{
  put('cache/a.jpg',100);keepDeskPhoto('cache/a.jpg');
  const first=readDeskPhoto()!.uri;
  put('cache/b.jpg',200);keepDeskPhoto('cache/b.jpg');
  expect([...files.keys()]).toEqual([STORED]);
  expect(readDeskPhoto()!.uri).not.toBe(first);
 });
 test('delete is quiet when there is nothing',()=>{expect(()=>deleteDeskPhoto()).not.toThrow();});
 test('never in the routine record or the backup; the screens are wired in',()=>{
  const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;
  expect(read('lib/routineModel.ts')).not.toMatch(/deskPhoto/i);
  expect(read('lib/backup.ts')).not.toMatch(/deskPhoto|desk-photo/i);
  expect(read('features/routine/NightReflectionScreen.tsx')).toContain('<DeskPhotoNightCard');
  expect(read('features/routine/FocusRampStart.tsx')).toContain('<DeskPhotoMorningRow');
  expect(require('fs').readFileSync(require('path').join(__dirname,'..','..','App.tsx'),'utf8')).toContain('pruneDeskPhoto');
 });
});

const label=(t:any)=>[t.props.children].flat().join('');
async function mount(el:React.ReactElement){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(el)});
 const texts=()=>tree.root.findAllByType(Text).map(label) as string[];
 const press=async(name:string)=>{let n=tree.root.findAllByType(Text).find((t:any)=>label(t)===name);if(!n)throw new Error('no '+name+' in '+texts().join(' | '));while(!n.props.onPress)n=n.parent;await renderer.act(async()=>{await n.props.onPress()})};
 return {tree,texts,press,images:()=>tree.root.findAllByType(Image),done:()=>renderer.act(async()=>tree.unmount())};
}
const TODAY=()=>require('../lib/routineModel').routineDay() as string;
const night=()=>mount(React.createElement(DeskPhotoNightCard,{today:TODAY()}));
function cameraGives(){
 picker.launchCameraAsync.mockImplementation(async()=>{put('cache/raw.jpg',1);return {canceled:false,assets:[{uri:'cache/raw.jpg',width:4032,height:3024}]};});
 resizer.manipulateAsync.mockImplementation(async()=>{put('cache/small.jpg',Date.now());return {uri:'cache/small.jpg'};});
}

describe('at night',()=>{
 test('no photo: the invitation says plainly where it stays, and no big empty box',async()=>{
  const c=await night();
  expect(c.texts()).toContain('내일 앉자마자 보일 책상을 찍어 두세요.');
  expect(c.texts()).toContain(SERVER_LINE);
  expect(c.texts()).toContain('책상 사진 찍기');
  expect(c.images()).toHaveLength(0);
  await c.done();
 });
 test('taking one keeps a single small copy and leaves no camera file behind',async()=>{
  cameraGives();
  const c=await night();await c.press('책상 사진 찍기');
  expect(picker.launchCameraAsync.mock.calls[0][0].exif).toBeFalsy();
  expect(resizer.manipulateAsync.mock.calls[0][1]).toEqual([{resize:{width:1600}}]);
  expect([...files.keys()]).toEqual([STORED]);
  expect(c.images()).toHaveLength(1);
  expect(c.texts()).toContain('다시 찍기');
  await c.done();
 });
 test('a failed resize leaves no camera file and shows why',async()=>{
  picker.launchCameraAsync.mockImplementation(async()=>{put('cache/raw.jpg',1);return {canceled:false,assets:[{uri:'cache/raw.jpg',width:100,height:100}]};});
  resizer.manipulateAsync.mockRejectedValue(new Error('bad'));
  const c=await night();await c.press('책상 사진 찍기');
  expect(files.size).toBe(0);
  expect(c.texts()).toContain('사진을 저장하지 못했어요. 다시 찍어 주세요.');
  await c.done();
 });
 test('cancelling the camera changes nothing',async()=>{
  picker.launchCameraAsync.mockResolvedValue({canceled:true,assets:null});
  const c=await night();await c.press('책상 사진 찍기');
  expect(files.size).toBe(0);
  expect(c.texts()).toContain('책상 사진 찍기');
  await c.done();
 });
 test('no camera permission: says so and offers settings, without opening the camera',async()=>{
  picker.requestCameraPermissionsAsync.mockResolvedValue({granted:false});
  const c=await night();await c.press('책상 사진 찍기');
  expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  expect(c.texts()).toContain('설정 열기');
  await c.done();
 });
 test('remove takes the file away at once',async()=>{
  put(STORED,Date.now());
  const c=await night();await c.press('지우기');
  expect(files.size).toBe(0);
  expect(c.texts()).toContain('책상 사진 찍기');
  await c.done();
 });
 test("last night's photo is not offered as tomorrow's",async()=>{
  put(STORED,Date.now()-86400000);
  const c=await night();
  expect(c.images()).toHaveLength(0);
  await c.done();
 });
 test('sample mode shows nothing of this',async()=>{
  put(STORED,Date.now());
  (globalThis as any).__showcaseOn=true;
  const c=await night();
  (globalThis as any).__showcaseOn=false;
  expect(c.texts()).toEqual([]);
  await c.done();
 });
});

describe('the next morning',()=>{
 const row=()=>mount(React.createElement(DeskPhotoMorningRow,{today:TODAY()}));
 test('a small row; pressing shows it large, and it closes',async()=>{
  put(STORED,Date.now()-86400000);
  const c=await row();
  expect(c.texts()).toEqual(['어젯밤 정해 둔 첫 장면','누르면 크게 봐요']);
  await c.press('어젯밤 정해 둔 첫 장면');
  expect(c.texts()).toContain('닫기');
  await c.press('닫기');
  expect(c.texts()).not.toContain('닫기');
  await c.done();
 });
 test('no photo, a photo from tonight, or sample mode: no row',async()=>{
  const none=await row();expect(none.texts()).toEqual([]);await none.done();
  put(STORED,Date.now());
  const tonight=await row();expect(tonight.texts()).toEqual([]);await tonight.done();
  files.clear();put(STORED,Date.now()-86400000);
  (globalThis as any).__showcaseOn=true;
  const sample=await row();
  (globalThis as any).__showcaseOn=false;
  expect(sample.texts()).toEqual([]);await sample.done();
 });
});
