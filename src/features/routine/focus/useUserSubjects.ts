import {useEffect,useMemo,useState} from 'react';
import {focusSubject,habitOrderPolicy} from '../../../lib/habitOrder';
import {focusSubjectList,type UserSubject} from '../../../lib/focusSubjects';
import {loadUserSubjects,subscribeUserSubjects,userSubjects} from '../../../lib/focusSubjectsStore';
import {useRoutine} from '../RoutineProvider';

/** 이 기기에 저장한 내 과목(숨긴 것 포함). 읽기 실패는 빈 목록으로 보이고 저장된 값은 덮어쓰지 않는다. */
export function useUserSubjects():UserSubject[]{
 const [list,setList]=useState<UserSubject[]>(userSubjects());
 useEffect(()=>{const off=subscribeUserSubjects(setList);void loadUserSubjects().then(setList,()=>{});return off;},[]);
 return list;
}
/** 고를 수 있는 과목(기본 → 내 과목 → 하루 순서 과목 → 진행 중 과목). */
export function useFocusSubjects(current?:string){
 const {data}=useRoutine(),mine=useUserSubjects();
 const subjects=useMemo(()=>focusSubjectList({userSubjects:mine,habitSubjects:habitOrderPolicy(data).sequence.map(focusSubject).filter((s):s is string=>!!s),current}),[mine,data.habitOrderPolicy,current]);
 return {subjects,mine};
}
