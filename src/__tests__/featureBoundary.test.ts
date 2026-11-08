import React from 'react';
import {Text} from 'react-native';
import {FeatureBoundary} from '../features/routine/FeatureBoundary';
const e=React.createElement,T=(s:string)=>e(Text,null,s),F=React.Fragment;
const FB=(props:Record<string,unknown>,...children:React.ReactNode[])=>e(FeatureBoundary as any,props,...children);
import {setFeatureErrorReporter} from '../lib/featureErrors';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('react-native-safe-area-context',()=>{const {View}=require('react-native');return {SafeAreaView:View};});
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{background:'#fff'}})}));
jest.mock('../features/routine/ui',()=>{const {Text:T,Pressable}=require('react-native');const R=require('react');return {Copy:({children}:{children:React.ReactNode})=>R.createElement(T,null,children),Action:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(Pressable,{onPress,accessibilityLabel:label},R.createElement(T,null,label)),Link:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(Pressable,{onPress,accessibilityLabel:label},R.createElement(T,null,label))};});
const renderer=require('react-test-renderer');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
// 첫 그리기(FeatureRest와 그 부품 불러오기)를 따로 데워서, 바쁜 전체 실행에서도 각 테스트가 5초 안에 끝나게(BL-06 방식).
beforeAll(()=>{broken=false;const {guardScreen}=require('../features/routine/FeatureRest');return warmRender(()=>e(guardScreen('warm',Boom)));},WARM_TIMEOUT);
let spy:jest.SpyInstance;
beforeEach(()=>{spy=jest.spyOn(console,'error').mockImplementation(()=>{});mockNavigate.mockClear();});
afterEach(()=>{spy.mockRestore();setFeatureErrorReporter(null);});

let broken=true;
function Boom(){if(broken)throw new Error('그리기 실패');return T('다시 그려졌어요');}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
async function make(el:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(el)});return tree;}

test('only the broken part is replaced; its neighbour keeps drawing and the error is reported once with its name',async()=>{
 broken=true;const seen:string[]=[];setFeatureErrorReporter(area=>seen.push(area));
 const tree=await make(e(F,null,FB({name:'card.test',fallback:T('쉬는 중')},e(Boom)),T('홈은 그대로')));
 expect(texts(tree)).toEqual(['쉬는 중','홈은 그대로']);
 expect(seen).toEqual(['card.test']);
 await renderer.act(async()=>tree.unmount());
});

test('no fallback draws nothing, as BL-21 used it',async()=>{
 broken=true;setFeatureErrorReporter(()=>{});
 const tree=await make(e(F,null,FB({name:'threeMore'},e(Boom)),T('마치기')));
 expect(texts(tree)).toEqual(['마치기']);
 await renderer.act(async()=>tree.unmount());
});

test('retry draws the part again, and a new resetKey does too',async()=>{
 broken=true;setFeatureErrorReporter(()=>{});
 let retry:()=>void=()=>{};
 const el=(key:number)=>FB({name:'x',resetKey:key,fallback:(r:()=>void)=>{retry=r;return T('쉬는 중');}},e(Boom));
 const tree=await make(el(1));
 expect(texts(tree)).toEqual(['쉬는 중']);
 broken=false;await renderer.act(async()=>retry());
 expect(texts(tree)).toEqual(['다시 그려졌어요']);
 broken=true;await renderer.act(async()=>tree.update(el(1)));
 expect(texts(tree)).toEqual(['쉬는 중']);
 broken=false;await renderer.act(async()=>tree.update(el(2)));
 expect(texts(tree)).toEqual(['다시 그려졌어요']);
 await renderer.act(async()=>tree.unmount());
});

test('a reporter that throws does not break the fallback',async()=>{
 broken=true;setFeatureErrorReporter(()=>{throw new Error('기록 실패')});
 const tree=await make(FB({name:'x',fallback:T('쉬는 중')},e(Boom)));
 expect(texts(tree)).toEqual(['쉬는 중']);
 await renderer.act(async()=>tree.unmount());
});

test('a guarded screen shows the rest page with retry, home and emergency unlock',async()=>{
 broken=true;setFeatureErrorReporter(()=>{});
 const {guardScreen}=require('../features/routine/FeatureRest');
 const Guarded=guardScreen('screen.test',Boom);
 const tree=await make(e(Guarded));
 expect(texts(tree)).toEqual(['이 화면은 잠시 쉬어요','그리다가 문제가 생겼어요. 기록과 보상은 그대로 저장돼요.','다시 해 보기','오늘로 돌아가기','긴급 해제','이상해요 · 상황 복사']);
 const press=async(label:string)=>{const n=tree.root.find((x:any)=>x.props.accessibilityLabel===label&&x.props.onPress);await renderer.act(async()=>n.props.onPress());};
 await press('긴급 해제');expect(mockNavigate).toHaveBeenCalledWith('EmergencyUnlock');
 await press('오늘로 돌아가기');expect(mockNavigate).toHaveBeenCalledWith('Main',{screen:'Today'});
 broken=false;await press('다시 해 보기');
 expect(texts(tree)).toEqual(['다시 그려졌어요']);
 await renderer.act(async()=>tree.unmount());
});

test('the Today tab rest page has no "back to today" button',async()=>{
 broken=true;setFeatureErrorReporter(()=>{});
 const {guardScreen}=require('../features/routine/FeatureRest');
 const tree=await make(React.createElement(guardScreen('tab.today',Boom,false)));
 expect(texts(tree)).not.toContain('오늘로 돌아가기');expect(texts(tree)).toContain('긴급 해제');
 await renderer.act(async()=>tree.unmount());
});
