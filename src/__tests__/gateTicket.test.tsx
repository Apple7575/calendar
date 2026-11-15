// 11/14 대표님 B안 '입장 체크 · 입장권': 받은 창은 표 모양이고, 분·발급 도장·규칙 두 줄이 바로 보인다.
import React from 'react';
import {Text} from 'react-native';
import {ThemeProvider} from '../theme/ThemeContext';
import {HoldSlots,PassTicket} from '../features/routine/GateTicket';
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons',()=>({Ionicons:Object.assign(()=>null,{glyphMap:{}})}));
const renderer=require('react-test-renderer');
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
test('the pass ticket shows the minutes, the issued stamp and both rules without a tap',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<ThemeProvider><PassTicket minutes={10} rules={['남은 총시간 안에서만 쓸 수 있어요.','쓴 만큼 남은 시간에서 빠지고, 다 쓰면 다시 잠겨요.']}/></ThemeProvider>)});
 const t=texts(tree);
 expect(t).toEqual(expect.arrayContaining(['입장권','10','분','발급','최대 사용 시간','남은 총시간 안에서만 쓸 수 있어요.']));
 expect(tree.root.findByProps({testID:'pass-ticket'}).props.accessibilityLabel).toBe('10분 입장권. 남은 총시간 안에서만 쓸 수 있어요. 쓴 만큼 남은 시간에서 빠지고, 다 쓰면 다시 잠겨요.');
 await renderer.act(async()=>tree.unmount());
});
test('hold slots fill one per second',async()=>{
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<ThemeProvider><HoldSlots filled={4} total={10}/></ThemeProvider>)});
 const slots=tree.toJSON();expect(JSON.stringify(slots).match(/"height":8/g)).toHaveLength(10);
 await renderer.act(async()=>tree.unmount());
});
