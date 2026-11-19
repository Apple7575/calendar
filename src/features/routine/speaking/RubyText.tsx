import React,{useMemo,useState} from 'react';
import {Pressable,StyleSheet,Text,View,type GestureResponderEvent,type StyleProp,type TextStyle} from 'react-native';
import {cleanRuby,rubyShown,rubyText,type FuriganaLevel,type RubySeg} from '../../../../supabase/functions/_shared/speakingRuby';
import {foldInlineReadings} from './inlineReadings';
import {GlassPopover,type Anchor} from '../radio/GlassPopover';
import {SPEAKING_ACCENT} from './speakingTheme';

/**
 * 11/16 일본어 요미가나(대표님 "A + 눌러서 뜻 보기"): 한자 위에 작은 하늘색 읽기, 단어를 누르면 작은 말풍선(단어 · 읽기 · 뜻).
 * - segs가 없거나 text와 한 글자라도 다르면 그냥 글(요미가나 없이).
 * - 이 단계에서 보일 읽기가 하나도 없으면 보통 글줄(줄 간격 그대로). 읽기가 보일 때만 단어 단위로 줄을 바꾸며 줄 간격이 넓어진다.
 * - progress: 따라 읽기 노래방. 읽은 자리(upTo, 원문 글자 위치)까지 color로 칠한다. 판정은 늘 원문 글 기준.
 */
