import React from 'react';
import {Text,View} from 'react-native';
import {MicButton} from '../../components/MicButton';
import {RECAP_MAX,recapTargetId,saveStudyRecap,studyRecapText} from '../../lib/studyRecap';
import {useRoutine} from './RoutineProvider';
import {saveBehind} from './saveBehind';
import {Action,Field,Link} from './ui';

const white={color:'#FFFFFF',fontSize:15,fontWeight:'800' as const,textAlign:'center' as const};
const muted={color:'#BFD0D8',fontSize:12,lineHeight:18,textAlign:'center' as const};
const joined=(before:string,words:string)=>[before.trim(),words.trim()].filter(Boolean).join(' ');

/**
 * BL-84 (#60, Diana): after study, say what was learned and what was unclear. Optional, and rewards never read it.
 * The words go on this study's record, which is part of the app's backup, so nothing here says they stay on the phone.
 */
export function StudyRecapButton({onOpenChange}:{onOpenChange?:(open:boolean)=>void}){
 const {data,updateNow}=useRoutine();
 // Fixed when the screen opens, so a study that appears later can never take this recap.
 const target=React.useRef(recapTargetId(data)).current;
 const kept=target?studyRecapText(data,target)??'':'';
 const [open,setOpen]=React.useState(false),[text,setText]=React.useState(kept),[error,setError]=React.useState('');
 // What is settled. Words still being heard are shown after it and replaced when they finish.
 const settled=React.useRef(kept);
 if(!target)return null;
 const write=(value:string)=>{settled.current=value;setText(value);setError('')};
 const show=(value:boolean)=>{setOpen(value);onOpenChange?.(value)};
 const close=()=>{write(kept);show(false)};
 const save=()=>{
  const typed=text;
  if(typed.trim().length>RECAP_MAX){setError('정리가 너무 길어요.');return;}
  setError('');
  // A failed save opens the box again with the words still in it.
  if(!saveBehind(updateNow,s=>saveStudyRecap(s,target,typed),'공부 정리를',()=>{settled.current=typed;setText(typed);show(true)}))return;
  settled.current=typed.trim();setText(typed.trim());show(false);
 };
 if(!open)return kept?<View testID="study-recap-kept" style={{gap:2,alignItems:'center',marginTop:4}}><Text style={white}>정리를 남겼어요</Text><Link muted label="고치기" onPress={()=>show(true)}/></View>:<Action secondary compact icon="mic-outline" label="30초 말로 정리하기" onPress={()=>show(true)}/>;
 return <View testID="study-recap-open" style={{gap:8,marginTop:4}}>
  <Text style={white}>무엇을 배웠고, 무엇이 헷갈렸나요?</Text>
  <View style={{alignItems:'center'}}><MicButton size={48} onPartial={words=>setText(joined(settled.current,words))} onText={words=>write(joined(settled.current,words))}/></View>
  <Field accessibilityLabel="공부 정리" value={text} onChangeText={write} multiline minHeight={88} placeholder="말하거나 적어 주세요" error={error||undefined}/>
  <Text style={muted}>이 공부 기록에 글로 남고 앱 백업에도 들어가요. 보상과는 상관없어요.</Text>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:16}}>
   <Action secondary compact label="저장" disabled={!text.trim()&&!kept} onPress={save}/>
   <Link muted label="닫기" onPress={close}/>
  </View>
 </View>;
}
