// 11/19 디자인 기준: 단어 학습 화면(B2)의 떠 있는 칩과 카드 ⋯ → 자세히, 그리고 기준 색 토큰.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
jest.setTimeout(30000);
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('expo-clipboard',()=>({setStringAsync:jest.fn(async()=>{})}));
jest.mock('../features/routine/ExperienceModal',()=>{const R=require('react'),{View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible?R.createElement(View,null,children):null}});
jest.mock('../features/routine/InfoTip',()=>({InfoTip:({children}:any)=>children??null}));
jest.mock('../features/routine/WordMemoEditor',()=>({WordMemoEditor:()=>null}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({update:jest.fn(),updateNow:jest.fn(),data:{decks:[]},dayKey:'2026-11-19'})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,Pressable}=require('react-native');return {Action:({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label)),Copy:({children}:any)=>R.createElement(Text,null,children),Icon:()=>null,Link:({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label)),u:{between:{}}}});
const mockTapLight=jest.fn();
jest.mock('../lib/haptics',()=>({tapLight:()=>mockTapLight()}));
const {StudyRatingBar}=require('../features/routine/StudyRatingBar');
const {StudyCardMenu}=require('../features/routine/StudyCardMenu');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
const texts=(tree:any)=>tree.root.findAllByType(Text).map((node:any)=>[node.props.children].flat().join(''));

test.each([false,true])('B2 pill floats above the reveal button / rating bar (revealed=%s)',async revealed=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<StudyRatingBar revealed={revealed} busy={false} onReveal={()=>{}} onAnswer={()=>{}} interval={()=>'1일 후'} pill="12/20장 · +5분까지 3장"/>)});
 expect(texts(tree)).toContain('12/20장 · +5분까지 3장');
 const all=tree.root.findAll(()=>true),pill=all.findIndex((n:any)=>n.props.testID==='study-session-pill'),button=all.findIndex((n:any)=>n.props.accessibilityLabel===(revealed?'다시':'정답 보기'));
 expect(pill).toBeGreaterThan(-1);expect(button).toBeGreaterThan(pill);
 await renderer.act(async()=>tree.unmount());
});
test('without a pill the rating bar is unchanged (no chip)',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<StudyRatingBar revealed busy={false} onReveal={()=>{}} onAnswer={()=>{}} interval={()=>''}/>)});
 expect(tree.root.findAll((n:any)=>n.props.testID==='study-session-pill')).toHaveLength(0);
 await renderer.act(async()=>tree.unmount());
});
test('card ⋯ → 자세히 still shows the moved lines (responses, next step, today total)',async()=>{
 const word={id:'w1',front:'約束',back:'약속',card:{reps:1}} as any,lines=['응답 34회','이번 구간 7/10장 · 3장 더 완료하면 +5분','다음 구간은 15장에 +5분','오늘 단어 적립 합계 5분'];
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<StudyCardMenu details={lines} word={word} visible onClose={()=>{}} auto={false} sentenceAuto={false} toggleAuto={async()=>{}} toggleSentenceAuto={async()=>{}} rates={{word:1,sentence:1}} setRate={async()=>{}}/>)});
 for(const line of lines)expect(texts(tree)).not.toContain(line);
 const more=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='자세히'&&n.props.onPress)[0];
 await renderer.act(async()=>more.props.onPress());
 for(const line of lines)expect(texts(tree)).toContain(line);
 await renderer.act(async()=>tree.unmount());
});

test('standard tokens: dark greys, one colour per feature, filled-button text ≥ 4.5:1 in light and dark',()=>{
 const {STD_DARK,stdColors,featureTheme,featureColor,contrastRatio,FEATURE_COLORS}=require('../theme/standard');
 const {getTheme}=require('../theme/themes'),{colorRoles}=require('../theme/roles');
 expect(stdColors(getTheme('dark'))).toEqual(STD_DARK);
 expect(FEATURE_COLORS).toEqual({focus:'#C4EA89',speaking:'#5EC8FF',radio:'#B191FF',video:'#FF9F43',creator:'#FF6FB5'});
 for(const t of [getTheme('routine'),getTheme('dark')])for(const f of Object.keys(FEATURE_COLORS)){
  const themed=featureTheme(t,f),role=colorRoles(themed);
  expect(themed.colors.primary).toBe(featureColor(t,f).fill);
  expect(contrastRatio(role.primary.fill,role.primary.on)).toBeGreaterThanOrEqual(4.5);
 }
 expect(contrastRatio('#000000','#FFFFFF')).toBeCloseTo(21,1);
});

// 리더 결정(11/19): 정답 보기와 우선 공부 카드의 버튼·칩도 평평한 기준 부품. 라벨·동작·가벼운 진동은 그대로.
const pressLabel=async(tree:any,label:string)=>{const n=tree.root.findAll((x:any)=>x.props.accessibilityLabel===label&&x.props.accessibilityRole==='button'&&x.props.onPress)[0];expect(n).toBeDefined();await renderer.act(async()=>n.props.onPress());};
test('정답 보기 is the flat button: same label, still vibrates and reveals',async()=>{
 const onReveal=jest.fn();mockTapLight.mockClear();
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<StudyRatingBar revealed={false} busy={false} onReveal={onReveal} onAnswer={()=>{}} interval={()=>''}/>)});
 await pressLabel(tree,'정답 보기');
 expect(onReveal).toHaveBeenCalledTimes(1);expect(mockTapLight).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});
test('priority mission card: flat start button, chips and plan button keep their labels and actions',async()=>{
 const {emptyData}=require('../lib/routineModel'),{savePriorityDay,priorityPlan,priorityTaskProgress}=require('../lib/priorityPlan');
 const {PriorityMissionView}=require('../features/routine/PriorityMissionView'),{HomeBookmarkPresentation}=require('../features/routine/HomeBookmarkPresentation');
 const clock=new Date(2026,10,19,14).getTime(),data=savePriorityDay(emptyData(),'2026-11-19',[{id:'a',subject:'수능',action:'기출 1번',preparation:'자',target:'',minimum:120}],new Date(2026,10,19,5));
 const plan=priorityPlan(data,'2026-11-19'),task=plan.tasks[0],onStart=jest.fn(),onEdit=jest.fn();mockTapLight.mockClear();
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<HomeBookmarkPresentation.Provider value={{compact:true,active:true}}><PriorityMissionView data={data} plan={plan} task={task} pending={task} progress={priorityTaskProgress(data,task,clock)} clock={clock} busy={false} ready error="" warning={false} onStart={onStart} onEdit={onEdit} onTomorrow={()=>{}}/></HomeBookmarkPresentation.Provider>)});
 const start=tree.root.findAll((x:any)=>typeof x.props.accessibilityLabel==='string'&&x.props.accessibilityLabel.endsWith('이 행동부터 시작')&&x.props.accessibilityRole==='button'&&x.props.onPress)[0];
 await renderer.act(async()=>start.props.onPress());expect(onStart).toHaveBeenCalledWith('a');expect(mockTapLight).toHaveBeenCalledTimes(1);
 await pressLabel(tree,'계획');expect(onEdit).toHaveBeenCalled();
 await pressLabel(tree,'준비물과 분량 보기');expect(texts(tree)).toContain('준비 · 자');
 expect(texts(tree)).toContain('필기 사진');
 expect(tree.root.findAll((n:any)=>n.props.testID==='action-face')).toHaveLength(0);
 await renderer.act(async()=>tree.unmount());
});
