// #THJT7 (11/12): the home "…" menu lists settings rows and opens each one's original screen.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async()=>null),setItem:jest.fn(async()=>{})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../features/routine/ExperienceModal',()=>{const R=require('react'),{View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible?R.createElement(View,{testID:'modal'},children):null}});
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,Pressable}=require('react-native');return {Icon:()=>null,Link:({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label))}});
const {HomeMoreMenu}=require('../features/routine/HomeMoreMenu');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
test('closed until the … button; a row closes the menu and goes to its screen',async()=>{
 const go=jest.fn();let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<HomeMoreMenu items={[{key:'order',label:'실천 순서 보너스',detail:'0/3 완료',icon:'trail-sign-outline',onPress:go}]}/>)});
 const menu=()=>tree.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='home-more-menu');
 expect(menu()).toHaveLength(0);
 const button=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='오늘 탭 설정 더 보기'&&n.props.onPress)[0];
 await renderer.act(async()=>button.props.onPress());expect(menu()).toHaveLength(1);
 const row=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='실천 순서 보너스, 0/3 완료'&&n.props.onPress)[0];
 await renderer.act(async()=>row.props.onPress());
 expect(go).toHaveBeenCalledTimes(1);expect(menu()).toHaveLength(0);
 await renderer.act(async()=>tree.unmount());
});
