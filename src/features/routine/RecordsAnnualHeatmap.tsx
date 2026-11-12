import React,{memo,useMemo,useState} from 'react';
import {Pressable,Text,TextInput,View,useWindowDimensions} from 'react-native';
import Svg,{Rect} from 'react-native-svg';
import {annualRecordGrid,responseLevel,summarizeRecords,validRecordDate,type RecordsIndex} from '../../lib/recordsReadModel';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {Action,CardView,Copy} from './ui';
import {InfoTip} from './InfoTip';

type Props={index:RecordsIndex;dayKey:string;onOpenDay:(date:string)=>void;onStartStudy:()=>void};
/** Small visual cells have a fully sized date-input/detail alternative below the chart. */
export const RecordsAnnualHeatmap=memo(function RecordsAnnualHeatmap({index,dayKey,onOpenDay,onStartStudy}:Props){
 const {colors:c,isDark}=useTheme(),{width:windowWidth,fontScale}=useWindowDimensions(),[measured,setMeasured]=useState(0);
 const currentYear=Number(dayKey.slice(0,4)),[year,setYear]=useState(currentYear),[selected,setSelected]=useState(dayKey);
 const grid=useMemo(()=>annualRecordGrid(year),[year]);
 const summary=useMemo(()=>summarizeRecords(index,dayKey,`${year}-01-01`,`${year}-12-31`),[index,dayKey,year]);
 const colors=isDark?['#3D4835','#526C3E','#779A50','#A3C679','#D0E7AE']:['#E6EBDD','#B8D19A','#87AC63','#5B843C','#365E22'];
 const width=Math.max(120,(measured||windowWidth-72)-22),valid=validRecordDate(selected),future=valid&&selected>dayKey,selectedRow=valid?index.days.get(selected):undefined;
 const responseText=selectedRow?.responses===null?'응답 횟수를 확인할 수 없어요.':`${selectedRow?.responses??0}회 응답했어요.`;
 return <View style={{gap:space.sm}}>
  <CardView>
   <View style={{flexDirection:fontScale>=1.4?'column':'row',alignItems:fontScale>=1.4?'flex-start':'center',justifyContent:'space-between',gap:space.xs}}>
    <Copy variant="section">연간 단어 응답</Copy>
    <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
     <Pressable accessibilityRole="button" accessibilityLabel="이전 연도" disabled={year<=1000} onPress={()=>setYear(y=>y-1)} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Copy size={22}>‹</Copy></Pressable>
     <Text accessibilityRole="header" style={{color:c.text,fontSize:18,fontWeight:'800'}}>{year}년</Text>
     <Pressable accessibilityRole="button" accessibilityLabel="다음 연도" accessibilityState={{disabled:year>=currentYear}} disabled={year>=currentYear} onPress={()=>setYear(y=>y+1)} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',opacity:year>=currentYear?.35:1}}><Copy size={22}>›</Copy></Pressable>
    </View>
   </View>
   <Copy variant="caption" muted>{year}년 1월 1일 – 12월 31일 · {grid.days}일</Copy>
   <View testID="records-year-grid" onLayout={e=>setMeasured(e.nativeEvent.layout.width)} accessible accessibilityLabel={`${year}년 단어 응답 ${summary.responses}회, 응답한 날 ${summary.responseDays}일. 날짜 입력으로 하루 기록을 조회할 수 있어요.`}>
    {grid.halves.map((half,h)=>{
     const step=width/half.columns,cell=Math.max(2,step-2),height=step*7;
     return <View key={h} style={{marginTop:space.sm}}>
      <View style={{height:20,marginLeft:22}}>{half.monthLabels.map(m=><Text key={m.label} allowFontScaling={false} style={{position:'absolute',left:m.column*step,fontSize:10,color:c.textMuted}}>{m.label}</Text>)}</View>
      <View style={{flexDirection:'row'}}>
       <View style={{width:22,height}}>{['월','','수','','금','','일'].map((label,i)=><Text key={i} allowFontScaling={false} style={{position:'absolute',top:i*step,fontSize:9,color:c.textMuted}}>{label}</Text>)}</View>
       <Svg width={width} height={height} accessible={false} importantForAccessibility="no-hide-descendants">
        {half.cells.map(item=>{
         if(!item.date)return null;const date=item.date,isFuture=date>dayKey,value=index.days.get(date)?.responses,level=responseLevel(value===undefined?0:value);
         return <Rect key={date} x={item.column*step} y={item.weekday*step} width={cell} height={cell} rx={2} fill={isFuture?'transparent':level<0?c.card:colors[level]} stroke={date===selected?c.text:isFuture||level<0?c.border:'none'} strokeWidth={date===selected?1.3:1} strokeDasharray={!isFuture&&level<0?'1,1':undefined} onPress={()=>setSelected(date)}/>;
        })}
       </Svg>
      </View>
     </View>;
    })}
   </View>
   <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:space.xs}}>{['0회','1~9회','10~29회','30~59회','60회 이상'].map((label,i)=><View key={label} style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:9,height:9,borderRadius:2,backgroundColor:colors[i]}}/><Copy variant="caption" muted>{label}</Copy></View>)}<InfoTip text={['빈 테두리는 아직 오지 않은 날, 점선 테두리는 응답 횟수가 남아 있지 않은 날이에요.','같은 카드를 다시 답하면 횟수마다 세요.']} label="연간 기록 범례 도움말" style={{marginVertical:-8}}/></View>
   <View style={{flexDirection:fontScale>=1.4?'column':'row',gap:space.md}}><View style={{flex:1}}><Copy variant="heading">{summary.responseDays.toLocaleString()}일</Copy><Copy variant="caption" muted>응답한 날</Copy></View><View style={{flex:1}}><Copy variant="heading">{summary.responses.toLocaleString()}회</Copy><Copy variant="caption" muted>기록된 학습 응답</Copy></View></View>
   {!summary.responses?<><Copy muted>이 기간에는 기록된 단어 응답이 없어요. 한 장부터 다시 만나 봐요.</Copy><Action secondary label="단어 학습 열기" onPress={onStartStudy}/></>:null}
   {summary.unknownResponseDays?<Copy variant="caption" muted>횟수가 남아 있지 않은 과거 기록 {summary.unknownResponseDays}일은 합계에서 제외했어요.</Copy>:null}
  </CardView>
  <Copy variant="label">날짜로 하루 찾기</Copy>
  <View style={{flexDirection:fontScale>=1.4?'column':'row',gap:space.xs,alignItems:'stretch'}}>
   <TextInput accessibilityLabel="기록 날짜 YYYY-MM-DD" value={selected} onChangeText={setSelected} placeholder="YYYY-MM-DD" placeholderTextColor={c.textMuted} autoCorrect={false} autoCapitalize="none" maxLength={10} keyboardType="numbers-and-punctuation" style={{flex:1,minHeight:48,minWidth:0,paddingHorizontal:12,paddingVertical:10,borderRadius:12,borderWidth:1,borderColor:c.border,color:c.text,backgroundColor:c.inputBg,fontSize:16}}/>
   <View style={fontScale>=1.4?undefined:{minWidth:112}}><Action compact label="상세 보기" accessibilityLabel="선택한 날짜의 하루 기록 보기" disabled={!valid||future} onPress={()=>{if(valid&&!future)onOpenDay(selected)}}/></View>
  </View>
  <Copy variant="caption" muted>{!valid?'날짜를 YYYY-MM-DD로 확인해 주세요.':future?'아직 오지 않은 날짜예요.':`${selected} · ${responseText}`}</Copy>
 </View>;
});
