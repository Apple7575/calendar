// BL-25 ②: 끄기 스위치 = 기기 AND 원격. 원격은 끄기만, 받은 값은 다음 실행 때, 깨진 값은 켜짐.
const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockStore.get(k)??null,setItem:async(k:string,v:string)=>{mockStore.set(k,v);}}}));
let mockAnswer:()=>Promise<{data:unknown;error:unknown}>=async()=>({data:[],error:null});
jest.mock('../lib/supabase',()=>({supabase:{from:()=>({select:()=>mockAnswer()})}}));
jest.mock('expo-constants',()=>({__esModule:true,default:{platform:{ios:{buildNumber:'55'}}}}));

type Mod=typeof import('../lib/featureSwitches');
type Remote=typeof import('../lib/featureFlagsRemote');
/** 앱을 새로 여는 것처럼 모듈을 처음부터 다시 불러온다. */
function launch():{s:Mod;r:Remote}{let s!:Mod,r!:Remote;jest.isolateModules(()=>{s=require('../lib/featureSwitches');r=require('../lib/featureFlagsRemote');});return {s,r};}
beforeEach(()=>{mockStore.clear();mockAnswer=async()=>({data:[],error:null});});

test('nothing saved, broken JSON, or odd values all read as on (what the app did before)',async()=>{
 for(const raw of [null,'{bad','[]','"x"','{"threeMore":0,"nowCard":"false"}']){
  mockStore.clear();if(raw!==null)mockStore.set('routine.features.v1',raw);
  const {s}=launch();await s.loadFeatureSwitches();
  expect(Object.values(s.featureSwitches()).every(Boolean)).toBe(true);expect(s.offRules()).toEqual([]);
 }
});

test('the device switch turns a feature off and is saved',async()=>{
 const {s}=launch();await s.loadFeatureSwitches();
 await s.setFeatureSwitch('threeMore',false);
 expect(s.featureSwitches().threeMore).toBe(false);
 const again=launch().s;await again.loadFeatureSwitches();
 expect(again.featureSwitches().threeMore).toBe(false);expect(again.deviceSwitches().threeMore).toBe(false);
});

test('remote off wins over device on, remote on cannot turn on what the device turned off',async()=>{
 mockStore.set('routine.features.v1',JSON.stringify({nowCard:false}));
 mockStore.set('routine.features.remote.v1',JSON.stringify({threeMore:false,nowCard:true}));
 const {s}=launch();await s.loadFeatureSwitches();
 expect(s.featureSwitches()).toMatchObject({nowCard:false,threeMore:false,quitPenalty:true});
 expect(s.remoteOff('threeMore')).toBe(true);expect(s.remoteOff('nowCard')).toBe(false);
 expect(s.deviceSwitches().threeMore).toBe(true);
});

test('a fresh remote mockAnswer is saved but applied only on the next launch',async()=>{
 mockAnswer=async()=>({data:[{key:'threeMore',enabled:false,min_build:null,max_build:null}],error:null});
 const {s,r}=launch();await s.loadFeatureSwitches();
 expect(await r.refreshRemoteSwitches()).toBe(1);
 expect(s.featureSwitches().threeMore).toBe(true);
 const next=launch().s;await next.loadFeatureSwitches();
 expect(next.featureSwitches().threeMore).toBe(false);
});

test('offline or an error keeps the last remote mockAnswer; it never clears it',async()=>{
 mockStore.set('routine.features.remote.v1',JSON.stringify({threeMore:false}));
 mockAnswer=async()=>({data:null,error:{message:'offline'}});
 const {r}=launch();expect(await r.refreshRemoteSwitches()).toBe(-1);
 mockAnswer=async()=>{throw new Error('network')};
 expect(await launch().r.refreshRemoteSwitches()).toBe(-1);
 expect(JSON.parse(mockStore.get('routine.features.remote.v1')!)).toEqual({threeMore:false});
});

test('no mockAnswer within 3 seconds gives up and saves nothing',async()=>{
 jest.useFakeTimers();
 try{
  mockAnswer=()=>new Promise(()=>{});
  const p=launch().r.refreshRemoteSwitches();
  await jest.advanceTimersByTimeAsync(3000);
  expect(await p).toBe(-1);expect(mockStore.has('routine.features.remote.v1')).toBe(false);
 }finally{jest.useRealTimers();}
});

test('build limits, unknown keys and odd rows',()=>{
 const {r}=launch();
 const rows=[
  {key:'threeMore',enabled:false,min_build:56,max_build:null},
  {key:'nowCard',enabled:false,min_build:null,max_build:55},
  {key:'unknownThing',enabled:false,min_build:null,max_build:null},
  {key:'threeMore',enabled:'no',min_build:null,max_build:null},null,'x',
 ];
 expect(r.remoteSwitchesFor(rows,55)).toEqual({nowCard:false});
 expect(r.remoteSwitchesFor(rows,56)).toEqual({threeMore:false});
 expect(r.remoteSwitchesFor(rows,null)).toEqual({});
 expect(r.remoteSwitchesFor({not:'rows'},55)).toEqual({});
 expect(r.remoteSwitchesFor([{key:'threeMore',enabled:true,min_build:null,max_build:null}],55)).toEqual({});
});

test('the settings rows list only shown switches, with their words',()=>{
 const {s}=launch();
 expect(s.FEATURE_SWITCH_ROWS.map(r=>r[0])).toContain('threeMore');
 // BL-19가 들어오면서 '지금 할 일' 카드 스위치도 설정에 보인다.
 expect(s.FEATURE_SWITCH_ROWS.map(r=>r[0])).toContain('nowCard');
});
