// 11/15 내 질문 만들기 ①: 적은 질문 그대로 질문 받기 화면으로(AI 질문 호출 없음). 묶음을 고르면 그 묶음에 넣고 시작.
import React from 'react';
const mockKv=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockKv.get(k)??null,setItem:async(k:string,v:string)=>{mockKv.set(k,v)},removeItem:async(k:string)=>{mockKv.delete(k)}}}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:(cb:any)=>require('react').useEffect(cb,[cb])}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('dark')}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children}:any)=><View>{children}</View>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../lib/speakingApi',()=>({askSpeakingQuestion:jest.fn()}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({ready:true})}));
jest.mock('../features/routine/ui',()=>{const {Text}=require('react-native');return {Icon:()=>null,Notice:({children}:any)=><Text>{children}</Text>}});
const renderer=require('react-test-renderer');
const {askSpeakingQuestion}=require('../lib/speakingApi');
const {SpeakingCustomQuestionScreen}=require('../features/routine/SpeakingCustomQuestionScreen');
const packsLib=require('../lib/speakingPacks');

const nav={replace:jest.fn(),goBack:jest.fn()};
let root:any;
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
// The packs module keeps what it loaded, like the app, so these tests run in order on one store.
beforeEach(()=>{jest.clearAllMocks()});
afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined});
const flush=async()=>{for(let i=0;i<8;i++)await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))})};
async function mount(){
 await renderer.act(async()=>{root=renderer.create(<SpeakingCustomQuestionScreen navigation={nav as any} route={{key:'c',name:'SpeakingCustomQuestion'} as any}/>)});await flush();
}
const by=(label:string)=>root.root.findAll((n:any)=>n.props.accessibilityLabel===label&&(n.props.onPress||n.props.onChangeText))[0];
async function press(label:string){const b=by(label);expect(b).toBeDefined();expect(b.props.onPress).toBeDefined();await renderer.act(async()=>{b.props.onPress()});await flush();}
async function type(label:string,v:string){await renderer.act(async()=>{by(label).props.onChangeText(v)});}
const Q='우리 팀에서 가장 어려웠던 갈등을\n어떻게 풀었는지 말해 주세요.';

test('starts the session with the typed question as is, on the chosen topic, without asking the AI',async()=>{
 await mount();
 expect(by('이 질문으로 말하기')).toBeUndefined();
 await type('받고 싶은 질문',Q);
 await press('일본어 말하기');
 await press('이 질문으로 말하기');
 expect(nav.replace).toHaveBeenCalledWith('SpeakingSession',{topicId:'japanese',question:'우리 팀에서 가장 어려웠던 갈등을 어떻게 풀었는지 말해 주세요.'});
 expect(askSpeakingQuestion).not.toHaveBeenCalled();
 expect(mockKv.size).toBe(0);
 expect(by('받고 싶은 질문').props.maxLength).toBe(200);
});
test('+ 새 묶음 saves the question in a new pack of my questions and starts on that pack',async()=>{
 await mount();
 await type('받고 싶은 질문',Q);
 await press('새 묶음');
 expect(by('이 질문으로 말하기')).toBeUndefined(); // needs a name first
 await type('새 묶음 이름','내 면접');await press('영어로 답해요');
 await press('이 질문으로 말하기');
 const saved=JSON.parse(mockKv.get('speaking.packs.v1')!);
 expect(saved).toHaveLength(1);expect(saved[0]).toMatchObject({name:'내 면접',language:'en',questions:['우리 팀에서 가장 어려웠던 갈등을 어떻게 풀었는지 말해 주세요.']});
 expect(nav.replace).toHaveBeenCalledWith('SpeakingSession',{topicId:saved[0].id,question:saved[0].questions[0]});
 expect(saved[0].id.startsWith('pack-en-')).toBe(true);
});
test('picking an existing pack adds the question to it once',async()=>{
 const made=await packsLib.addSpeakingPack({name:'면접 묶음',language:'ko',text:'자기소개를 해 주세요'});const id=made.pack.id;
 await mount();
 await type('받고 싶은 질문','자기소개를  해 주세요');
 await press('면접 묶음');await press('이 질문으로 말하기');
 expect(JSON.parse(mockKv.get('speaking.packs.v1')!).find((p:any)=>p.id===id).questions).toEqual(['자기소개를 해 주세요']);
 expect(nav.replace).toHaveBeenLastCalledWith('SpeakingSession',{topicId:id,question:'자기소개를 해 주세요'});
 await type('받고 싶은 질문','가장 힘들었던 일은요');await press('이 질문으로 말하기');
 expect(JSON.parse(mockKv.get('speaking.packs.v1')!).find((p:any)=>p.id===id).questions).toEqual(['자기소개를 해 주세요','가장 힘들었던 일은요']);
});
