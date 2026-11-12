import React,{useEffect} from 'react';
import {View} from 'react-native';
import {loadFocusQuestions,takeFocusQuestion} from '../../lib/focusQuestions';
import {useNudgeToast} from './NudgeToast';
import {useOptionalRoutine} from './RoutineProvider';
import {Action} from './ui';

/** The question for a penalised finish outside the timer, which draws its own. Uses the day's shared count. */
export function useQuitQuestion(dayKey:string){
 useEffect(()=>{void loadFocusQuestions()},[]);
 return ()=>takeFocusQuestion('quit',dayKey);
}
/** Shown while a penalised finish waits for its second press and there is a question to ask. */
export function QuitAsk({question,onStay,go}:{question:string|null;onStay:()=>void;go?:{label:string;onPress:()=>void}}){
 const day=useOptionalRoutine()?.dayKey??'';
 useNudgeToast({day,text:question});
 if(!question&&!go)return null;
 return <View style={{gap:8,paddingVertical:8}}>{question?<Action label="계속 공부" onPress={onStay}/>:null}{go?<Action secondary label={go.label} onPress={go.onPress}/>:null}</View>;
}
