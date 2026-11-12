import React from 'react';
import {DailyLookExperience,type DailyLookRuntime} from '../features/dailyLook/DailyLookExperience';
import {createDailyLookStore} from '../lib/dailyLookStore';
const renderer=require('react-test-renderer');
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>require('../theme/themes').getTheme('routine')}));
jest.mock('../features/routine/ui',()=>{
 const React=require('react'),{Text,View}=require('react-native');return {
 Page:({children,right}:any)=><View>{right}{children}</View>,CardView:({children}:any)=><View>{children}</View>,Copy:({children}:any)=><Text>{children}</Text>,Notice:({children}:any)=><Text>{children}</Text>,Icon:()=>null,
 Action:({label,onPress,disabled,loading}:any)=><View testID={label} onTouchEnd={disabled||loading?undefined:onPress}/>,Link:({label,onPress,disabled}:any)=><View testID={label} onTouchEnd={disabled?undefined:onPress}/>
};});
const uuid=(n:number)=>`10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
function fixture(){
 let serial=1,raw:string|null=null;const now=()=>new Date(2026,10,12,12),write=jest.fn(async(_key:string,value:string)=>{raw=value});
 const store=createDailyLookStore({read:async()=>raw,write,copy:async()=>{},uuid:()=>uuid(serial++),now});
 const runtime:DailyLookRuntime={owner:store.owner('synthetic'),uuid:()=>uuid(serial++),now,supported:true,photoUri:()=> 'file:///synthetic.jpg',capture:jest.fn(async(role)=>({kind:'taken' as const,photo:{captureId:uuid(serial++),uri:`file:///new-${role}.jpg`,hash:(role==='face'?'a':'b').repeat(64),width:20,height:30,capturedAt:now().toISOString()}}))};
 return {runtime,write};
}
async function mount(runtime:DailyLookRuntime){let root:any;await renderer.act(async()=>{root=renderer.create(<DailyLookExperience runtime={runtime} day="2026-11-12" onClose={()=>{}}/>)});return root;}
async function press(root:any,label:string){await renderer.act(async()=>{const button=root.root.findByProps({testID:label});expect(button.props.onTouchEnd).toBeDefined();await button.props.onTouchEnd();});}
function text(root:any){return JSON.stringify(root.toJSON());}
describe('daily look session controls',()=>{
 beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
 let root:any;afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined;});
 it('retakes and cancels drafts without persistence',async()=>{
   const f=fixture();root=await mount(f.runtime);await press(root,'얼굴 찍기');await press(root,'다시 찍기');
   expect(f.runtime.capture).toHaveBeenCalledTimes(2);await press(root,'촬영 취소');expect(f.write).not.toHaveBeenCalled();
   expect(root.root.findByProps({testID:'얼굴 찍기'}).props.onTouchEnd).toEqual(expect.any(Function));expect(text(root)).not.toContain('촬영 취소');
 });
 it('does not call save until both photos and duplicate check; failed save stays unsaved and can retry',async()=>{
   const f=fixture();f.write.mockRejectedValueOnce(new Error('disk'));root=await mount(f.runtime);
   await press(root,'얼굴 찍기');await press(root,'착샷 찍기');expect(f.write).not.toHaveBeenCalled();await press(root,'중복 확인');await press(root,'두 장 저장');
   expect(text(root)).toContain('저장하지 못했어요');expect(text(root)).not.toContain('오늘 사진을 저장했어요');
   await press(root,'중복 확인');await press(root,'두 장 저장');expect(text(root)).toContain('오늘 사진을 저장했어요');expect(f.write).toHaveBeenCalledTimes(2);
 });
 it('shows permission denial and cancellation without claiming completion',async()=>{
   const f=fixture();(f.runtime.capture as jest.Mock).mockResolvedValueOnce({kind:'denied',canAskAgain:false}).mockResolvedValueOnce({kind:'cancelled'});
   root=await mount(f.runtime);await press(root,'얼굴 찍기');expect(text(root)).toContain('카메라 권한');expect(root.root.findByProps({testID:'권한 설정'}).props.onTouchEnd).toEqual(expect.any(Function));
   await press(root,'얼굴 찍기');expect(f.write).not.toHaveBeenCalled();expect(text(root)).not.toContain('오늘 사진을 저장했어요');
 });
 it('hides old account capture after keyed remount A→B→A',async()=>{
   const f=fixture();let finish!:(value:any)=>void;(f.runtime.capture as jest.Mock).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}));
   root=await mount(f.runtime);await press(root,'얼굴 찍기');await renderer.act(async()=>{root.unmount()});root=await mount(f.runtime);
   await renderer.act(async()=>{finish({kind:'taken',photo:{captureId:uuid(900),uri:'file:///late-private.jpg',hash:'c'.repeat(64),width:20,height:20,capturedAt:f.runtime.now().toISOString()}})});
   expect(text(root)).not.toContain('late-private');expect(f.write).not.toHaveBeenCalled();
 });
});
