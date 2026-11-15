// 떠 있는 글래스 탭 막대(11/15, 결정함 1-B): 탭 화면을 아래로 12px 넘게 내리면 막대가 고른 탭 아이콘 하나로 접히고,
// 위로 12px 올리거나 맨 위(또는 맨 아래)에 닿으면 다시 펼쳐진다. 규칙은 라디오 대본 컨트롤과 같은 scrollHideReducer를 쓴다.
// 탭 화면의 Page가 useTabBarScroll()의 onScroll을 부른다. 탭 밖(위로 쌓인 화면)에는 이 통로가 없어 아무것도 하지 않는다.
import {createContext,useContext,useMemo,useRef,useSyncExternalStore} from 'react';
import type {NativeScrollEvent,NativeSyntheticEvent} from 'react-native';
import {scrollHideReducer,type ScrollHideState} from '../features/routine/radio/radioPodcastModel';

export type TabBarScrollInput={y:number;dy:number;contentHeight:number;viewport:number};
export type TabBarScrollStore={collapsed:()=>boolean;step:(input:TabBarScrollInput)=>void;expand:()=>void;
 /** 떠 있는 막대가 차지하는 아래 높이(막대가 onLayout으로 알려 준다). */height:()=>number;setHeight:(h:number)=>void;subscribe:(fn:()=>void)=>()=>void};

export function createTabBarScrollStore():TabBarScrollStore{
 let state:ScrollHideState={hidden:false,acc:0},height=0;
 const listeners=new Set<()=>void>();
 const set=(next:ScrollHideState)=>{const changed=next.hidden!==state.hidden;state=next;if(changed)listeners.forEach(fn=>fn())};
 return {
  collapsed:()=>state.hidden,
  step:input=>set(scrollHideReducer(state,input)),
  expand:()=>set({hidden:false,acc:0}),
  height:()=>height,
  setHeight:h=>{const next=Math.round(h);if(next===height)return;height=next;listeners.forEach(fn=>fn())},
  subscribe:fn=>{listeners.add(fn);return()=>{listeners.delete(fn)}},
 };
}

export const TabBarScroll=createContext<TabBarScrollStore|null>(null);
const never=()=>()=>{},closed=()=>false,zero=()=>0;

/** 탭 막대가 접혀 있는지. 통로가 없으면 늘 펼침. */
export function useTabBarCollapsed(){
 const store=useContext(TabBarScroll);
 return useSyncExternalStore(store?.subscribe??never,store?.collapsed??closed,store?.collapsed??closed);
}

/** 탭 화면 아래에 비워 둘 높이(떠 있는 막대). 탭 밖이면 0. */
export function useTabBarInset(){
 const store=useContext(TabBarScroll);
 return useSyncExternalStore(store?.subscribe??never,store?.height??zero,store?.height??zero);
}

/** 탭 화면의 스크롤 뷰에 붙일 onScroll. 탭 밖이면 undefined. */
export function useTabBarScroll(){
 const store=useContext(TabBarScroll),last=useRef(0);
 return useMemo(()=>store?(event:NativeSyntheticEvent<NativeScrollEvent>)=>{
  const {contentOffset,contentSize,layoutMeasurement}=event.nativeEvent,y=contentOffset.y,dy=y-last.current;
  last.current=y;
  store.step({y,dy,contentHeight:contentSize.height,viewport:layoutMeasurement.height});
 }:undefined,[store]);
}
