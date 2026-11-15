import React,{useState} from 'react';
import {View} from 'react-native';
import Svg,{Circle,Line,Polyline} from 'react-native-svg';
import type {AttemptScores} from '../../lib/speakingArchive';
import {space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {Copy} from './ui';

const H=132,PAD=12;
const SERIES:{key:keyof AttemptScores;label:string;dash?:string}[]=[{key:'content',label:'내용'},{key:'structure',label:'구조',dash:'6 4'},{key:'delivery',label:'전달력',dash:'2 4'}];

/** Scores 1-5 per attempt, oldest left. Each line also has its own dash so it reads without color. */
export function SpeakingScoreChart({scores}:{scores:AttemptScores[]}){
 const {colors:c}=useTheme(),[w,setW]=useState(0);
 const color:Record<keyof AttemptScores,string>={content:c.primary,structure:c.dotGoogle,delivery:c.dotTask};
 const n=scores.length,x=(i:number)=>n<2?w/2:PAD+i*(w-2*PAD)/(n-1),y=(v:number)=>PAD+(5-v)*(H-2*PAD)/4;
 const last=scores[n-1];
 return <View testID="speaking-score-chart" style={{gap:space.xs}} accessible accessibilityLabel={'점수 그래프, 최근 회차 내용 '+last.content+' 구조 '+last.structure+' 전달력 '+last.delivery}>
  <View style={{height:H}} onLayout={e=>setW(e.nativeEvent.layout.width)}>
   {w>0?<Svg width={w} height={H}>
    {[1,2,3,4,5].map(v=><Line key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke={c.border} strokeWidth={1}/>)}
    {SERIES.map(s=><React.Fragment key={s.key}>
     <Polyline points={scores.map((p,i)=>x(i)+','+y(p[s.key])).join(' ')} fill="none" stroke={color[s.key]} strokeWidth={2.5} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round"/>
     {scores.map((p,i)=><Circle key={i} cx={x(i)} cy={y(p[s.key])} r={3.5} fill={color[s.key]}/>)}
    </React.Fragment>)}
   </Svg>:null}
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:space.sm}}>
   {SERIES.map(s=><View key={s.key} style={{flexDirection:'row',alignItems:'center',gap:space.xxs}}>
    <Svg width={22} height={6} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Line x1={0} x2={22} y1={3} y2={3} stroke={color[s.key]} strokeWidth={2.5} strokeDasharray={s.dash} strokeLinecap="round"/></Svg>
    <Copy variant="caption">{s.label+' '+last[s.key]}</Copy>
   </View>)}
   <Copy variant="caption" muted>1~5점 · 왼쪽이 1회차</Copy>
  </View>
 </View>;
}
