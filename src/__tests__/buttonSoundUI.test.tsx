import React from 'react';
import {Action,Choice,IconAction,Link,NavCard} from '../features/routine/ui';
import {MenuRow,Segments} from '../features/routine/experience';
import {CloseControl} from '../features/routine/CloseControl';
import {ButtonSoundSettingsCard} from '../features/routine/ButtonSoundSettings';
import {ButtonSoundScope,buttonSoundStore,useButtonSoundPress} from '../lib/buttonSound';
import {requestButtonSound} from '../lib/buttonSoundNative';
import {tapLight} from '../lib/haptics';
import {noteTap} from '../lib/trail';
import AsyncStorage from '@react-native-async-storage/async-storage';
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockCloseNativeScope=jest.fn();let mockNativeSequence=0,mockActiveNativeToken:string|null=null;
jest.mock('../lib/buttonSoundNative',()=>({buttonSoundSupported:true,requestButtonSound:jest.fn().mockResolvedValue('requested'),beginButtonSoundScope:jest.fn(()=>{const token=`native-${++mockNativeSequence}`;mockActiveNativeToken=token;return {token,close:()=>{if(mockActiveNativeToken===token)mockActiveNativeToken=null;mockCloseNativeScope(token)}}})}));
jest.mock('../features/routine/AnimalSharedScene',()=>({AnimalSharedScene:'scene'}));
jest.mock('expo-linear-gradient',()=>({LinearGradient:'gradient'}));
jest.mock('react-native',()=>{
 const R=require('react');
 return {Pressable:R.forwardRef(({children,onPress,disabled,...props}:any,ref:any)=>R.createElement('pressable',{...props,ref,disabled,onPress:()=>{if(!disabled)onPress?.()}},typeof children==='function'?children({pressed:false}):children)),Text:'text',View:'view',ActivityIndicator:'spinner',Animated:{View:'animated',createAnimatedComponent:(component:any)=>component},StyleSheet:{create:(s:any)=>s},Platform:{OS:'ios'},AppState:{currentState:'active'}};
});
jest.mock('@expo/vector-icons',()=>({Ionicons:(props:any)=>require('react').createElement('icon',props)}));
jest.mock('react-native-svg',()=>({__esModule:true,default:'svg',Circle:'circle'}));
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:'safe-area'}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({}),useRoute:()=>({})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#222',textMuted:'#666',inputBg:'#ddd',border:'#ccc',primary:'#456',primarySoft:'#abc'}})}));
jest.mock('../theme/roles',()=>({colorRoles:()=>({primary:{fill:'#456',edge:'#345',on:'#fff'},secondary:{fill:'#eee',edge:'#ddd',on:'#222'},info:{soft:'#eef',ink:'#225'},danger:{soft:'#fee',ink:'#922'}})}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true,useRaisedPress:()=>{require('react').useState(0);return {pressIn:()=>{},pressOut:()=>{},offset:0}},MotionEnter:'motion',ActionNudge:'nudge'}));
jest.mock('../lib/raisedButton',()=>({raisedDepth:()=>3,raisedFaceColor:()=> '#456',sheenColors:()=>[]}));
jest.mock('../features/routine/BoriMascot',()=>({BoriMascot:'mascot'}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=> 'C05'}));
jest.mock('../features/routine/animalPresentation',()=>({activityAnimalId:()=> 'C05',animalPeekLayout:()=>({})}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../lib/trail',()=>({noteTap:jest.fn(),tapName:(kind:string,_icon:string,trail:string)=>kind+':'+(trail??'')}));
jest.mock('../lib/strangeHub',()=>({openStrange:()=>{}}));
const renderer=require('react-test-renderer');
let tree:any,account='',sequence=0;
const selected={soundId:'wood-tap',volume:'quiet'} as const;
beforeEach(()=>{jest.clearAllMocks();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;account=`sound-ui-${++sequence}`});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount())});
async function mount(child:React.ReactNode,on=true){
  await renderer.act(async()=>{tree=renderer.create(<ButtonSoundScope account={account}>{child}</ButtonSoundScope>)});
  if(on)await renderer.act(async()=>{await buttonSoundStore.save(account,selected)});
}
const press=(label?:string)=>label?tree.root.findAllByType('pressable').find((p:any)=>p.props.accessibilityLabel===label):tree.root.findByType('pressable');

