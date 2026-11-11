import React from 'react';
import {emptyData,emptyDay} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const DAY='2026-11-11';
let mockData=emptyData();
let mockNative:any=null;
const mockUpdate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:jest.fn()}),useIsFocused:()=>true}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockData,dayKey:'2026-11-11',native:mockNative,ready:true,update:mockUpdate})}));
jest.mock('../hooks/useDayData',()=>({useDayData:()=>({localEvents:[],loading:false})}));
jest.mock('../hooks/useGoogleEvents',()=>({useGoogleEvents:()=>({events:[]})}));
jest.mock('../lib/showcase',()=>({useShowcase:()=>false}));
jest.mock('../lib/featureSwitches',()=>({useFeatureSwitches:()=>({}),offRules:()=>[]}));
jest.mock('../features/routine/useRefresh',()=>({useRefresh:()=>({refreshing:false,onRefresh:jest.fn()})}));
jest.mock('../features/routine/PriorityUI',()=>({usePriorityVisuals:()=>({paper:'#fff',ink:'#000',muted:'#555',line:'#ccc',brandInk:'#060'})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{View}=require('react-native');return {Page:({children}:any)=>R.createElement(View,null,children),Icon:()=>null,NavCard:()=>null,Notice:()=>null,ProfileButton:()=>null};});
jest.mock('../features/routine/motion',()=>({MotionEnter:({children}:any)=>children}));
jest.mock('../features/routine/PriorityMissionCard',()=>({PriorityMissionCard:()=>null}));
jest.mock('../features/routine/HomeNowCard',()=>({HomeNowCard:()=>null}));
jest.mock('../features/routine/RewardUseToggle',()=>({RewardUseToggle:()=>null}));
jest.mock('../features/routine/HomeMetricSheet',()=>({HomeMetricSheet:()=>null}));
jest.mock('../features/routine/PersonalBestRow',()=>({PersonalBestRow:()=>null}));
const {PriorityHomeScreen}=require('../features/routine/PriorityHomeScreen');
const renderer=require('react-test-renderer');
beforeAll(()=>warmRender(()=>React.createElement(PriorityHomeScreen)),WARM_TIMEOUT);
beforeEach(()=>{mockData=emptyData();mockNative=null;mockUpdate.mockClear();});

test.each([0,35])('disconnected: shows today ledger +%i even when available is zero, without saving',async minutes=>{
 mockData.days[DAY]={...emptyDay(),paid:{morning:minutes,words:0,gym:0}};
 // A different day's earnings must never leak into today's figure.
 mockData.days['2026-11-10']={...emptyDay(),paid:{morning:100,words:0,gym:0}};
 const before=JSON.stringify(mockData);let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(PriorityHomeScreen));});
 expect(tree.root.findByProps({testID:'home-earned-today'}).props.children).toBe(`오늘 번 시간 +${minutes}분`);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='button'&&n.props.accessibilityLabel===`쓸 수 있는 시간 0분. 오늘 번 시간 +${minutes}분`).length).toBeGreaterThan(0);
 expect(mockUpdate).not.toHaveBeenCalled();expect(JSON.stringify(mockData)).toBe(before);
 await renderer.act(async()=>tree.unmount());
});

test('consumption changes availability but leaves earned time intact; rerenders from current ledger',async()=>{
 mockData.days[DAY]={...emptyDay(),paid:{morning:30,words:0,gym:0}};
 mockNative={supported:true,authorized:true,enabled:true,rewardMode:true,day:DAY,grantedMinutes:30,consumedMinutes:20,morningComplete:true};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(PriorityHomeScreen));});
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='쓸 수 있는 시간 10분. 오늘 번 시간 +30분').length).toBeGreaterThan(0);
 mockData={...mockData,days:{...mockData.days,[DAY]:{...mockData.days[DAY],paid:{morning:35,words:0,gym:0}}}};
 await renderer.act(async()=>tree.update(React.createElement(PriorityHomeScreen)));
 expect(tree.root.findByProps({testID:'home-earned-today'}).props.children).toBe('오늘 번 시간 +35분');
 expect(mockUpdate).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
