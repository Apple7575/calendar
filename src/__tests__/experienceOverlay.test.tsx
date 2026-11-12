import React from 'react';
import {Modal,Text} from 'react-native';
import {ExperienceOverlay} from '../features/routine/ExperienceOverlay';
import {warmRender,WARM_TIMEOUT} from './warmRender';
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=> 'C05',useFriendCast:()=>({main:'C05',scenes:{}})}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true}));
jest.mock('../features/routine/AnimalMascot',()=>({BoriMascot:(props:any)=>require('react').createElement('mascot',props)}));
jest.mock('../features/routine/RoutineProvider',()=>({RoutineContext:require('react').createContext(null)}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{background:'#111111',text:'#ffffff'}})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:47,bottom:34,left:0,right:0})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Pressable,Text}=require('react-native'),button=({label,onPress}:any)=>R.createElement(Pressable,{onPress,accessibilityRole:'button',accessibilityLabel:label},R.createElement(Text,null,label));
 return {Action:button,Link:button,Copy:({children}:any)=>R.createElement(Text,null,children)};
});
const renderer=require('react-test-renderer');
const event={key:'focus:t',kind:'penalty' as const,receipt:{key:'focus:t',source:'focus' as const,reason:'다른 공부로 전환했어요',minutes:0,won:500,at:'2026-11-11T01:00:00Z',day:'2026-11-11',nativeConfirmed:false}};
beforeAll(()=>warmRender(()=><ExperienceOverlay event={event} onClose={()=>{}} onNext={()=>{}}/>),WARM_TIMEOUT);
test('reduced motion uses the real role poster, an explicit zero dimension and immediate close/back',async()=>{
 const close=jest.fn(),next=jest.fn();let tree:any;await renderer.act(async()=>{tree=renderer.create(<ExperienceOverlay event={event} onClose={close} onNext={next}/>)});
 expect(tree.root.findByType(Modal).props.animationType).toBe('none');expect(tree.root.findByType('mascot').props).toMatchObject({character:'C17',action:'A01',staticPose:true});
 const texts=tree.root.findAllByType(Text).map((n:any)=>n.props.children);expect(texts).toEqual(expect.arrayContaining(['시간 차감 없음 (0분)','돈 −500원']));
 expect(texts).not.toContain('기본 대기');expect(texts).not.toContain('기본 대기 동작');
 expect(tree.root.findAllByType(Text).filter((n:any)=>n.props.accessibilityRole==='header')).toHaveLength(1);
 await renderer.act(async()=>tree.root.findByType(Modal).props.onRequestClose());expect(close).toHaveBeenCalledTimes(1);expect(next).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.update(<ExperienceOverlay event={{key:'rest:t',kind:'focus-rest',title:'집중 뒤에 잠깐 쉬어요',result:'기록된 휴식',detail:'잠깐 쉬어요'}} onClose={close} onNext={next}/>));
 expect(tree.root.findByType('mascot').props).toMatchObject({character:'C15',action:'A45',frame:0,staticPose:true});
 const restTexts=tree.root.findAllByType(Text).map((n:any)=>n.props.children);expect(restTexts).toContain('집중 후 휴식');expect(restTexts).not.toContain('엎드려 쉬기');expect(restTexts).not.toContain('기본 대기 동작');
 await renderer.act(async()=>tree.unmount());
});
