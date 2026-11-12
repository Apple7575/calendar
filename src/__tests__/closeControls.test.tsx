jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import React from 'react';
import {Action,Link} from '../features/routine/ui';
import {CloseControl} from '../features/routine/CloseControl';
import {tapLight} from '../lib/haptics';
import {noteTap} from '../lib/trail';

jest.mock('react-native',()=>{
 const R=require('react');
 return {Pressable:R.forwardRef(({children,onPress,disabled,...props}:any,ref:any)=>R.createElement('pressable',{...props,ref,disabled,onPress:()=>{if(!disabled)onPress?.()}},typeof children==='function'?children({pressed:false}):children)),Text:'text',View:'view',ActivityIndicator:'spinner',Animated:{View:'animated',createAnimatedComponent:(component:any)=>component},StyleSheet:{create:(s:any)=>s},Platform:{OS:'ios'}};
});
jest.mock('@expo/vector-icons',()=>({Ionicons:(props:any)=>require('react').createElement('icon',props)}));
jest.mock('react-native-svg',()=>({__esModule:true,default:'svg',Circle:'circle'}));
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:'safe-area'}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({}),useRoute:()=>({})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#222',textMuted:'#666',inputBg:'#ddd',border:'#ccc',primary:'#456',primarySoft:'#abc'}})}));
jest.mock('../theme/roles',()=>({colorRoles:()=>({primary:{fill:'#456',edge:'#345',on:'#fff'},secondary:{fill:'#eee',edge:'#ddd',on:'#222'}})}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true,useRaisedPress:()=>{require('react').useState(0);return {pressIn:()=>{},pressOut:()=>{},offset:0}},MotionEnter:'motion',ActionNudge:'nudge'}));
jest.mock('../lib/raisedButton',()=>({raisedDepth:()=>3,raisedFaceColor:()=> '#456',sheenColors:()=>[]}));
jest.mock('../features/routine/BoriMascot',()=>({BoriMascot:'mascot'}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=> 'C05'}));
jest.mock('../features/routine/animalPresentation',()=>({activityAnimalId:()=> 'C05',animalPeekLayout:()=>({})}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../lib/trail',()=>({noteTap:jest.fn(),tapName:(kind:string,_icon:string,trail:string)=>kind+':'+(trail??'')}));
jest.mock('../lib/strangeHub',()=>({openStrange:()=>{}}));
const renderer=require('react-test-renderer');
let tree:any;
beforeEach(()=>{jest.clearAllMocks();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount())});
const press=()=>tree.root.findByType('pressable');

test('shared close Link keeps its accessible name, 44pt target, callback and tap trail while removing only visible text',async()=>{
 const close=jest.fn();await renderer.act(async()=>{tree=renderer.create(<Link label="닫기" trail="strange-close" onPress={close}/>)});
 expect(press().props.accessibilityLabel).toBe('닫기');expect(press().props.style({pressed:false})).toMatchObject({minWidth:44,minHeight:44,width:44,alignSelf:'flex-end'});
 expect(tree.root.findByType('icon').props).toMatchObject({name:'close',accessible:false});expect(tree.root.findAllByType('text')).toHaveLength(0);
 await renderer.act(async()=>press().props.onPress());expect(close).toHaveBeenCalledTimes(1);expect(tapLight).toHaveBeenCalledTimes(1);expect(noteTap).toHaveBeenCalledWith('Link:strange-close');
 await renderer.act(async()=>tree.update(<Link label="닫기" disabled onPress={close}/>));await renderer.act(async()=>press().props.onPress());expect(close).toHaveBeenCalledTimes(1);expect(press().props.accessibilityState.disabled).toBe(true);
});

test.each(['카드 상세 닫기','예정 카드 닫기'])('contextual close %s stays descriptive for screen readers',async label=>{
 await renderer.act(async()=>{tree=renderer.create(<Link label={label} onPress={()=>{}}/>)});
 expect(press().props.accessibilityLabel).toBe(label);expect(tree.root.findByType('icon').props.name).toBe('close');expect(tree.root.findAllByType('text')).toHaveLength(0);
});

test('close Action stays small, honors busy/disabled and retains callbacks through label changes without conditional hooks',async()=>{
 const close=jest.fn();await renderer.act(async()=>{tree=renderer.create(<Action label="계속하기" onPress={close}/>)});
 expect(tree.root.findAllByProps({testID:'action-face'})).toHaveLength(1);
 await renderer.act(async()=>tree.update(<Action label="닫기" loading accessibilityLabel="단어 저장 시트 닫기" onPress={close}/>));
 expect(tree.root.findAllByProps({testID:'action-face'})).toHaveLength(0);expect(tree.root.findAllByType('spinner')).toHaveLength(1);expect(press().props.accessibilityLabel).toBe('단어 저장 시트 닫기');expect(press().props.accessibilityState).toEqual({disabled:true,busy:true});
 await renderer.act(async()=>press().props.onPress());expect(close).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.update(<Action label="닫기" trail="sheet-close" onPress={close}/>));await renderer.act(async()=>press().props.onPress());expect(close).toHaveBeenCalledTimes(1);expect(noteTap).toHaveBeenCalledWith('Action:sheet-close');
 await renderer.act(async()=>tree.update(<Action label="계속하기" onPress={close}/>));expect(tree.root.findAllByProps({testID:'action-face'})).toHaveLength(1);
});

test.each(['취소','돌아가기','그만 듣기','확인하고 닫기'])('non-close Link text %s is preserved',async label=>{
 await renderer.act(async()=>{tree=renderer.create(<Link label={label} onPress={()=>{}}/>)});
 expect(tree.root.findAllByType('icon')).toHaveLength(0);expect(tree.root.findByType('text').props.children).toBe(label);
});

test('standalone control forwards its host ref and caller callback unchanged',async()=>{
 const ref=React.createRef<any>(),host={fixture:'native pressable'},close=jest.fn();
 await renderer.act(async()=>{tree=renderer.create(<CloseControl ref={ref} accessibilityLabel="집중 시계 닫기" onPress={close}/>,{createNodeMock:()=>host})});
 expect(ref.current).toBe(host);await renderer.act(async()=>press().props.onPress());expect(close).toHaveBeenCalledTimes(1);expect(tapLight).not.toHaveBeenCalled();
});