test.each(['Action','IconAction','Link','Choice','NavCard','MenuRow','CloseControl','closeAction','closeLink'])('%s real accepted handler requests audio once after original effects',async kind=>{
  const handler=jest.fn(),props={onPress:handler};
  const controls:Record<string,React.ReactNode>={Action:<Action label="계속" {...props}/>,IconAction:<IconAction icon="play" label="재생" {...props}/>,Link:<Link label="계속" {...props}/>,Choice:<Choice label="고르기" selected={false} {...props}/>,NavCard:<NavCard title="가기" {...props}/>,MenuRow:<MenuRow title="설정" {...props}/>,CloseControl:<CloseControl {...props}/>,closeAction:<Action label="닫기" {...props}/>,closeLink:<Link label="닫기" {...props}/>};
  await mount(controls[kind]);
  await renderer.act(async()=>press().props.onPress());
  expect(handler).toHaveBeenCalledTimes(1);expect(requestButtonSound).toHaveBeenCalledTimes(1);
  expect(requestButtonSound).toHaveBeenCalledWith(selected,expect.stringMatching(/^native-/));
  expect(handler.mock.invocationCallOrder[0]).toBeLessThan((requestButtonSound as jest.Mock).mock.invocationCallOrder[0]);
  if((tapLight as jest.Mock).mock.calls.length)expect((tapLight as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(handler.mock.invocationCallOrder[0]);
  if((noteTap as jest.Mock).mock.calls.length)expect((noteTap as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(handler.mock.invocationCallOrder[0]);
});

test('disabled and busy controls preserve guards; selected Segments does nothing',async()=>{
  const handler=jest.fn();
  await mount(<><Action label="저장" loading onPress={handler}/><CloseControl disabled onPress={handler}/><Segments items={[{id:'a',label:'A'},{id:'b',label:'B'}]} value="a" onChange={handler}/></>);
  await renderer.act(async()=>{for(const p of tree.root.findAllByType('pressable').slice(0,3))p.props.onPress()});
  expect(handler).not.toHaveBeenCalled();expect(requestButtonSound).not.toHaveBeenCalled();
  await renderer.act(async()=>press('B').props.onPress());
  expect(handler).toHaveBeenCalledWith('b');expect(requestButtonSound).toHaveBeenCalledTimes(1);
});

test('default off has no audio, thrown handlers retain their error and do not request audio',async()=>{
  const handler=jest.fn();await mount(<Link label="계속" onPress={handler}/>,false);
  await renderer.act(async()=>press().props.onPress());expect(requestButtonSound).not.toHaveBeenCalled();
  (requestButtonSound as jest.Mock).mockClear();
  await renderer.act(async()=>{await buttonSoundStore.save(account,selected);tree.update(<ButtonSoundScope account={account}><Link label="계속" onPress={()=>{throw new Error('business')}}/></ButtonSoundScope>)});
  expect(()=>press().props.onPress()).toThrow('business');expect(requestButtonSound).not.toHaveBeenCalled();
});

test('logout and ABA invalidate old callbacks without a late preference replay',async()=>{
  let captured:(()=>number)|undefined;
  function Probe(){captured=useButtonSoundPress(()=>7);return null}
  await mount(<Probe/>);const old=captured!;
  await renderer.act(async()=>tree.update(<ButtonSoundScope account=""><Probe/></ButtonSoundScope>));
  expect(mockCloseNativeScope).toHaveBeenCalledTimes(1);
  expect(old()).toBe(7);expect(requestButtonSound).not.toHaveBeenCalled();
  await renderer.act(async()=>tree.update(<ButtonSoundScope account={account}><Probe/></ButtonSoundScope>));
  old();expect(requestButtonSound).not.toHaveBeenCalled();
  captured!();expect(requestButtonSound).toHaveBeenCalledTimes(1);
});

test('settings selection is silent, explicit preview does not save, failed save preserves runtime',async()=>{
  await mount(<ButtonSoundSettingsCard/>,false);
  const stored=AsyncStorage.setItem as jest.Mock;stored.mockClear();
  await renderer.act(async()=>press('나무 톡').props.onPress());
  expect(requestButtonSound).not.toHaveBeenCalled();expect(stored).not.toHaveBeenCalled();
  const action=(text:string)=>tree.root.findAllByType('pressable').find((p:any)=>p.findAllByType('text').some((t:any)=>t.props.children===text));
  await renderer.act(async()=>action('고른 소리 미리듣기').props.onPress());
  expect(requestButtonSound).toHaveBeenCalledWith(selected,expect.stringMatching(/^native-/));expect(stored).not.toHaveBeenCalled();
  stored.mockRejectedValueOnce(new Error('disk'));
  await renderer.act(async()=>action('버튼 소리 저장').props.onPress());
  expect(buttonSoundStore.read(account).preference.soundId).toBeNull();
  await renderer.act(async()=>action('버튼 소리 저장').props.onPress());
  expect(buttonSoundStore.read(account).preference).toEqual(selected);
});

test.each(['button','preview'])('accepted pending %s is invalidated synchronously on logout before modeled native execution',async kind=>{
  await mount(kind==='button'?<Link label="계속" onPress={()=>{}}/>:<ButtonSoundSettingsCard/>);
  let flush!:()=>void,pending!:Promise<string>;
  const played=jest.fn();
  (requestButtonSound as jest.Mock).mockImplementationOnce((_preference,token)=>{
    pending=new Promise(resolve=>{flush=()=>{if(mockActiveNativeToken===token){played();resolve('requested')}else resolve('suppressed')}});
    return pending;
  });
  const target=kind==='button'?press():tree.root.findAllByType('pressable').find((p:any)=>p.findAllByType('text').some((t:any)=>t.props.children==='고른 소리 미리듣기'));
  await renderer.act(async()=>target.props.onPress());
  expect(requestButtonSound).toHaveBeenCalledTimes(1);expect(played).not.toHaveBeenCalled();
  await renderer.act(async()=>tree.update(<ButtonSoundScope account=""><ButtonSoundSettingsCard/></ButtonSoundScope>));
  expect(mockActiveNativeToken).toBeNull();expect(mockCloseNativeScope).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>flush());
  expect(await pending).toBe('suppressed');expect(played).not.toHaveBeenCalled();
});
