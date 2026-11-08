import React,{useEffect,useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {loadSpeechLog,loadSpeechProfile,saveSpeechProfile,speechLogLines} from '../../lib/speechLog';
import {benchLines,loadBench} from '../../lib/speechBench';
import type {SpeechProfile} from '../../lib/speechOptions';
import {Segments} from './experience';
import {CardView,Copy,Link} from './ui';

/**
 * BL-33: "이번 빌드 확인"에서 말하기 인식 설정을 바꿔 가며 비교한다. 새 설정(v2)이 기본이고, 예전 설정(v1)은 비교용이다.
 * 기록은 시각·횟수·글자 수만 있고 말한 글은 없다(speechLog.ts). 고른 값은 다음 말하기부터 쓰인다.
 */
export function SpeechCompareCard(){
 const [profile,setProfile]=useState<SpeechProfile|null>(null),[lines,setLines]=useState<string[]>([]);
 const nav=useNavigation<{navigate:(name:'SpeechBench')=>void}>();
 useEffect(()=>{let live=true;void Promise.all([loadSpeechProfile(),loadSpeechLog(),loadBench()]).then(([p,log,bench])=>{if(live){setProfile(p);setLines([...speechLogLines(log),...benchLines(bench)])}});return()=>{live=false}},[]);
 const choose=(next:SpeechProfile)=>{setProfile(next);void saveSpeechProfile(next)};
 return <CardView>
  <Copy variant="label">말하기 인식 비교</Copy>
  <Copy muted>같은 곳·같은 거리에서 두 설정으로 한 번씩 말해 보세요. 다음 말하기부터 고른 설정을 써요. 비교가 끝나면 새 설정으로 돌려 두세요. 말한 글은 남기지 않아요.</Copy>
  {profile?<Segments value={profile} onChange={choose} items={[{id:'v2',label:'새 설정'},{id:'v1',label:'예전 설정(비교용)'}]}/>:null}
  {lines.length?lines.map(line=><Copy key={line} muted>{line}</Copy>):<Copy muted>아직 기록이 없어요.</Copy>}
  <Link label="같은 문장으로 비교 시험 열기" onPress={()=>nav.navigate('SpeechBench')}/>
 </CardView>;
}
