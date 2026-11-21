// 11/14 대표님: 채점 버튼은 손가락이 닿는 순간 반응한다. 같은 누름의 손 떼기는 다시 채점하지 않는다.
import React from 'react';
import {Rating} from 'ts-fsrs';
jest.mock('expo-blur',()=>({BlurView:({children}:any)=>children}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({bottom:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:new Proxy({},{get:()=>'#000'}),isDark:false})}));
jest.mock('../features/routine/ui',()=>({Action:()=>null,Icon:()=>null}));
import {StudyRatingBar} from '../features/routine/StudyRatingBar';
const renderer=require('react-test-renderer');
test('press-in answers once; a press without press-in (VoiceOver) still answers',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const onAnswer=jest.fn();let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<StudyRatingBar revealed busy={false} onReveal={()=>{}} onAnswer={onAnswer} interval={()=>''}/>)});
 const good=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='좋음'&&n.props.onPressIn)[0];
 await renderer.act(async()=>{good.props.onPressIn();good.props.onPress()});
 expect(onAnswer.mock.calls).toEqual([[Rating.Good]]);
 await renderer.act(async()=>{good.props.onPress()});
 expect(onAnswer.mock.calls).toEqual([[Rating.Good],[Rating.Good]]);
 await renderer.act(async()=>tree.unmount());
});