type Unit={t:string;r?:string;seg?:number;start:number;br?:boolean};
/** 줄 맨 앞에 오면 안 되는 글자(구두점·작은 가나·닫는 괄호): 앞 단위에 붙인다. */
const NO_START=/^[、。，．・：；？！」』）】〕〉》ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ,.!?:;)\]}'"’”…%]$/u;
/** 줄 끝에 오면 안 되는 여는 괄호: 다음 단위 앞에 붙인다. */
const NO_END=/^[「『（【〔〈《(\[{'"‘“]$/u;
const WORD=/^[A-Za-z0-9À-ɏ'’-]$/u;

/** 조각 → 줄바꿈 단위. 한자 단어(읽기 있는 조각)는 한 덩어리, 나머지 일본어는 한 글자씩, 영어·숫자는 낱말로. */
export function rubyUnits(segs:readonly RubySeg[]):Unit[]{
 const out:Unit[]=[];let pos=0,carry='',carryStart=0;
 const push=(u:Unit)=>{if(carry){u={...u,t:carry+u.t,start:carryStart};carry=''}out.push(u)};
 segs.forEach((s,i)=>{
  if(s.r){push({t:s.t,r:s.r,seg:i,start:pos});pos+=s.t.length;return}
  for(const ch of Array.from(s.t)){
   const last=out[out.length-1];
   if(ch==='\n'){if(carry){out.push({t:carry,start:carryStart});carry=''}out.push({t:'',br:true,start:pos})}
   else if(NO_END.test(ch)){if(!carry)carryStart=pos;carry+=ch}
   else if(!carry&&last&&!last.br&&(NO_START.test(ch)||/\s/.test(ch)||(WORD.test(ch)&&last.r===undefined&&WORD.test(Array.from(last.t).pop()??''))))last.t+=ch;
   else push({t:ch,start:pos});
   pos+=ch.length;
  }
 });
 if(carry)out.push({t:carry,start:carryStart});
 return out;
}

export type RubyTextProps={
 /** 서버가 준(또는 저장된) 조각. 믿지 않고 text와 다시 맞춰 본다. */
 segs?:unknown;text:string;level:FuriganaLevel;
 /** 글 모양: fontSize·lineHeight·color를 넣어 주세요. */
 style:StyleProp<TextStyle>;
 progress?:{upTo:number;color:string};
 testID?:string;
};

/** 읽기를 보일 조각이 하나라도 있으면 true(그때만 줄 간격이 넓어진다). */
export const rubyVisible=(segs:readonly RubySeg[]|undefined,level:FuriganaLevel)=>!!segs?.some(s=>rubyShown(s,level));

export function RubyText({segs,text,level,style,progress,testID}:RubyTextProps){
 // 11/19 #9KUBV: 글 안 괄호 읽기("勉強（べんきょう）")도 한자 위 작은 읽기로 바꾼다. 따라 읽기(progress)는 원문 글자 위치로 칠하므로 그대로 둔다.
 const reading=!!progress;
 const clean=useMemo(()=>{const c=cleanRuby(segs,text);if(reading)return c;const f=foldInlineReadings(c??[{t:text}]);return f.some(x=>x.r)?f:c},[segs,text,reading]);
 const shown=clean?rubyText(clean):text;
 const [bubble,setBubble]=useState<{seg:RubySeg;anchor:Anchor}|null>(null);
 const flat=StyleSheet.flatten(style)??{},fontSize=flat.fontSize??17,base={...flat};
 const open=(seg:RubySeg,e?:GestureResponderEvent)=>{
  const x=e?.nativeEvent?.pageX,y=e?.nativeEvent?.pageY;
  setBubble({seg,anchor:typeof x==='number'&&typeof y==='number'?{x:x-14,y:y-18,w:28,h:28}:null});
 };
 const tint=(start:number,end:number)=>progress&&end<=progress.upTo?{color:progress.color}:null;
 const pop=bubble?<GlassPopover open onClose={()=>setBubble(null)} anchor={bubble.anchor} place="above" align="left" width={210} height={96} label="단어 뜻">
  <View testID="ruby-bubble" style={s.bubble}>
   <Text style={s.word}>{bubble.seg.t}</Text>
   {bubble.seg.r?<Text style={s.reading}>{bubble.seg.r}</Text>:null}
   {bubble.seg.m?<Text style={s.meaning}>{bubble.seg.m}</Text>:null}
  </View>
 </GlassPopover>:null;
 const label=(sg:RubySeg)=>[sg.t,sg.r,sg.m].filter(Boolean).join(' ');

 if(!clean){
  // 요미가나 없음: 그냥 글(노래방이면 읽은 데까지 칠한다).
  if(!progress)return <Text testID={testID} style={base}>{text}</Text>;
  return <Text testID={testID} accessibilityLabel={text} style={base}><Text style={{color:progress.color}}>{text.slice(0,progress.upTo)}</Text><Text>{text.slice(progress.upTo)}</Text></Text>;
 }
 if(!rubyVisible(clean,level)){
  // 보일 읽기가 없다: 보통 글줄. 뜻·읽기가 있는 단어는 눌러서 말풍선.
  let pos=0;
  const spans=clean.flatMap((sg,i)=>{
   const start=pos;pos+=sg.t.length;
   if(sg.r||sg.m)return [<Text key={i} accessibilityRole="button" accessibilityLabel={label(sg)} onPress={e=>open(sg,e)} style={tint(start,pos)}>{sg.t}</Text>];
   if(!progress||progress.upTo<=start||progress.upTo>=pos)return [<Text key={i} style={tint(start,pos)}>{sg.t}</Text>];
   const cut=progress.upTo-start;
   return [<Text key={i+'a'} style={{color:progress.color}}>{sg.t.slice(0,cut)}</Text>,<Text key={i+'b'}>{sg.t.slice(cut)}</Text>];
  });
  return <><Text testID={testID} style={base}>{spans}</Text>{pop}</>;
 }
 // 읽기를 보인다: 단위마다 [읽기 칸][글자]를 세로로 쌓아 줄을 맞춘다.
 const units=rubyUnits(clean),rubySize=Math.round(fontSize*.5),rubyLine=Math.round(fontSize*.62);
 const {lineHeight:_lh,...unitText}=base;
 const textLine=flat.lineHeight?Math.max(fontSize*1.2,flat.lineHeight-rubyLine*.35):undefined;
 return <>
  <View testID={testID} accessible accessibilityLabel={shown} style={s.wrap}>
   {units.map((u,i)=>{
    if(u.br)return <View key={i} style={s.br}/>;
    const sg=u.seg!==undefined?clean[u.seg]:undefined,shown=!!sg&&rubyShown(sg,level),end=u.start+u.t.length;
    const body=<View style={s.unit}>
     {shown?<Text numberOfLines={1} style={[s.rt,{fontSize:rubySize,lineHeight:rubyLine,height:rubyLine}]}>{u.r}</Text>:<View style={{height:rubyLine}}/>}
     <Text style={[unitText,textLine?{lineHeight:textLine}:null,tint(u.start,end)]}>{u.t}</Text>
    </View>;
    return sg&&(sg.r||sg.m)?<Pressable key={i} testID={'ruby-word:'+sg.t} accessibilityRole="button" accessibilityLabel={label(sg)} onPress={e=>open(sg,e)} hitSlop={2}>{body}</Pressable>:<React.Fragment key={i}>{body}</React.Fragment>;
   })}
  </View>
  {pop}
 </>;
}
const s=StyleSheet.create({
 wrap:{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-end'},
 unit:{alignItems:'center'},br:{width:'100%',height:6},
 rt:{color:SPEAKING_ACCENT,fontWeight:'600',textAlign:'center'},
 bubble:{paddingHorizontal:14,paddingVertical:10,gap:2},
 word:{color:'#FFFFFF',fontSize:18,fontWeight:'800'},reading:{color:SPEAKING_ACCENT,fontSize:14,fontWeight:'700'},meaning:{color:'rgba(235,235,245,0.75)',fontSize:14},
});
