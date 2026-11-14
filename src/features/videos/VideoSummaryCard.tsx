import React from 'react';
import {View} from 'react-native';
import type {DaySummary} from '../../lib/videos/videoApi';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {CardView,Copy} from '../routine/ui';
import {formatMinutes} from './VideoRow';

const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,v):0;
const time=(s:number)=>formatMinutes(s/60);

/** 하루 결산: 일반 영상 완료·실제 본 시간, 카테고리별 시간 막대, 쇼츠(따로), AI 한 줄 브리핑(없으면 숨김). */
export function VideoSummaryCard({summary,title='영상 결산'}:{summary:DaySummary;title?:string}){
 const {colors:c}=useTheme(),st=summary.stats??({} as Partial<DaySummary['stats']>);
 const normal={done:num(st.normal?.done),watchedS:num(st.normal?.watchedS)},shorts={done:num(st.shorts?.done),watchedS:num(st.shorts?.watchedS)};
 const cats=Object.entries(st.byCategory??{}).map(([k,v])=>[k,num(v)] as const).filter(([,v])=>v>=30).sort((a,b)=>b[1]-a[1]);
 const max=cats[0]?.[1]??0;
 return <CardView>
  <View style={{gap:space.sm}}>
   <Copy variant="section">{title}</Copy>
   <Copy variant="body">{`일반 영상 ${normal.done}개 완료 · 실제 본 시간 ${time(normal.watchedS)}`}</Copy>
   {cats.length?<View style={{gap:space.xs}}>
    {cats.map(([k,v])=><View key={k} accessible accessibilityLabel={`${k} ${time(v)}`} style={{gap:space.xxs}}>
     <View style={{flexDirection:'row',justifyContent:'space-between',gap:space.xs}}>
      <Copy variant="caption" numberOfLines={1}>{k}</Copy>
      <Copy variant="caption" muted>{time(v)}</Copy>
     </View>
     <View style={{height:4,borderRadius:2,backgroundColor:c.border,overflow:'hidden'}}>
      <View testID="video-summary-bar" style={{width:`${Math.max(4,Math.round(v/max*100))}%`,height:4,borderRadius:2,backgroundColor:c.primary}}/>
     </View>
    </View>)}
   </View>:null}
   <Copy variant="caption" muted>{`쇼츠 ${shorts.done}개 · ${time(shorts.watchedS)}`}</Copy>
   {summary.briefing?<Copy variant="body">{summary.briefing}</Copy>:null}
  </View>
 </CardView>;
}

const WEEK=['일','월','화','수','목','금','토'];
/** "11월 14일 (토)" */
export function shortDayLabel(day:string){
 const [y,m,d]=day.split('-').map(Number);
 const w=new Date(Date.UTC(y,m-1,d)).getUTCDay();
 return `${m}월 ${d}일 (${WEEK[w]})`;
}
