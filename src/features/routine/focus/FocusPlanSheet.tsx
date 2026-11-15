// 시안 2 "계획 쓰기": 고양이 작게 + 제목·부제, 과목 칩(＋ 과목 추가), 계획 입력, 최근 계획 칩, 취소 / 계획 저장 · +N분.
// 저장은 useFocusRamp.submit(= 예전 계획 저장과 같은 saveFocusPlan·보상 화면). 계획이 이미 있으면 읽기만 한다(새 계획은 2시간 쉰 뒤).
import React from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {FG,FOCUS_RED_TEXT,FocusChip,FocusPill,FocusSheet,MUTED,SheetButtons,SheetCap,sheetInput,sheetInputProps} from './FocusGlass';
import {FocusFriendArt} from './FocusFriendArt';

export const PLAN_PLACEHOLDER='예: 기출 1번을 읽고 풀이의 첫 줄 써보기';

export function FocusPlanSheet({open,onClose,writable,subjects,subject,onSubject,plan,onPlan,recent,onAddSubject,onSave,busy,ready,error,reward,expired,current}:{
 open:boolean;onClose:()=>void;/** 계획을 새로 쓸 수 있을 때(계획 없음·2시간 쉼). 아니면 지금 계획을 보여 주기만 한다. */writable:boolean;
 subjects:readonly string[];subject:string;onSubject:(subject:string)=>void;plan:string;onPlan:(text:string)=>void;recent:readonly string[];
 onAddSubject:()=>void;onSave:()=>void;busy:boolean;ready:boolean;error?:string;/** 계획 보상(분) */reward:number;expired?:boolean;current?:{subject:string;text:string};
}){
 const head=<View style={s.head}>
  <FocusFriendArt size={46}/>
  <View style={{flex:1,minWidth:0}}>
   <Text accessibilityRole="header" style={s.title}>{writable?'오늘 공부할 계획 한 줄':'오늘 계획'}</Text>
   <Text style={s.sub}>{writable?`계획 +${reward}분은 첫 단계를 채우면 함께 받아요 · 2분부터 시작해요`:'새 계획은 공부를 2시간 쉬면 다시 써요'}</Text>
  </View>
 </View>;
 if(!writable)return <FocusSheet open={open} onClose={onClose} label="오늘 계획" head={head} testID="focus-plan-sheet">
  <SheetCap>과목</SheetCap><Text style={s.value}>{current?.subject??subject}</Text>
  <SheetCap>계획</SheetCap><Text style={s.value}>{current?.text||'아직 계획이 없어요'}</Text>
  <SheetButtons><View style={{flex:1}}><FocusPill big tone="glass" text="닫기" label="오늘 계획 닫기" onPress={onClose}/></View></SheetButtons>
 </FocusSheet>;
 return <FocusSheet open={open} onClose={onClose} label="계획 쓰기" head={head} testID="focus-plan-sheet">
  {expired?<Text style={s.note}>집중 공부를 2시간 쉬었네요. 부담 없이 계획부터 다시 시작해요. 기록과 받은 보상은 남아 있어요.</Text>:null}
  <SheetCap>과목</SheetCap>
  <View style={s.chips}>
   {subjects.map(x=><FocusChip key={x} text={x} label={x+' 과목 고르기'} on={x===subject} onPress={()=>onSubject(x)}/>)}
   <FocusChip text="＋ 과목 추가" label="과목 추가" dashed onPress={onAddSubject}/>
  </View>
  <SheetCap>계획</SheetCap>
  <TextInput testID="focus-plan-input" accessibilityLabel="오늘 공부 계획" multiline value={plan} onChangeText={onPlan} maxLength={2000} placeholder={PLAN_PLACEHOLDER} style={[sheetInput,{minHeight:72,textAlignVertical:'top'}]} {...sheetInputProps}/>
  {recent.length?<>
   <SheetCap>최근 계획</SheetCap>
   <View style={s.chips}>{recent.map(t=><FocusChip key={t} text={t} label={'최근 계획 '+t} on={plan===t} onPress={()=>onPlan(t)}/>)}</View>
  </>:null}
  {error?<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>:null}
  <SheetButtons>
   <View style={{flex:1}}><FocusPill big tone="glass" text="취소" label="계획 쓰기 취소" onPress={onClose}/></View>
   <View style={{flex:1.6}}><FocusPill big tone="accent" text={`계획 저장 · +${reward}분`} label="계획 저장" loading={busy} disabled={!ready||busy||!subject.trim()||!plan.trim()} onPress={onSave}/></View>
  </SheetButtons>
 </FocusSheet>;
}
const s=StyleSheet.create({
 head:{flexDirection:'row',alignItems:'center',gap:10},
 title:{color:FG,fontSize:17,fontWeight:'800'},sub:{color:MUTED,fontSize:12,marginTop:2},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:6},
 value:{color:FG,fontSize:15,lineHeight:21},
 note:{color:MUTED,fontSize:12.5,lineHeight:18},
 error:{color:FOCUS_RED_TEXT,fontSize:12.5},
});
