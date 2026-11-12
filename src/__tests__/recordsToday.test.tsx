import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:jest.fn()})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:{primary:'#487E48',border:'#ddd',textMuted:'#777'}})}));
let mockRoutine:any;
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
jest.mock('../features/routine/FriendAlbumScreen',()=>({AlbumRecordsCard:()=>null}));
jest.mock('../features/routine/DailyTimeline',()=>({DailyTimelineRow:()=>null}));
jest.mock('../features/routine/RecordScreens',()=>({RoutineCalendarScreen:()=>null}));
jest.mock('../features/routine/RecordsAnnualHeatmap',()=>({RecordsAnnualHeatmap:()=>null}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 return {Copy:({children}:any)=>R.createElement(Text,null,children),CardView:({children}:any)=>R.createElement(View,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),LoadingState:({label}:any)=>R.createElement(Text,null,label),Icon:()=>null,Action:({label,onPress}:any)=>R.createElement(Pressable,{onPress},R.createElement(Text,null,label)),Link:({label,onPress}:any)=>R.createElement(Pressable,{onPress},R.createElement(Text,null,label))};
});
import {emptyData,withDay,routineDay} from '../lib/routineModel';
import {buildRecordsIndex} from '../lib/recordsReadModel';
import {RecordsPeriodPanel} from '../features/routine/RecordsPeriodPanel';
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockRoutine={data:emptyData(),dayKey:'2026-11-12',ready:true,error:null}});
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(<RecordsPeriodPanel period="today" index={buildRecordsIndex(mockRoutine.data)} onCalendar={()=>{}} onAlbum={()=>{}}/>)});return tree};
const text=(tree:any)=>tree.root.findAllByType(Text).map((n:any)=>n.props.children).flat(Infinity).join('');
const close=async(tree:any)=>{await renderer.act(async()=>tree.unmount())};

test('today uses the provider routine day only, excludes earlier/future records, and keeps stored data unchanged',async()=>{
 let data=withDay(emptyData(),'2026-11-11',d=>({...d,responses:800,studySeconds:900}));
 data=withDay(data,'2026-11-12',d=>({...d,responses:9,studySeconds:120}));
 data=withDay(data,'2026-11-13',d=>({...d,responses:700,studySeconds:800}));
 data={...data,handwritingReceipts:[{id:'old',day:'2026-11-11',units:999},{id:'today',day:'2026-11-12',units:150},{id:'future',day:'2026-11-13',units:888}] as any};
 mockRoutine.data=data;const before=JSON.stringify(data),tree=await mount(),copy=text(tree);
 expect(copy).toContain('오늘 · 2026-11-12');expect(copy).toContain('9회');expect(copy).toContain('150자');
 expect(copy).not.toContain('전체 기록');expect(copy).not.toContain('1,509회');expect(JSON.stringify(data)).toBe(before);await close(tree);
});

test('today focus follows local 04:00 across a UTC date boundary, without duplicate session or reward minutes',async()=>{
 const beforeFour=new Date(2026,10,13,3,59),atFour=new Date(2026,10,13,4,0);
 expect(routineDay(beforeFour)).toBe('2026-11-12');expect(routineDay(atFour)).toBe('2026-11-13');
 mockRoutine.data={...emptyData(),bookSessions:[{id:'s1',completedAt:beforeFour.toISOString(),seconds:120},{id:'s1',completedAt:beforeFour.toISOString(),seconds:900},{id:'s2',completedAt:atFour.toISOString(),seconds:600}]};
 let tree=await mount();expect(text(tree)).toContain('2분');expect(text(tree)).not.toContain('12분');await close(tree);
 mockRoutine.dayKey=routineDay(atFour);tree=await mount();expect(text(tree)).toContain('오늘 · 2026-11-13');expect(text(tree)).toContain('10분');await close(tree);
});

test('today distinguishes loaded empty data, loading, and unreadable data',async()=>{
 let tree=await mount();expect(text(tree)).toContain('오늘 남긴 학습 기록이 아직 없어요.');await close(tree);
 mockRoutine.ready=false;tree=await mount();expect(text(tree)).toContain('기록을 불러오고 있어요.');expect(text(tree)).not.toContain('오늘 남긴 학습 기록이 아직 없어요.');await close(tree);
 mockRoutine.ready=true;mockRoutine.error='fixture read failure';tree=await mount();expect(text(tree)).toContain('기록을 확인하지 못했어요.');expect(text(tree)).not.toContain('0회');await close(tree);
});

test('unknown response counts/time are not presented as an empty confirmed today',async()=>{
 mockRoutine.data={...emptyData(),days:{'2026-11-12':{responses:undefined,studySeconds:undefined}}};
 const tree=await mount(),copy=text(tree);expect(copy).toContain('응답 합계에서 제외했어요.');expect(copy).toContain('시간 합계에서 제외했어요.');
 expect(copy).not.toContain('오늘 남긴 학습 기록이 아직 없어요.');await close(tree);
});
