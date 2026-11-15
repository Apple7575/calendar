import React,{memo,useMemo,useRef,useState} from 'react';
import {PanResponder,Text,View,type GestureResponderEvent,type LayoutChangeEvent} from 'react-native';
import type {LongSentence} from '../../lib/longRadio';
import {useTheme} from '../../theme/ThemeContext';

/** UTF-16 range inside sentence.ja (same unit as readRadioSelection). */
export type RadioTextRange={start:number;end:number};
type Glyph={ch:string;start:number;end:number};
type Box={x:number;y:number;w:number;h:number};
export const LONG_PRESS_MS=350;
const MOVE_SLOP=10;
/** 가사형 대본 글자(대표님 11/15): 18pt, 줄간격 1.5. 대본은 늘 어두운 플레이어 위라 흰색 투명도로 단계를 나눈다. */
export const LYRIC_SIZE=18,LYRIC_LINE=27;
export const LYRIC_CURRENT='#FFFFFF',LYRIC_NEAR='rgba(255,255,255,0.5)',LYRIC_REST='rgba(255,255,255,0.32)';
export const LYRIC_KO='rgba(255,255,255,0.24)',LYRIC_KO_NEAR='rgba(255,255,255,0.34)',LYRIC_KO_CURRENT='rgba(255,255,255,0.72)';

