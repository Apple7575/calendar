import React from 'react';
// 11/15 결정함 1-B: 떠 있는 글래스 탭 막대. 아래로 12px 넘게 내리면 고른 탭 아이콘 하나로 접히고, 위로 12px·맨 위에서 펼친다.
jest.mock('@expo/vector-icons',()=>({Ionicons:(props:any)=>require('react').createElement('icon',props)}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:({children,...p}:any)=><View {...p}>{children}</View>}});
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:47,bottom:34,left:0,right:0})}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:{}})}));
jest.mock('../features/routine/RadioCovers',()=>({RadioCover:()=>null}));
jest.mock('../features/routine/radio/MiniPlayer',()=>({miniLine:()=>'N2 이야기 · 2분 남음'}));
const mockRadio={status:'idle' as 'idle'|'playing'|'paused',index:0,loading:false};
jest.mock('../lib/longRadioPlayer',()=>({longRadioState:()=>mockRadio,longRadioClipFraction:()=>0,subscribeLongRadio:()=>()=>{},pauseLongRadio:jest.fn(async()=>{}),resumeLongRadio:jest.fn(async()=>{})}));
jest.mock('../features/routine/radio/radioSession',()=>({radioNowPlaying:()=>({program:{id:'p1',title:'벚꽃 이야기',sentences:[]},programName:'N2 이야기'})}));
jest.mock('../features/routine/radioPodcast',()=>({coverOf:(p:any)=>p.id}));
import {Text} from 'react-native';
import {GlassTabBar,glassBarBottom,GLASS_BAR} from '../navigation/GlassTabBar';
import {TabBarScroll,createTabBarScrollStore} from '../navigation/tabBarScroll';
const renderer=require('react-test-renderer');
const mount=async(el:React.ReactElement)=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;let t:any;await renderer.act(async()=>{t=renderer.create(el)});return t};

const base={contentHeight:3000,viewport:700};
describe('collapse rule',()=>{
 test('down more than 12px collapses, up more than 12px expands, top always expands',()=>{
  const s=createTabBarScrollStore();
  s.step({y:8,dy:8,...base});expect(s.collapsed()).toBe(false);
  s.step({y:20,dy:12,...base});expect(s.collapsed()).toBe(true);
  s.step({y:14,dy:-6,...base});expect(s.collapsed()).toBe(true);
  s.step({y:1,dy:-13,...base});expect(s.collapsed()).toBe(false);
  s.step({y:40,dy:39,...base});expect(s.collapsed()).toBe(true);
  s.step({y:0,dy:-40,...base});expect(s.collapsed()).toBe(false);
 });
 test('a short page never collapses; expand() resets; listeners only hear real changes',()=>{
  const s=createTabBarScrollStore(),fn=jest.fn();s.subscribe(fn);
  s.step({y:50,dy:50,contentHeight:600,viewport:700});expect(s.collapsed()).toBe(false);expect(fn).not.toHaveBeenCalled();
  s.step({y:50,dy:50,...base});expect(fn).toHaveBeenCalledTimes(1);
  s.step({y:90,dy:40,...base});expect(fn).toHaveBeenCalledTimes(1);
  s.expand();expect(s.collapsed()).toBe(false);expect(fn).toHaveBeenCalledTimes(2);
 });
 test('the bar height is kept for pages to pad under (rounded, only real changes notify)',()=>{
  const s=createTabBarScrollStore(),fn=jest.fn();s.subscribe(fn);
  expect(s.height()).toBe(0);
  s.setHeight(95.6);s.setHeight(96);
  expect(s.height()).toBe(96);expect(fn).toHaveBeenCalledTimes(1);
 });
});

