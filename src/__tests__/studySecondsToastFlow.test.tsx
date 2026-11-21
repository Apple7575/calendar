import React from 'react';
import {Rating} from 'ts-fsrs';
import {addDeck,emptyData,planStudy,routineDay,getDay} from '../lib/routineModel';
import {connectGradeSwitch} from '../lib/wordGrade';
import {RoutineStudySessionScreen} from '../features/routine/StudyScreens';
let mockData:any,mockSaved:any,mockAccount='a',mockDay='',mockFocused=true,mockRating:any,mockTree:any;
let mockPending:Array<{resolve:()=>void;reject:(e:Error)=>void;before:any;next:any}>=[];
const mockReward=jest.fn((..._args:any[])=> 'shown'),mockShow=jest.fn((..._args:any[])=>true),mockCelebrate=jest.fn(),mockListeners=new Set<(s:string)=>void>();
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('react-native',()=>({View:'View',Text:'Text',Switch:'Switch',Alert:{alert:jest.fn()},Platform:{OS:'ios'},AppState:{currentState:'active',addEventListener:(_s:string,fn:any)=>{mockListeners.add(fn);return {remove:()=>mockListeners.delete(fn)}}}}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused,useNavigation:()=>({})}));
jest.mock('expo-crypto',()=>({}));jest.mock('expo-document-picker',()=>({}));jest.mock('expo-file-system',()=>({File:class{}}));
jest.mock('../lib/vocab',()=>({}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{}})}));
jest.mock('../features/routine/StudySettingsScreens',()=>({}));jest.mock('../features/routine/StudyHomeScreen',()=>({}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({accountId:mockAccount,data:mockData,ready:true,dayKey:mockDay,readSaved:()=>mockSaved,update:jest.fn(),updateNow:(fn:any)=>{
 const before=mockData,next=fn(mockData);mockData=next;return new Promise<void>((resolve,reject)=>mockPending.push({resolve,reject,before,next}));
}})}));
jest.mock('../features/routine/NudgeToast',()=>({useToastSource:()=>({capture:(day:string)=>({day}),reward:mockReward})}));
jest.mock('../features/routine/ExperienceFeedbackProvider',()=>({useExperienceFeedback:()=>({show:mockShow,dismiss:jest.fn(),active:false})}));
jest.mock('../features/routine/Celebration',()=>({celebrate:(r:any)=>mockCelebrate(r)}));
jest.mock('../lib/haptics',()=>({tapSuccess:jest.fn()}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:jest.fn()}));
jest.mock('../features/routine/ui',()=>{const R=require('react');const Box=({children}:any)=>R.createElement('View',null,children);return {Page:({children,footer}:any)=>R.createElement('View',null,children,footer),Copy:Box,CardView:Box,Action:Box,Link:Box,Mascot:Box,Progress:Box,u:{}}});
jest.mock('../features/routine/StudyRatingBar',()=>({StudyRatingBar:(p:any)=>{mockRating=p;return null}}));
let mockCardWord='',mockCardDetails:string[]|undefined;
jest.mock('../features/routine/StudyCard',()=>({StudyCard:(p:any)=>{mockCardWord=p.word.front;mockCardDetails=p.details;return null}}));
jest.mock('../features/routine/AccountConnection',()=>({AccountConnection:()=>null}));
jest.mock('../features/routine/AdditionalStudyChooser',()=>({AdditionalStudyChooser:()=>null}));
jest.mock('../features/routine/AdditionalCompletionCard',()=>({AdditionalCompletionCard:()=>null}));
jest.mock('../features/routine/WordRewardProgress',()=>({WordRewardProgress:()=>null}));
const renderer=require('react-test-renderer'),time=new Date('2026-11-12T09:00:00+09:00');
const props:any={navigation:{setParams:jest.fn(),goBack:jest.fn()},route:{params:{level:'full'}}};
const screen=()=>React.createElement(RoutineStudySessionScreen,props);
async function mount(count=12){mockData=addDeck(emptyData(),'d',Array.from({length:count},(_,i)=>({front:`w${i}`,back:'뜻'})),'d',time);mockData.newLimit=count;mockData=planStudy(mockData,mockDay);mockSaved=mockData;await renderer.act(async()=>{mockTree=renderer.create(screen())})}
// 11/14: the next card shows first and scoring runs one frame later, so each press lets that frame pass.
async function press(grade=Rating.Easy){await renderer.act(async()=>{mockRating.onAnswer(grade);jest.advanceTimersByTime(40)})}
async function redraw(){await renderer.act(async()=>mockTree.update(screen()))}
async function ack(fail=false){const pending=mockPending.shift()!;await renderer.act(async()=>{if(fail){mockData=pending.before;pending.reject(Error('disk'))}else{mockSaved=pending.next;pending.resolve()}});await redraw()}
beforeEach(()=>{jest.useFakeTimers();jest.setSystemTime(time);connectGradeSwitch(()=>true);mockAccount='a';mockDay=routineDay(time);mockFocused=true;mockPending=[];mockReward.mockClear();mockShow.mockReset().mockReturnValue(true);mockCelebrate.mockClear();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{await renderer.act(async()=>mockTree?.unmount());mockListeners.clear();jest.useRealTimers()});

test('actual leaf waits for saved acknowledgement, uses actual +1 and rejects double click',async()=>{
 await mount();const answer=mockRating.onAnswer;await renderer.act(async()=>{answer(Rating.Good);answer(Rating.Good);jest.advanceTimersByTime(40)});expect(mockPending).toHaveLength(1);expect(mockReward).not.toHaveBeenCalled();await ack();
 expect(mockReward).toHaveBeenCalledTimes(1);expect(mockReward.mock.calls[0][1]).toMatchObject({text:'+1초 적립',savedDeltaSeconds:1,coveredByExistingFeedback:false});
});
test.each([Rating.Again,Rating.Hard])('actual zero reward %s has no toast',async grade=>{await mount();await press(grade);await ack();expect(mockReward).not.toHaveBeenCalled()});
test('off switch remains zero despite the selected grade',async()=>{await mount();connectGradeSwitch(()=>false);await press();await ack();expect(mockReward).not.toHaveBeenCalled()});
test('failed save has no success and retry can show the newly saved receipt once',async()=>{await mount();await press();await ack(true);expect(mockReward).not.toHaveBeenCalled();await press();await ack();expect(mockReward).toHaveBeenCalledTimes(1)});
test('failed save while blurred releases the same-card retry lock without stale error/toast',async()=>{await mount();await press();mockFocused=false;await redraw();await ack(true);mockFocused=true;await redraw();await press();expect(mockPending).toHaveLength(1);await ack();expect(mockReward).toHaveBeenCalledTimes(1)});
test.each(['focus','account','day','background'] as const)('late saved ack after %s generation change never displays',async change=>{
 await mount();await press();
 if(change==='focus'){mockFocused=false;await redraw();mockFocused=true;await redraw()}
 if(change==='account'){mockAccount='b';await redraw();mockAccount='a';await redraw()}
 if(change==='day'){mockDay='2026-11-13';await redraw()}
 if(change==='background'){await renderer.act(async()=>{mockListeners.forEach(fn=>fn('background'));mockListeners.forEach(fn=>fn('active'))})}
 await ack();expect(mockReward).not.toHaveBeenCalled();expect(mockShow).not.toHaveBeenCalled();expect(mockCelebrate).not.toHaveBeenCalled();
});
test('wordStep puts actual seconds in the title and never fabricates covered acknowledgement',async()=>{
 await mount(12);for(let i=0;i<10;i++){await press();await ack()}
 expect(getDay(mockSaved,mockDay).paid.words).toBe(5);expect(mockCelebrate).toHaveBeenCalledTimes(1);
 expect(mockCelebrate.mock.calls[0][0]).toMatchObject({kind:'wordStep',minutes:5,title:expect.stringContaining('+2초 적립')});
 expect(mockReward).toHaveBeenCalledTimes(9);expect(mockReward.mock.calls.some((c:any)=>c[1].coveredByExistingFeedback)).toBe(false);
});
test.each([true,false])('completion detail displays actual seconds and only accepted=%s is covered',async accepted=>{
 await mount(1);mockShow.mockReturnValue(accepted);await press();await ack();
 expect(mockShow).toHaveBeenCalledTimes(1);expect(mockShow.mock.calls[0][0].detail).toContain('+2초 적립');
 expect(mockReward.mock.calls[0][1]).toMatchObject({savedDeltaSeconds:2,coveredByExistingFeedback:accepted});expect(mockCelebrate).not.toHaveBeenCalled();
});

// 11/14 대표님: "누르자마자 다음 카드" — 다음 카드가 먼저 뜨고, 채점 계산은 한 프레임 뒤에 돈다.
test('the next card is on screen before the scoring runs',async()=>{
 await mount();const first=mockCardWord;
 await renderer.act(async()=>{mockRating.onAnswer(Rating.Good)});
 expect(mockPending).toHaveLength(0);expect(mockCardWord).not.toBe(first);
 await renderer.act(async()=>{jest.advanceTimersByTime(40)});
 expect(mockPending).toHaveLength(1);expect(mockCardWord).not.toBe(first);
 await ack();expect(mockCardWord).not.toBe(first);
});
test('the last card scores at once, since its answer may bring it back or end the session',async()=>{
 await mount(1);
 await renderer.act(async()=>{mockRating.onAnswer(Rating.Again)});
 expect(mockPending).toHaveLength(1);
});

// 11/19 디자인 기준(B2): 맨 위 줄에서 뺀 정보. 장 수·보상은 채점 버튼 위 칩, 응답·다음 구간·오늘 합계는 카드 ⋯ → 자세히.
test('B2: the floating pill shows cards and the next +5분 step; 자세히 keeps responses, next step and today total',async()=>{
 await mount(12);
 expect(mockRating.pill).toMatch(/^0\/12장 · \+5분까지 \d+장$/);
 expect(mockCardDetails).toEqual(expect.arrayContaining(['0/12장 완료','응답 0회','오늘 단어 적립 합계 0분']));
 expect(mockCardDetails!.some(line=>line.startsWith('이번 구간 '))).toBe(true);expect(mockCardDetails!.some(line=>line.startsWith('다음 구간은 '))).toBe(true);
 const before=Number(/(\d+)장$/.exec(mockRating.pill)![1]);
 await press();await ack();
 expect(mockRating.pill).toBe(`1/12장 · +5분까지 ${before-1}장`);expect(mockCardDetails).toContain('응답 1회');
});
