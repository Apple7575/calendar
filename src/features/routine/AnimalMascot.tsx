import {animalDisplayFit} from './animalPresentation';
import {resolveFriend} from './animalCast';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {MascotAutoMoves,MascotVisible} from './mascotVisibility';
import {IDLE_MOTION,hasIdleMotion,idleAction,idleDelay,idleMotionOff,idleSpeed} from '../../lib/idleMotion';
import {AppState,Pressable,Text,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useReducedMotion} from './motion';
import {BoriAnimation} from './BoriAnimation';
import type {BoriStage,BoriState,MascotMood} from './boriAssets';
import {animalCharacters,animalClip,hasAnimalAction,loadAnimalClip,AnimalActionId,AnimalCharacterId} from './animalAssets';
import {animalActionForMood,legacyAnimalActions} from './animalScene';
import {useFriendCast,type FriendScene} from '../../lib/animalPreference';
import {tapLight} from '../../lib/haptics';
import {useOptionalRoutine} from './RoutineProvider';
import {boriStageRank} from '../../lib/boriGrowth';

/** Existing screen API retained; animal identity is independent of recorded growth. */
export type BoriMascotProps={size?:number;happy?:boolean;mood?:MascotMood;state?:BoriState;stage?:BoriStage;frame?:number;action?:AnimalActionId;character?:AnimalCharacterId;
 /** Scene whose friend to show (settings › 장면별 친구). Without it C01-C04 name their scene and no character means the home friend. */
 scene?:FriendScene;staticPose?:boolean;interactive?:boolean;
 /** false면 탭 화면에서도 저절로 움직이지 않는다(BL-132). 여러 마리를 늘어놓는 고르기 칸용. */
 autoMove?:boolean};
export function BoriMascot({size=85,happy=false,mood,state,frame,action,character,scene,staticPose=false,interactive=true,autoMove=true}:BoriMascotProps){
 const cast=useFriendCast(),reduced=useReducedMotion(),focused=useIsFocused();
 const routine=useOptionalRoutine(),growth=routine?.data.boriStage??'sprout',previousGrowth=useRef(growth);
 const [foreground,setForeground]=useState(AppState.currentState==='active'),[transient,setTransient]=useState<AnimalActionId|null>(null),[completed,setCompleted]=useState(''),[failed,setFailed]=useState(''),[retry,setRetry]=useState(0),[idle,setIdle]=useState<{action:AnimalActionId;turn:number}|null>(null);
 const lastStart=useRef(Date.now()),nextTurn=useRef(0),visible=React.useContext(MascotVisible);
 const autoMovesAllowed=React.useContext(MascotAutoMoves);
 const requested=action??(state?legacyAnimalActions[state]:animalActionForMood(mood??(happy?'proud':undefined)));
 const id=resolveFriend({character,scene},requested,cast);
 const autoMoves=autoMovesAllowed&&hasIdleMotion(id)&&autoMove&&frame===undefined&&!staticPose&&!reduced&&visible&&focused&&foreground&&!idleMotionOff(routine?.data.bookTimer);
 const canReact=hasAnimalAction(id,'A06')||hasAnimalAction(id,'A02');
 useEffect(()=>{if(!action&&boriStageRank[growth]>boriStageRank[previousGrowth.current])setTransient(growth==='blooming'?'A48':'A47');previousGrowth.current=growth},[growth,action]);
 useEffect(()=>{setTransient(null);setIdle(null);lastStart.current=Date.now()},[requested,id]);
 useEffect(()=>{if(!autoMoves)setIdle(null)},[autoMoves]);
 useEffect(()=>{const listener=AppState.addEventListener('change',next=>setForeground(next==='active'));return()=>listener.remove()},[]);
 const celebration=/^A(2[4-9]|30)$/.test(requested);
 // Play the big celebration once, then stay alive with the manifest's idle loop.
 const settledAction=!animalClip(id,requested).loop&&completed===id+':'+requested+':'+retry;
 const resting=!transient&&!idle&&(requested==='A01'||settledAction);
 const current=transient??idle?.action??(settledAction?'A01':requested),shown=id,clip=animalClip(shown,current),source=loadAnimalClip(shown,current),key=shown+':'+current+':'+retry+(idle?':'+idle.turn:'');
 const still=frame??(staticPose||reduced?clip.poster_frame:undefined);
 // A held clip (the black cat at rest) is a picture, but it stays tappable: only `still` makes the friend a plain image.
 // While friends move by themselves every one rests on its first frame, the standing pose each motion starts from.
 const drawnFrame=still??(clip.hold_first_frame?clip.poster_frame:autoMoves&&current==='A01'?0:undefined);
 const active=visible&&focused&&foreground&&drawnFrame===undefined&&completed!==key&&failed!==key;
 const finish=useCallback(()=>{if(idle){setIdle(null);return;}setCompleted(key);if(transient)setTransient(null)},[key,transient,idle]);
 const fail=useCallback(()=>{if(idle){setIdle(null);return;}setFailed(key)},[key,idle]);
 const due=autoMoves&&resting&&failed!==key;
 useEffect(()=>{if(!due)return;const timer=setTimeout(()=>{lastStart.current=Date.now();const turn=nextTurn.current++;setIdle({action:idleAction(shown,turn),turn})},idleDelay(Date.now(),lastStart.current));return()=>clearTimeout(timer)},[due,retry,shown]);
 useEffect(()=>{if(!idle)return;const timer=setTimeout(()=>setIdle(null),IDLE_MOTION.stuckMs);return()=>clearTimeout(timer)},[idle]);
 const name=animalCharacters.find(c=>c.id===shown)!.name,spoken=idle?animalClip(shown,'A01'):clip,fit=animalDisplayFit(shown);
 return <Pressable pointerEvents={interactive?'auto':'none'} testID={'animal-'+shown+'-'+current} accessibilityRole={!interactive||celebration||still!==undefined||!canReact?'image':'button'}
  accessibilityLabel={name+' · '+spoken.name+(still!==undefined?' · 대표 정지 프레임':'')} accessibilityHint={celebration||still!==undefined||!canReact?undefined:'누르면 터치에 반응해요'}
  disabled={!interactive||celebration||still!==undefined||!focused||!foreground||!canReact} onPress={()=>{lastStart.current=Date.now();setIdle(null);setRetry(n=>n+1);if(failed===key)return;tapLight();setTransient(hasAnimalAction(id,'A06')?(transient==='A06'?'A07':'A06'):hasAnimalAction(id,'A02')?'A02':'A01')}}
  style={{width:size,height:size,overflow:'hidden'}}>
  <View pointerEvents="none" style={{width:'100%',height:'100%',transform:[{translateY:size*fit.moveDown},{translateX:size*fit.moveRight},{scale:fit.scale}]}}>
   {failed===key?<Text style={{textAlign:'center',padding:8,fontSize:12}}>친구를 불러오지 못했어요.</Text>:<BoriAnimation key={key} source={source} loop={clip.loop} active={active} stillFrame={drawnFrame} speed={idle?idleSpeed(clip.duration_seconds):1} onFinish={finish} onFailure={fail}/>}
  </View>
 </Pressable>;
}
