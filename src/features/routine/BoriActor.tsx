import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Image,Pressable,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useReducedMotion} from './motion';
import {actingAssets,actingScenes,ActingId} from './actingAssets';
import {BoriAnimation} from './BoriAnimation';
import {boriStatic,BoriStage} from './boriAssets';
import {useOptionalRoutine} from './RoutineProvider';
import {tapLight} from '../../lib/haptics';
import {boriStageRank} from '../../lib/boriGrowth';

export function BoriActor({scene='B01',size=220,stage:previewStage,onPress,staticPose=false,restScene}:{scene?:ActingId;size?:number;stage?:BoriStage;onPress?:()=>void;staticPose?:boolean;restScene?:ActingId}){
 const routine=useOptionalRoutine(),stage=previewStage??routine?.data.boriStage??'sprout',focused=useIsFocused(),reduced=useReducedMotion();
 const [foreground,setForeground]=useState(AppState.currentState==='active'),[touch,setTouch]=useState(false),[failed,setFailed]=useState(false),[replay,setReplay]=useState(0),[settled,setSettled]=useState(false);
 const previousStage=useRef(stage),[growth,setGrowth]=useState<ActingId|null>(null);
 useEffect(()=>{const l=AppState.addEventListener('change',s=>setForeground(s==='active'));return()=>l.remove()},[]);
 useEffect(()=>{setTouch(false);setFailed(false);setSettled(false)},[scene,stage]);
 useEffect(()=>{if(!previewStage&&boriStageRank[stage]>boriStageRank[previousStage.current]&&['B01','B44','B45'].includes(scene))setGrowth(stage==='blooming'?'B48':'B47');previousStage.current=stage;},[stage,scene,previewStage]);
 const id=growth??(touch?replay%3===0?'B07':'B06':settled&&restScene?restScene:scene),meta=actingScenes.find(s=>s.id===id)!;
 const finish=useCallback(()=>{setTouch(false);setSettled(true);setGrowth(null)},[]),fail=useCallback(()=>setFailed(true),[]);
 return <Pressable testID={`bori-actor-${scene}`} accessibilityRole="button" accessibilityLabel={`보리 · ${meta.label}`} accessibilityHint="누르면 보리가 반응해요" onPress={()=>{tapLight();if(onPress)onPress();else{setTouch(true);setReplay(n=>n+1)}}} style={{width:size,height:size*1.12}}><View pointerEvents="none" style={{width:'100%',height:'100%'}}>{failed?<Image source={boriStatic[stage]} style={{width:'100%',height:'100%'}} resizeMode="contain"/>:<BoriAnimation key={`${stage}-${id}-${replay}`} source={actingAssets[stage][id]} active={focused&&foreground&&!reduced&&!staticPose} stillFrame={reduced||staticPose?meta.poster:undefined} loop={meta.loop} onFinish={finish} onFailure={fail}/>}</View></Pressable>;
}