/** Code points with UTF-16 offsets, so a drag never splits a surrogate pair. */
export function radioGlyphs(text:string):Glyph[]{
 const out:Glyph[]=[];let at=0;for(const ch of Array.from(text)){out.push({ch,start:at,end:at+ch.length});at+=ch.length}return out;
}
const latin=(ch:string|undefined)=>!!ch&&/[A-Za-z0-9'’-]/.test(ch);
/** English: a drag that starts or ends inside a word grows to the whole word ("radi" → "radio"). Japanese text is unchanged. */
export function snapToWord(list:Glyph[],a:number,b:number):[number,number]{
 while(a>0&&latin(list[a-1]?.ch)&&latin(list[a]?.ch))a--;
 while(b<list.length-1&&latin(list[b+1]?.ch)&&latin(list[b]?.ch))b++;
 return [a,b];
}
/** Nearest glyph to a point: pick the line by y, then the closest box by x. Pure for tests. */
export function glyphAt(boxes:(Box|undefined)[],x:number,y:number):number{
 let best=-1,bestScore=Infinity;
 boxes.forEach((b,i)=>{if(!b)return;const dy=y<b.y?b.y-y:y>b.y+b.h?y-(b.y+b.h):0,dx=x<b.x?b.x-x:x>b.x+b.w?x-(b.x+b.w):0,score=dy*1000+dx;if(score<bestScore){bestScore=score;best=i}});
 return best;
}

/**
 * Tap = play from this row. Long-press then drag across the Japanese text = choose a span; release opens the word sheet.
 * VoiceOver: the row activates playback, and the "단어 고르기" action opens the sheet with the whole sentence.
 */
export const LongRadioTranscriptRow=memo(function LongRadioTranscriptRow({sentence,index,current,near=false,canSeek,onSeek,onPick,onSelecting,showKo,showReading,onExplore,onLayout,unit='문장'}:{sentence:LongSentence;index:number;current:boolean;/** 지금 문장 바로 앞뒤(조금 덜 흐리게) */near?:boolean;canSeek:boolean;onSeek:(index:number)=>void;onPick:(range:RadioTextRange|'whole',index:number)=>void;onSelecting?:(active:boolean)=>void;showKo:boolean;showReading:boolean;onExplore?:()=>void;onLayout?:(e:LayoutChangeEvent)=>void;unit?:string}){
 const {colors:c,isDark}=useTheme(),glyphs=useMemo(()=>radioGlyphs(sentence.ja),[sentence.ja]);
 const [range,setRange]=useState<[number,number]|null>(null);
 const boxes=useRef<(Box|undefined)[]>([]),origin=useRef({x:0,y:0}),textRef=useRef<View>(null);
 const g=useRef({timer:null as ReturnType<typeof setTimeout>|null,selecting:false,moved:false,fired:false,anchor:-1,focus:-1,startX:0,startY:0});
 const latest=useRef({canSeek,onSeek,onPick,onSelecting,glyphs,index});latest.current={canSeek,onSeek,onPick,onSelecting,glyphs,index};
 const local=(e:GestureResponderEvent)=>({x:e.nativeEvent.pageX-origin.current.x,y:e.nativeEvent.pageY-origin.current.y});
 const clear=()=>{if(g.current.timer)clearTimeout(g.current.timer);g.current.timer=null};
 const finish=(open:boolean)=>{
  clear();const st=g.current,was=st.selecting;st.selecting=false;
  if(was){latest.current.onSelecting?.(false);setRange(null);const list=latest.current.glyphs,[a,b]=snapToWord(list,Math.min(st.anchor,st.focus),Math.max(st.anchor,st.focus));if(open&&a>=0&&list[a]&&list[b])latest.current.onPick({start:list[a].start,end:list[b].end},latest.current.index)}
  return was;
 };
 const responder=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>true,
  onMoveShouldSetPanResponder:()=>g.current.selecting,
  onPanResponderTerminationRequest:()=>!g.current.selecting,
  onPanResponderGrant:e=>{
   const st=g.current,{pageX,pageY}=e.nativeEvent;st.moved=false;st.fired=false;st.selecting=false;st.startX=pageX;st.startY=pageY;clear();
   textRef.current?.measure?.((_x,_y,_w,_h,px,py)=>{if(typeof px==='number')origin.current={x:px,y:py}});
   st.timer=setTimeout(()=>{st.timer=null;if(st.moved)return;st.fired=true;const p={x:st.startX-origin.current.x,y:st.startY-origin.current.y},at=glyphAt(boxes.current,p.x,p.y);if(at<0)return;
    st.selecting=true;st.anchor=at;st.focus=at;setRange([at,at]);latest.current.onSelecting?.(true)},LONG_PRESS_MS);
  },
  onPanResponderMove:e=>{
   const st=g.current;
   if(!st.selecting){if(Math.abs(e.nativeEvent.pageX-st.startX)>MOVE_SLOP||Math.abs(e.nativeEvent.pageY-st.startY)>MOVE_SLOP){st.moved=true;clear()}return}
   const p=local(e),at=glyphAt(boxes.current,p.x,p.y);if(at>=0&&at!==st.focus){st.focus=at;setRange([Math.min(st.anchor,at),Math.max(st.anchor,at)])}
  },
  onPanResponderRelease:()=>{const st=g.current;if(finish(true))return;const tap=!st.moved&&!st.fired;clear();if(tap&&latest.current.canSeek)latest.current.onSeek(latest.current.index)},
  onPanResponderTerminate:()=>{g.current.moved=true;finish(false)},
 }),[]);
 const label=`${index+1}번째 ${unit}${current?', 지금 듣는 중':''}. ${sentence.ja}${showKo&&sentence.ko?` ${sentence.ko}`:''}`;
 // 가사형(7): 카드·번호 없이 문단. 일본어는 시스템 고딕(fontFamily 지정 없음) 18pt·줄간격 1.5, 굵기 500 / 지금 문장 700.
 const ink=current?LYRIC_CURRENT:near?LYRIC_NEAR:LYRIC_REST,soft=current?LYRIC_KO_CURRENT:near?LYRIC_KO_NEAR:LYRIC_KO,sub=current?LYRIC_KO_CURRENT:ink;
 return <View onLayout={onLayout} onTouchStart={onExplore} accessible accessibilityRole="button" accessibilityLabel={label} accessibilityHint={`두 번 탭하면 이 ${unit}부터 들어요. 길게 눌러 끌면 단어를 골라요.`} accessibilityState={{disabled:!canSeek,selected:current}}
  accessibilityActions={[{name:'activate',label:`${index+1}번째 ${unit}부터 듣기`},{name:'pick',label:'단어 고르기'}]}
  onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='pick')onPick('whole',index);else if(e.nativeEvent.actionName==='activate'&&canSeek)onSeek(index)}}
  style={{paddingVertical:9}}>
  <View ref={textRef} testID="radio-row-text" collapsable={false} {...responder.panHandlers} style={{flexDirection:'row',flexWrap:'wrap'}}>
   {glyphs.map((glyph,i)=>{const on=range!==null&&i>=range[0]&&i<=range[1];return <Text key={i} onLayout={e=>{const {x,y,width,height}=e.nativeEvent.layout;boxes.current[i]={x,y,w:width,h:height}}} style={{color:on?(isDark?c.background:'#fff'):ink,fontSize:LYRIC_SIZE,lineHeight:LYRIC_LINE,fontWeight:current?'700':'500',backgroundColor:on?c.primary:undefined}}>{glyph.ch}</Text>})}
  </View>
  {showReading&&sentence.reading?<Text style={{color:sub,fontSize:13,lineHeight:19,marginTop:2}}>{sentence.reading}</Text>:null}
  {showKo&&sentence.ko?<Text lineBreakStrategyIOS="hangul-word" style={{color:soft,fontSize:13,lineHeight:19,marginTop:4}}>{sentence.ko}</Text>:null}
 </View>;
});
