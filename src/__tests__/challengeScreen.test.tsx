import React from 'react';
import {createNavigationContainerRef,NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ChallengeScreen} from '../features/challenge/ChallengeScreen';
import {fetchYouTubeTranscript} from '../lib/youtubeTranscript';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../hooks/useSession',()=>({useSession:()=>({session:{user:{id:'challenge-test'}},loading:false})}));
jest.mock('../features/challenge/ChallengeVideo',()=>({ChallengeVideo:()=>null}));
jest.mock('../features/challenge/challengeAudioFile',()=>({saveAudioFile:jest.fn(),deleteAudioFile:jest.fn()}));
jest.mock('../features/challenge/useChallengeAudio',()=>({useChallengeAudio:()=>({phase:'idle',stopPlayback:async()=>{}})}));
jest.mock('../lib/youtubeTranscript',()=>({...jest.requireActual('../lib/youtubeTranscript'),fetchYouTubeTranscript:jest.fn()}));
jest.mock('../features/routine/ui',()=>{
 const {Pressable,Text,TextInput,View}=require('react-native');
 const Button=({label,...props}:{label:string})=><Pressable {...props} accessibilityLabel={label}><Text>{label}</Text></Pressable>;
 return {Action:Button,Link:Button,Field:({label,...props}:{label:string})=><TextInput {...props} accessibilityLabel={label}/>,
  CardView:View,Copy:Text,Notice:Text,Page:({title,right,children}:any)=><View><Text>{title}</Text>{right}{children}</View>};
});

const renderer=require('react-test-renderer');
const TestTabs=createBottomTabNavigator<{Today:undefined;Challenge:undefined}>();
const navigation=createNavigationContainerRef<{Today:undefined;Challenge:undefined}>();
const Today=()=>null;
let tree:any;
const find=(label:string,handler:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&n.props[handler])[0];
async function press(label:string){await renderer.act(async()=>{find(label,'onPress').props.onPress()})}
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(async()=>{
 await AsyncStorage.clear();
 await renderer.act(async()=>{tree=renderer.create(<NavigationContainer ref={navigation}>
  <TestTabs.Navigator tabBar={()=>null} screenOptions={{headerShown:false}}>
   <TestTabs.Screen name="Today" component={Today}/>
   <TestTabs.Screen name="Challenge" component={ChallengeScreen}/>
  </TestTabs.Navigator>
 </NavigationContainer>)});
 await renderer.act(async()=>navigation.navigate('Challenge'));
});
afterEach(async()=>{await renderer.act(async()=>tree.unmount())});

test('B library separates presentation and impression cards and opens Song Kang-ho with the verified clip',async()=>{
 expect(find('미미미누 · 대학생 마케팅 PT','onPress')).toBeTruthy();
 expect(find('송강호 · 살인의 추억','onPress')).toBeUndefined();
 await press('성대모사');
 expect(find('미미미누 · 대학생 마케팅 PT','onPress')).toBeUndefined();
 await press('송강호 · 살인의 추억');
 expect(JSON.stringify(tree.toJSON())).toContain('밥은 먹고 다니냐?');
 expect(find('앱에서 원본 영상 보기','onPress')).toBeTruthy();
});

test('presentation saves the user transcript, steps in order, and can restart from the hidden-script view',async()=>{
 await press('미미미누 · 대학생 마케팅 PT');
 await press('대본 편집');
 const field=find('연습할 대본 붙여 넣기','onChangeText');
 await renderer.act(async()=>field.props.onChangeText('첫 문장. 둘째 문장.\n셋째 문장'));
 await press('대본 저장');
 await press('다음 문장');
 expect(JSON.stringify(tree.toJSON())).toContain('2 / 3 문장');
 await press('전체 대본 보기');
 expect(JSON.stringify(tree.toJSON())).toContain('3. 셋째 문장');
 await press('기억에서 말하기');
 await press('다음 문장');
 await press('처음부터');
 expect(JSON.stringify(tree.toJSON())).toContain('1 / 3 문장');
 expect(JSON.stringify(tree.toJSON())).toContain('기억나는 문장을 말해 보세요.');
 await press('목록');
 await press('미미미누 · 대학생 마케팅 PT');
 expect(JSON.stringify(tree.toJSON())).toContain('첫 문장');
});

test('public source captions go into the editor and are stored only after saving',async()=>{
 (fetchYouTubeTranscript as jest.Mock).mockResolvedValueOnce({ok:true,text:'실제 자막 첫 줄. 실제 자막 두 번째 줄.'});
 await press('미미미누 · 대학생 마케팅 PT');
 await press('대본 편집');
 await press('영상 자막 가져오기');
 expect(fetchYouTubeTranscript).toHaveBeenCalledWith('https://www.youtube.com/shorts/nQyFNOtDvCQ');
 expect(await AsyncStorage.getItem('challenge.practice.v1:challenge-test:marketing')).toBeNull();
 await press('대본 저장');
 expect(JSON.stringify(tree.toJSON())).toContain('1 / 2 문장');
});

test('a saved custom imitation opens as a multi-sentence practice card',async()=>{
 await press('성대모사');
 await press('내 성대모사 추가');
 await renderer.act(async()=>find('장면 이름','onChangeText').props.onChangeText('나의 장면'));
 await renderer.act(async()=>find('연습할 장면 대본','onChangeText').props.onChangeText('먼저 갈게요. 내일 봐요.'));
 await press('내 성대모사에 저장');
 await press('나의 장면');
 expect(JSON.stringify(tree.toJSON())).toContain('1 / 2 문장');
 await press('다음 문장');
 expect(JSON.stringify(tree.toJSON())).toContain('내일 봐요.');
});

test('system back returns from a practice or add screen to its own list',async()=>{
 await press('미미미누 · 대학생 마케팅 PT');
 expect(navigation.getCurrentRoute()?.name).toBe('ChallengePractice');
 await renderer.act(async()=>navigation.goBack());
 expect(navigation.getCurrentRoute()?.name).toBe('ChallengeLibrary');
 await press('성대모사');
 await press('송강호 · 살인의 추억');
 await renderer.act(async()=>navigation.goBack());
 expect(navigation.getCurrentRoute()?.name).toBe('ChallengeLibrary');
 expect(find('송강호 · 살인의 추억','onPress')).toBeTruthy();
 await press('내 성대모사 추가');
 expect(navigation.getCurrentRoute()?.name).toBe('ChallengeAddImitation');
 await renderer.act(async()=>navigation.goBack());
 expect(navigation.getCurrentRoute()?.name).toBe('ChallengeLibrary');
 expect(find('송강호 · 살인의 추억','onPress')).toBeTruthy();
});
