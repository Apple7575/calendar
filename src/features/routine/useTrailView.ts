import {createContext,useContext,useEffect} from 'react';
import {NavigationRouteContext} from '@react-navigation/native';
import {enterView} from '../../lib/trail';

// 내비게이션을 흉내 낸 테스트처럼 RouteContext가 없을 때 쓰는 빈 자리(ExperienceNativeModal과 같은 방식).
const noRoute=createContext<{name?:string}|undefined>(undefined);

/** 이 컴포넌트가 보이는 동안 "이상해요" 지금 화면에 name을 덧붙인다(#PKWHH). on=false면 붙이지 않는다. */
export function useTrailView(name:string|null|undefined,on=true){
 const route=useContext((NavigationRouteContext as React.Context<{name?:string}|undefined>|undefined)??noRoute),screen=route?.name??null;
 useEffect(()=>on&&name?enterView(name,screen):undefined,[name,on,screen]);
}
