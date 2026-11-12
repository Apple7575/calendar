import React,{createContext,useContext,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Modal as NativeModal,Platform,type ModalProps} from 'react-native';
import {NavigationContainerRefContext,NavigationContext,NavigationRouteContext} from '@react-navigation/native';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {ExperienceFeedbackContext} from './ExperienceFeedbackContext';
import {MascotAutoMoves,MascotVisible} from './mascotVisibility';
import {PageScroll} from './ui';
import {RoutineContext} from './RoutineProvider';

type Kind='legacy'|'feedback';
type ModalRef=React.ForwardedRef<React.ElementRef<typeof NativeModal>>;
type Input={kind:Kind;scope:string;props:ModalProps;ref:ModalRef;mascot:boolean;onUnpresentedClose?:()=>void};
type Entry=Input&{id:symbol;ordinal:number;owned:boolean;inFlight:boolean;closing:boolean;epoch:number;shownEpoch:number;callbacks:boolean};
const supported=()=>Platform.OS==='ios'||Platform.OS==='web';

/** Root owns the native instance even when its conditional JS caller goes away. No timer acknowledges dismissal. */
class NativeModalStore{
 entries=new Map<symbol,Entry>();activeKind:Kind|undefined;
 private revision=0;private ordinal=0;private listeners=new Set<()=>void>();
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn)}};
 snapshot=()=>this.revision;
 get busy(){return [...this.entries.values()].some(e=>e.props.visible!==false||e.inFlight||e.closing)}
 busySnapshot=()=>this.busy;
 private changed(){
  const pending=[...this.entries.values()].filter(e=>e.props.visible!==false||e.inFlight||e.closing);
  if(!pending.some(e=>e.kind===this.activeKind))this.activeKind=pending[0]?.kind;
  this.revision++;this.listeners.forEach(fn=>fn());
 }
 put=(id:symbol,input:Input)=>{
  const previous=this.entries.get(id);
  if(previous){if(previous.props.visible!==false&&input.props.visible===false&&previous.inFlight)previous.closing=true;Object.assign(previous,input,{owned:true});}
  else this.entries.set(id,{...input,id,ordinal:++this.ordinal,owned:true,inFlight:false,closing:false,epoch:0,shownEpoch:-1,callbacks:true});
  this.changed();
  // No native visible commit ever happened: cancel the request, without pretending a native dismissal occurred.
  if(input.kind==='feedback'&&input.props.visible===false&&!this.entries.get(id)?.inFlight)input.onUnpresentedClose?.();
 };
 detach=(id:symbol)=>{
  const entry=this.entries.get(id);if(!entry)return;
  if(entry.inFlight){entry.owned=false;entry.closing=true;entry.props={...entry.props,visible:false};}else this.entries.delete(id);
  this.changed();
 };
 changeScope=(scope:string)=>{
  let changed=false;
  for(const entry of this.entries.values())if(entry.scope!==scope){
   entry.callbacks=false;changed=true;
   if(entry.inFlight){entry.owned=false;entry.closing=true;entry.props={...entry.props,visible:false};}else this.entries.delete(entry.id);
  }
  if(changed)this.changed();
 };
 visible=(entry:Entry)=>entry.props.visible!==false&&!entry.closing&&entry.kind===this.activeKind;
 committed=(id:symbol)=>{const e=this.entries.get(id);if(e&&!e.inFlight&&this.visible(e)){e.inFlight=true;e.epoch++;this.changed()}};
 shown=(id:symbol,epoch:number,event:Parameters<NonNullable<ModalProps['onShow']>>[0])=>{
  const e=this.entries.get(id);if(!e||!e.inFlight||e.epoch!==epoch||e.shownEpoch===epoch)return;
  e.shownEpoch=epoch;if(e.callbacks)e.props.onShow?.(event);
 };
 dismissed=(id:symbol,epoch:number)=>{
  const e=this.entries.get(id);if(!e||!e.inFlight||e.epoch!==epoch)return;
  e.inFlight=false;e.closing=false;const callback=e.callbacks?e.props.onDismiss:undefined;
  if(!e.owned)this.entries.delete(id);this.changed();callback?.();
 };
}
const Host=createContext<{store:NativeModalStore;scope:string}|null>(null);
export const useExperienceNativeModalHost=()=>useContext(Host)!==null;
const nothing=()=>()=>{};const noBusy=()=>false;
export function useNativeModalOccupancy(){
 const host=useContext(Host);const busy=useSyncExternalStore(host?.store.subscribe??nothing,host?.store.busySnapshot??noBusy,noBusy);
 return {busy};
}
export function ExperienceNativeModalHost({scope,children}:{scope:string;children:React.ReactNode}){
 const [store]=useState(()=>new NativeModalStore());useSyncExternalStore(store.subscribe,store.snapshot,store.snapshot);
 useLayoutEffect(()=>store.changeScope(scope),[store,scope]);
 const value=useMemo(()=>({store,scope}),[store,scope]);
 return <Host.Provider value={value}>{children}{[...store.entries.values()].map(entry=><NativeLease key={entry.ordinal} store={store} entry={entry}/>)}</Host.Provider>;
}
function NativeLease({store,entry}:{store:NativeModalStore;entry:Entry}){
 const visible=store.visible(entry),epoch=entry.epoch;
 useLayoutEffect(()=>{if(visible)store.committed(entry.id)},[store,entry.id,visible]);
 return <NativeModal {...entry.props} ref={entry.ref} visible={visible} onRequestClose={event=>{if(entry.callbacks)entry.props.onRequestClose?.(event)}} onShow={event=>store.shown(entry.id,epoch,event)} onDismiss={()=>store.dismissed(entry.id,epoch)}>
  <MascotVisible.Provider value={entry.mascot&&!entry.closing}>{entry.props.children}</MascotVisible.Provider>
 </NativeModal>;
}
const emptyNavigation=createContext<any>(undefined);
function bridge<T,>(context:React.Context<T>|undefined,value:T,children:React.ReactNode){return context?<context.Provider value={value}>{children}</context.Provider>:children}
/** Capture the caller's visual/navigation/feedback contexts before lifting its modal to the stable root. */
export const ExperienceNativeModal=React.forwardRef<React.ElementRef<typeof NativeModal>,ModalProps&{kind:Kind;onUnpresentedClose?:()=>void}>(function ExperienceNativeModal({kind,onUnpresentedClose,...props},ref){
 const host=useContext(Host),theme=useTheme(),feedback=useContext(ExperienceFeedbackContext),mascot=useContext(MascotVisible),moves=useContext(MascotAutoMoves);
 const navigation=useContext(NavigationContext??emptyNavigation),route=useContext(NavigationRouteContext??emptyNavigation),pageScroll=useContext(PageScroll??emptyNavigation),routine=useContext(RoutineContext??emptyNavigation),navigationRef=useContext(NavigationContainerRefContext??emptyNavigation);
 const id=useRef<symbol|null>(null);if(!id.current)id.current=Symbol('experience-native');
 const content=bridge(RoutineContext,routine,bridge(NavigationContainerRefContext,navigationRef,bridge(NavigationContext,navigation,bridge(NavigationRouteContext,route,bridge(PageScroll,pageScroll,<ThemeOverride theme={theme}><ExperienceFeedbackContext.Provider value={feedback}><MascotAutoMoves.Provider value={moves}>{props.children}</MascotAutoMoves.Provider></ExperienceFeedbackContext.Provider></ThemeOverride>)))));
 useLayoutEffect(()=>{if(host&&supported())host.store.put(id.current!,{kind,scope:host.scope,props:{...props,children:content},ref,mascot,onUnpresentedClose});});
 useLayoutEffect(()=>()=>{if(host&&supported())host.store.detach(id.current!)},[host?.store]);
 return host&&supported()?null:<NativeModal {...props} ref={ref}/>;
});
export const experienceNativeModalSupported=supported;