const items={Today:{label:'오늘',icon:'sunny-outline',active:'sunny'},Study:{label:'학습',icon:'layers-outline',active:'layers'},GoalTab:{label:'목표',icon:'flag-outline',active:'flag'},Learn:{label:'비디오',icon:'play-circle-outline',active:'play-circle'},Records:{label:'기록',icon:'journal-outline',active:'journal'}} as const;
const state:any={index:1,routes:Object.keys(items).map(name=>({key:name+'-k',name}))};
const tint=(route:string,selected:boolean)=>selected?(route==='Learn'?'red':'lime'):GLASS_BAR.idle;
const bar=(store:any,extra:any={})=><TabBarScroll.Provider value={store}><GlassTabBar state={state} navigation={{navigate:jest.fn(),...extra.navigation} as any} items={items as any} tint={tint} onPressTab={extra.onPressTab??jest.fn()} onLongPressTab={jest.fn()} onLayout={jest.fn()}/></TabBarScroll.Provider>;
const flat=(st:any)=>Object.assign({},...[typeof st==='function'?st({pressed:false}):st].flat(5).filter(Boolean));

test('five tabs with labels, roles and the selected pill; floats above the home indicator',async()=>{
 mockRadio.status='idle';
 const onPressTab=jest.fn(),t=await mount(bar(createTabBarScrollStore(),{onPressTab}));
 const tabs=t.root.findAll((n:any)=>n.props.accessibilityRole==='tab'&&n.props.onPress);
 expect(tabs.map((n:any)=>n.props.accessibilityLabel)).toEqual(['오늘','학습','목표','비디오','기록']);
 expect(tabs[1].props.accessibilityState).toEqual({selected:true});
 expect(flat(tabs[1].props.style).backgroundColor).toBe(GLASS_BAR.pillFill);
 expect(flat(tabs[0].props.style).backgroundColor).toBeUndefined();
 expect(t.root.findByProps({testID:'tab-Study'})).toBeTruthy();
 await renderer.act(async()=>{tabs[3].props.onPress()});
 expect(onPressTab).toHaveBeenCalledWith(3);
 const dock=t.root.findByProps({testID:'glass-tabbar'});
 expect(flat(dock.props.style).position).toBe('absolute');
 expect(flat(dock.props.style).paddingBottom).toBe(glassBarBottom(34));
 expect(t.root.findAllByProps({testID:'tabbar-radio-mini'})).toHaveLength(0);
});

test('collapsed: only the selected icon is reachable; tapping it expands and scrolls to top; radio mini opens the player',async()=>{
 mockRadio.status='playing';
 const store=createTabBarScrollStore(),onPressTab=jest.fn(),navigate=jest.fn();
 const t=await mount(bar(store,{onPressTab,navigation:{navigate}}));
 expect(t.root.findAllByProps({testID:'tabbar-radio-mini'}).length).toBeGreaterThan(0);
 await renderer.act(async()=>{store.step({y:60,dy:60,...base})});
 expect(store.collapsed()).toBe(true);
 const row=t.root.find((n:any)=>n.props.accessibilityRole==='tablist');
 expect(row.props.pointerEvents).toBe('none');
 const texts=t.root.findAllByType(Text).map((n:any)=>n.props.children).flat().join('|');
 expect(texts).toContain('벚꽃 이야기');
 await renderer.act(async()=>{t.root.find((n:any)=>n.props.accessibilityLabel==='전체 플레이어 열기'&&n.props.onPress).props.onPress()});
 expect(navigate).toHaveBeenCalledWith('LongRadio');
 const expand=t.root.find((n:any)=>n.props.testID==='tabbar-expand'&&n.props.onPress);
 await renderer.act(async()=>{expand.props.onPress()});
 expect(store.collapsed()).toBe(false);
 expect(onPressTab).toHaveBeenCalledWith(1);
});

test('the tab screens leave the floating bar height under the page and report scrolls',()=>{
 const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/ui.tsx'),'utf8') as string;
 expect(src).toContain('tabPad=useTabBarInset(),tabScroll=useTabBarScroll()');
 expect(src).toContain('tabScroll?.(event)');
 expect(src).toMatch(/tabPad\?\{paddingBottom:.*\+tabPad\}:null/);
});
