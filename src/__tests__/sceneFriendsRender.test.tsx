import React from 'react';
const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>false}));
jest.mock('../features/routine/RoutineProvider',()=>({useOptionalRoutine:()=>null}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../features/routine/BoriAnimation',()=>({BoriAnimation:()=>null}));
jest.mock('../features/routine/InfoTip',()=>({InfoTip:()=>null}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#000',textMuted:'#666',primary:'#00f',border:'#ccc',card:'#fff'}})}));
const renderer=require('react-test-renderer');
const {BoriMascot}=require('../features/routine/AnimalMascot');
const {AnimalCharacterPicker}=require('../features/routine/AnimalCharacterPicker');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;require('react-native').AppState.currentState='active'});
beforeEach(()=>mockStore.clear());
const flush=()=>renderer.act(async()=>{for(let i=0;i<5;i++)await Promise.resolve()});
const shown=(tree:any)=>tree.root.findAll((n:any)=>typeof n.props?.testID==='string'&&/^animal-C\d\d-A\d\d$/.test(n.props.testID)&&typeof n.props.onPress==='function').map((n:any)=>n.props.testID);

test('choosing the fox for 홈 in settings moves only the home friend; evening and reward keep theirs',async()=>{
 let picker:any,scenes:any;
 const Scenes=()=><>{[<BoriMascot key="h" action="A01"/>,<BoriMascot key="e" character="C04" action="A45"/>,<BoriMascot key="r" scene="reward" action="A23"/>,<BoriMascot key="m" character="C01" action="A04"/>]}</>;
 await renderer.act(async()=>{picker=renderer.create(<AnimalCharacterPicker/>);scenes=renderer.create(<Scenes/>)});
 await flush();
 expect(shown(scenes)).toEqual(['animal-C05-A01','animal-C05-A45','animal-C09-A23','animal-C05-A04']);
 renderer.act(()=>picker.root.findByProps({testID:'scene-friend-row-home'}).props.onPress());
 expect(picker.root.findAllByProps({testID:'scene-friend-home-auto'})).toHaveLength(0);
 await renderer.act(async()=>{picker.root.findByProps({testID:'scene-friend-home-C07'}).props.onPress()});
 await flush();
 expect(mockStore.get('routine.animal.character.v1')).toBe('C07');
 expect(shown(scenes)).toEqual(['animal-C07-A01','animal-C05-A45','animal-C09-A23','animal-C05-A04']);
 // Assign the koala to 저녁 루틴: only the evening friend changes.
 renderer.act(()=>picker.root.findByProps({testID:'scene-friend-row-evening'}).props.onPress());
 await renderer.act(async()=>{picker.root.findByProps({testID:'scene-friend-evening-C15'}).props.onPress()});
 await flush();
 expect(shown(scenes)).toEqual(['animal-C07-A01','animal-C15-A45','animal-C09-A23','animal-C05-A04']);
 // Back to 자동.
 renderer.act(()=>picker.root.findByProps({testID:'scene-friend-row-evening'}).props.onPress());
 await renderer.act(async()=>{picker.root.findByProps({testID:'scene-friend-evening-auto'}).props.onPress()});
 await flush();
 expect(shown(scenes)).toEqual(['animal-C07-A01','animal-C05-A45','animal-C09-A23','animal-C05-A04']);
});

test('home cards that name HOME_CAT show the 홈 friend; their routine cards keep their scene friends',async()=>{
 const {HomeBookmarkFriend}=require('../features/routine/HomeBookmarkFriend');
 await renderer.act(async()=>{await require('../lib/animalPreference').setSceneFriend('home','C07')});
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<>{[<HomeBookmarkFriend key="cat" character="C05" action="A31"/>,<HomeBookmarkFriend key="words" character="C02" action="A17"/>,<HomeBookmarkFriend key="evening" character="C04" action="A45"/>]}</>)});
 await flush();
 expect(shown(tree)).toEqual(['animal-C07-A31','animal-C05-A17','animal-C05-A45']);
});
