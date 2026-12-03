import React from 'react';
import {Image,StyleSheet,Text,View} from 'react-native';
import Svg,{Circle,Ellipse,G,Line,Path,Rect} from 'react-native-svg';
import {displayPoster} from './animalPosters';
import type {AnimalCharacterId} from './animalAssets';
import {SPEAKING_COVER_PREFIX,speakingCoverScenes} from './speakingCoverScenes';

/**
 * Episode/program covers: one existing animal poster + a small drawn scene from the story's topic.
 * Scene props live in x 0..125 of a 200×200 box, the animal sits on the right; wide covers widen the box.
 */
type Scene={sky:string;ground:string;ink:string;badge:string;animal:AnimalCharacterId;draw:()=>React.ReactNode};
const W=200,H=200;
const scenes:Record<string,Scene>={
 // 일하는 장소보다 중요한 것: 창가 책상, 노트북, 머그
 'n2-01':{sky:'#DCEBF7',ground:'#B9D3EA',ink:'#2C4A66',badge:'#2C4A66',animal:'C06',draw:()=><G>
  <Rect x={14} y={30} width={62} height={52} rx={5} fill="#F7FBFF" stroke="#2C4A66" strokeWidth={3}/>
  <Line x1={45} y1={30} x2={45} y2={82} stroke="#2C4A66" strokeWidth={3}/><Line x1={14} y1={56} x2={76} y2={56} stroke="#2C4A66" strokeWidth={3}/>
  <Rect x={20} y={66} width={8} height={16} fill="#9FBCD8"/><Rect x={31} y={60} width={9} height={22} fill="#9FBCD8"/><Rect x={52} y={64} width={10} height={18} fill="#9FBCD8"/>
  <Rect x={6} y={128} width={120} height={8} rx={3} fill="#8A6146"/><Rect x={14} y={136} width={6} height={30} fill="#8A6146"/><Rect x={112} y={136} width={6} height={30} fill="#8A6146"/>
  <Rect x={30} y={100} width={46} height={28} rx={3} fill="#3B4F63"/><Rect x={34} y={104} width={38} height={20} rx={2} fill="#8FD0F0"/><Rect x={24} y={126} width={58} height={4} rx={2} fill="#2C3A48"/>
  <Rect x={92} y={110} width={16} height={18} rx={3} fill="#F2B84B"/><Path d="M108 114 q8 4 0 10" stroke="#F2B84B" strokeWidth={3} fill="none"/>
  <Path d="M96 104 q3 -6 0 -10 M102 104 q3 -6 0 -10" stroke="#7A8DA0" strokeWidth={2} fill="none" strokeLinecap="round"/>
 </G>},
 // 냉장고 속 작은 실험: 열린 냉장고, 병, 플라스크 거품
 'n2-02':{sky:'#DFF3EC',ground:'#BFE3D5',ink:'#245C4C',badge:'#245C4C',animal:'C16',draw:()=><G>
  <Rect x={12} y={34} width={70} height={130} rx={10} fill="#FFFFFF" stroke="#245C4C" strokeWidth={3}/>
  <Line x1={12} y1={78} x2={82} y2={78} stroke="#245C4C" strokeWidth={3}/><Line x1={18} y1={108} x2={76} y2={108} stroke="#9CCFBE" strokeWidth={3}/><Line x1={18} y1={136} x2={76} y2={136} stroke="#9CCFBE" strokeWidth={3}/>
  <Rect x={70} y={46} width={4} height={18} rx={2} fill="#245C4C"/>
  <Rect x={22} y={88} width={14} height={20} rx={3} fill="#F59E8B"/><Rect x={40} y={92} width={12} height={16} rx={3} fill="#F7D774"/><Circle cx={64} cy={100} r={8} fill="#8BC97A"/>
  <Rect x={24} y={118} width={20} height={18} rx={4} fill="#B8E0F5"/><Rect x={50} y={116} width={16} height={20} rx={4} fill="#E6C3F0"/>
  <Path d="M100 108 h12 v18 l14 28 q2 8 -6 8 h-28 q-8 0 -6 -8 l14 -28z" fill="#E9FBF5" stroke="#245C4C" strokeWidth={3}/>
  <Path d="M93 146 h38 l4 8 q2 8 -6 8 h-34 q-8 0 -6 -8z" fill="#57C2A0"/>
  <Circle cx={108} cy={96} r={4} fill="none" stroke="#57C2A0" strokeWidth={2.5}/><Circle cx={116} cy={84} r={3} fill="none" stroke="#57C2A0" strokeWidth={2.5}/><Circle cx={106} cy={76} r={2.5} fill="#57C2A0"/>
 </G>},
 // 동네 서점이 바꾼 것: 차양 아래 책장
 'n2-03':{sky:'#FBEBD3',ground:'#EDD2AE',ink:'#6B3F1F',badge:'#8A4B22',animal:'C08',draw:()=><G>
  <Path d="M6 40 h124 l-6 22 h-112z" fill="#C8553D"/>{[0,1,2,3,4].map(i=><Path key={i} d={`M${16+i*22} 40 h11 l-2 22 h-11z`} fill="#FBEBD3"/>)}
  <Path d="M12 62 q10 10 20 0 q10 10 20 0 q10 10 20 0 q10 10 20 0 q10 10 20 0 q10 10 20 0" fill="#C8553D"/>
  <Rect x={16} y={72} width={104} height={92} rx={4} fill="#8A5A36"/>
  {[0,1,2].map(r=><G key={r}><Rect x={22} y={78+r*28} width={92} height={24} fill="#5E3B22"/>{[0,1,2,3,4,5,6].map(i=><Rect key={i} x={26+i*12.5} y={82+r*28+(i%3)*2} width={9} height={20-(i%3)*2} rx={1.5} fill={['#F2B84B','#5FA8D3','#E07A5F','#81B29A','#F4F1DE','#9D7BD8','#F28AB2'][(i+r*2)%7]}/>)}</G>)}
 </G>},
 // 조용한 도서관의 다른 목소리: 높은 책장, 말풍선 속 소리
 'n2-04':{sky:'#E7E2F6',ground:'#CFC6EC',ink:'#43356E',badge:'#43356E',animal:'C15',draw:()=><G>
  <Rect x={8} y={56} width={44} height={110} rx={3} fill="#6A5A9E"/><Rect x={58} y={76} width={40} height={90} rx={3} fill="#7D6DB2"/>
  {[0,1,2,3].map(r=><G key={r}>{[0,1,2,3].map(i=><Rect key={i} x={12+i*10} y={62+r*26} width={7} height={20} rx={1} fill={['#F4F1DE','#F2B84B','#A8DADC','#F28AB2'][(i+r)%4]}/>)}</G>)}
  {[0,1,2].map(r=><G key={r}>{[0,1,2].map(i=><Rect key={i} x={62+i*11} y={82+r*27} width={8} height={21} rx={1} fill={['#A8DADC','#F4F1DE','#F2B84B'][(i+r)%3]}/>)}</G>)}
  <Path d="M36 14 h70 q10 0 10 10 v22 q0 10 -10 10 h-46 l-12 10 v-10 h-12 q-10 0 -10 -10 v-22 q0 -10 10 -10z" fill="#FFFFFF" stroke="#43356E" strokeWidth={3}/>
  <Path d="M46 36 v0 M54 30 v12 M62 24 v24 M70 30 v12 M78 34 v4 M86 28 v16 M94 33 v6" stroke="#9D7BD8" strokeWidth={4} strokeLinecap="round"/>
 </G>},
 // 알림을 끄고 알게 된 것: 밤, 달, 엎어 둔 휴대폰과 꺼진 종
 'n2-05':{sky:'#25305A',ground:'#3A4677',ink:'#FFFFFF',badge:'#F2C14E',animal:'C09',draw:()=><G>
  <Circle cx={40} cy={44} r={20} fill="#F7E7A9"/><Circle cx={50} cy={38} r={18} fill="#25305A"/>
  {[[92,24],[112,48],[76,70],[18,92],[128,18]].map(([x,y],i)=><Circle key={i} cx={x} cy={y} r={i%2?2:2.8} fill="#F7E7A9"/>)}
  <Rect x={22} y={104} width={44} height={70} rx={9} fill="#151B36" stroke="#8C98C9" strokeWidth={3}/><Rect x={28} y={114} width={32} height={48} rx={4} fill="#2E3A6B"/>
  <Path d="M84 132 q0 -18 16 -18 q16 0 16 18 v12 l6 8 h-44 l6 -8z" fill="#F2C14E"/><Circle cx={100} cy={158} r={4} fill="#F2C14E"/>
  <Line x1={78} y1={110} x2={124} y2={164} stroke="#FF8A80" strokeWidth={5} strokeLinecap="round"/>
 </G>},
 // 고쳐 쓰는 주말: 의자, 렌치, 톱니
 'n2-06':{sky:'#FDE6CF',ground:'#F2C9A0',ink:'#7A3E12',badge:'#B4541B',animal:'C14',draw:()=><G>
  <Rect x={18} y={70} width={14} height={60} rx={4} fill="#B97A4A"/><Rect x={18} y={112} width={62} height={12} rx={4} fill="#D69A62"/>
  <Rect x={22} y={124} width={8} height={42} fill="#B97A4A"/><Rect x={68} y={124} width={8} height={30} fill="#B97A4A"/>
  <Rect x={22} y={80} width={10} height={6} fill="#E8B07C"/><Rect x={22} y={96} width={10} height={6} fill="#E8B07C"/>
  <G transform="rotate(-35 104 64)"><Rect x={100} y={44} width={9} height={48} rx={4} fill="#7C8B99"/><Path d="M92 40 a12 12 0 1 1 25 0 l-6 0 l0 -8 l-13 0 l0 8z" fill="#7C8B99"/></G>
  <G transform="translate(104 136)">{[0,45,90,135].map(a=><Rect key={a} x={-4} y={-19} width={8} height={38} rx={2} fill="#F2A541" transform={`rotate(${a})`}/>)}<Circle r={13} fill="#F2A541"/><Circle r={5} fill="#FDE6CF"/></G>
 </G>},
 // 여행 계획의 빈칸: 접힌 지도, 점선 경로, 빈 칸, 핀
 'n2-07':{sky:'#D5F0EF',ground:'#A9DCD9',ink:'#1F5C5A',badge:'#1F5C5A',animal:'C07',draw:()=><G>
  <Path d="M8 52 l38 -12 l38 12 l38 -12 v108 l-38 12 l-38 -12 l-38 12z" fill="#FFFDF4" stroke="#1F5C5A" strokeWidth={3} strokeLinejoin="round"/>
  <Line x1={46} y1={40} x2={46} y2={148} stroke="#CFE7E5" strokeWidth={3}/><Line x1={84} y1={52} x2={84} y2={160} stroke="#CFE7E5" strokeWidth={3}/>
  <Path d="M22 132 q20 -30 44 -18 q24 12 36 -26 q6 -18 12 -30" stroke="#E07A5F" strokeWidth={3.5} strokeDasharray="6 6" fill="none" strokeLinecap="round"/>
  <Rect x={18} y={66} width={20} height={16} rx={3} fill="none" stroke="#1F5C5A" strokeWidth={2.5} strokeDasharray="4 3"/><Rect x={56} y={96} width={20} height={16} rx={3} fill="none" stroke="#1F5C5A" strokeWidth={2.5} strokeDasharray="4 3"/>
  <Path d="M114 34 q-12 0 -12 12 q0 10 12 24 q12 -14 12 -24 q0 -12 -12 -12z" fill="#E07A5F"/><Circle cx={114} cy={46} r={4.5} fill="#FFFDF4"/>
 </G>},
 // 현금 없는 가게에서: 차양 가게, 카드와 QR
 'n2-08':{sky:'#FBE3EA',ground:'#F2C4D1',ink:'#7A2E4A',badge:'#A63D64',animal:'C10',draw:()=><G>
  <Rect x={10} y={60} width={110} height={104} fill="#FFF8F0"/><Path d="M4 40 h122 v22 h-122z" fill="#D9577F"/>{[0,1,2,3,4,5].map(i=><Rect key={i} x={8+i*20} y={40} width={10} height={22} fill="#FFF8F0"/>)}
  <Path d="M4 62 q10 10 20 0 q10 10 20 0 q10 10 20 0 q10 10 20 0 q10 10 20 0 q10 10 22 0" fill="#D9577F"/>
  <Rect x={10} y={128} width={110} height={36} fill="#E7A0B6"/>
  <Rect x={22} y={86} width={50} height={32} rx={5} fill="#5B6CC9" transform="rotate(-8 47 102)"/><Rect x={24} y={94} width={48} height={6} fill="#2E3A7A" transform="rotate(-8 47 102)"/><Rect x={30} y={104} width={10} height={8} rx={2} fill="#F2C14E" transform="rotate(-8 47 102)"/>
  <Rect x={80} y={76} width={32} height={50} rx={6} fill="#2B2B35"/><Rect x={84} y={82} width={24} height={36} rx={3} fill="#FFFFFF"/>
  <Rect x={87} y={86} width={7} height={7} fill="#2B2B35"/><Rect x={98} y={86} width={7} height={7} fill="#2B2B35"/><Rect x={87} y={98} width={7} height={7} fill="#2B2B35"/><Rect x={98} y={100} width={4} height={4} fill="#2B2B35"/><Rect x={92} y={108} width={10} height={4} fill="#2B2B35"/>
 </G>},
 // 공부 기록에 남지 않는 것: 체크된 공책 옆 기록 밖의 작은 새싹
 'n2-09':{sky:'#FFF3C9',ground:'#F4DE93',ink:'#6B5414',badge:'#8C6A0E',animal:'C13',draw:()=><G>
  <Rect x={14} y={42} width={78} height={104} rx={6} fill="#FFFFFF" stroke="#6B5414" strokeWidth={3}/>
  {[0,1,2,3].map(i=><G key={i}><Path d={`M24 ${64+i*20} l4 5 l8 -10`} stroke="#81B29A" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round"/><Line x1={42} y1={62+i*20} x2={82} y2={62+i*20} stroke="#D9CFAE" strokeWidth={3} strokeLinecap="round"/></G>)}
  {[0,1,2,3,4].map(i=><Circle key={i} cx={14} cy={52+i*20} r={3.5} fill="#6B5414"/>)}
  <Rect x={22} y={156} width={60} height={8} rx={4} fill="#E07A5F" transform="rotate(-6 52 160)"/>
  <Path d="M110 164 v-26" stroke="#5D9B5A" strokeWidth={4} strokeLinecap="round"/><Path d="M110 146 q-16 -2 -18 -16 q16 0 18 16z" fill="#7FB069"/><Path d="M110 140 q14 -4 18 -18 q-16 2 -18 18z" fill="#7FB069"/>
  <Path d="M110 104 l3 7 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1z" fill="#F2B84B"/>
 </G>},
 // 벤치 하나로 달라진 공원: 나무, 벤치, 해
 'n2-10':{sky:'#DDF1D6',ground:'#B5DCA5',ink:'#2F5B2A',badge:'#2F5B2A',animal:'C12',draw:()=><G>
  <Circle cx={112} cy={34} r={14} fill="#F6D365"/>
  <Rect x={30} y={90} width={10} height={70} fill="#8A5A36"/><Circle cx={35} cy={70} r={28} fill="#6BAF5F"/><Circle cx={18} cy={88} r={18} fill="#7FBF6F"/><Circle cx={54} cy={86} r={18} fill="#5C9F52"/>
  <Rect x={50} y={128} width={74} height={7} rx={3} fill="#C9844A"/><Rect x={50} y={116} width={74} height={7} rx={3} fill="#C9844A"/><Rect x={50} y={140} width={74} height={6} rx={3} fill="#B06F38"/>
  <Rect x={56} y={146} width={6} height={18} fill="#4A4A4A"/><Rect x={112} y={146} width={6} height={18} fill="#4A4A4A"/>
  <Circle cx={74} cy={166} r={3} fill="#F28AB2"/><Circle cx={96} cy={170} r={3} fill="#F6D365"/><Circle cx={14} cy={168} r={3} fill="#F28AB2"/>
 </G>},
 // 아침 산책: 해 뜨는 언덕길
 ep01:{sky:'#FDE2CF',ground:'#F3C7A6',ink:'#7A3B1E',badge:'#B4541B',animal:'C05',draw:()=><G>
  <Circle cx={56} cy={92} r={30} fill="#F9A65A"/>{[0,1,2,3,4].map(i=><Line key={i} x1={56} y1={92} x2={56+46*Math.cos(Math.PI*(1+i/4))} y2={92+46*Math.sin(Math.PI*(1+i/4))} stroke="#F9A65A" strokeWidth={3} strokeLinecap="round" strokeDasharray="0 34 12 100"/>)}
  <Path d="M-200 124 q120 -26 260 2 q60 12 340 -6 v80 h-600z" fill="#E9B48C"/>
  <Path d="M20 200 q40 -40 80 -60 q20 -10 60 -14" stroke="#FFF2E6" strokeWidth={10} fill="none" strokeLinecap="round"/>
  <Circle cx={18} cy={116} r={10} fill="#8DBF7A"/><Rect x={16} y={120} width={4} height={14} fill="#8A5A36"/><Circle cx={100} cy={112} r={8} fill="#8DBF7A"/><Rect x={98} y={116} width={4} height={12} fill="#8A5A36"/>
 </G>},
 // 프로그램 · N2: 라디오 마이크와 소리 물결
 'program:n2':{sky:'#2E3B5E',ground:'#3E4D78',ink:'#FFFFFF',badge:'#F2C14E',animal:'C17',draw:()=><G>
  {[0,1,2].map(i=><Path key={i} d={`M${30-i*12} ${60-i*12} a${44+i*12} ${44+i*12} 0 0 0 0 ${80+i*24}`} stroke="#F2C14E" strokeOpacity={0.9-i*0.25} strokeWidth={4} fill="none" strokeLinecap="round"/>)}
  <Rect x={46} y={46} width={40} height={64} rx={20} fill="#D8DEEA"/>{[0,1,2,3].map(i=><Line key={i} x1={52} y1={62+i*10} x2={80} y2={62+i*10} stroke="#9AA5BD" strokeWidth={3}/>)}
  <Path d="M38 96 q0 34 28 34 q28 0 28 -34" stroke="#D8DEEA" strokeWidth={5} fill="none"/><Rect x={63} y={130} width={6} height={22} fill="#D8DEEA"/><Rect x={46} y={152} width={40} height={8} rx={4} fill="#D8DEEA"/>
  {[[112,30],[100,62],[120,98],[16,24]].map(([x,y],i)=><Circle key={i} cx={x} cy={y} r={2.5} fill="#F7E7A9"/>)}
 </G>},
};
scenes['program:original']=scenes.ep01;
// 말하기 주제 표지(speaking:<topicId>)도 같은 틀로 그린다. 모르는 말하기 키는 말하기 기본 표지.
Object.assign(scenes,speakingCoverScenes);
export const radioCoverKey=(id:string)=>scenes[id]?id:id.startsWith(SPEAKING_COVER_PREFIX)?'speaking:default':'ep01';
/** 표지 정보가 없을 때 쓰는 어두운 중성색(예비). */
export const COVER_TINT_FALLBACK='#2B2B30';
/** 아트 색 배경용 대표색(표지 바탕색). 그려지는 표지와 같게 radioCoverKey로 고른다(모르는 id는 기본 표지 색). */
export const coverTint=(id:string):string=>scenes[radioCoverKey(id)]?.sky??COVER_TINT_FALLBACK;
export const radioCoverAnimal=(id:string)=>scenes[radioCoverKey(id)].animal;

/** 말하기 주제 표지 그림(검은 고양이 시리즈, 512×512 WebP). 팩·모르는 주제는 default. */
export const SPEAKING_COVER_IMAGES:Record<string,number>={
 'speaking:executive-interview':require('../../../assets/speaking-covers/executive-interview.webp'),
 'speaking:tech-interview':require('../../../assets/speaking-covers/tech-interview.webp'),
 'speaking:japanese':require('../../../assets/speaking-covers/japanese.webp'),
 'speaking:electrical-engineer':require('../../../assets/speaking-covers/electrical-engineer.webp'),
 'speaking:life':require('../../../assets/speaking-covers/life.webp'),
 'speaking:english-interview':require('../../../assets/speaking-covers/english-interview.webp'),
 'speaking:other':require('../../../assets/speaking-covers/other.webp'),
 'speaking:personality-interview':require('../../../assets/speaking-covers/personality-interview.webp'),
 'speaking:my-project':require('../../../assets/speaking-covers/my-project.webp'),
 'speaking:today-story':require('../../../assets/speaking-covers/today-story.webp'),
 'speaking:one-minute':require('../../../assets/speaking-covers/one-minute.webp'),
 'speaking:video-summary':require('../../../assets/speaking-covers/video-summary.webp'),
 'speaking:default':require('../../../assets/speaking-covers/default.webp'),
};
export const speakingCoverImage=(id:string):number|null=>id.startsWith(SPEAKING_COVER_PREFIX)?(SPEAKING_COVER_IMAGES[id.split('@')[0]]??SPEAKING_COVER_IMAGES[radioCoverKey(id)]??SPEAKING_COVER_IMAGES['speaking:default']):null;

const LONG_RADIO_COVER_IMAGES:Record<string,number>={
 'n2-01':require('../../../assets/long-radio-covers/n2-01.webp'),
 'n2-02':require('../../../assets/long-radio-covers/n2-02.webp'),
 'n2-03':require('../../../assets/long-radio-covers/n2-03.webp'),
 'n2-04':require('../../../assets/long-radio-covers/n2-04.webp'),
 'n2-05':require('../../../assets/long-radio-covers/n2-05.webp'),
 'n2-06':require('../../../assets/long-radio-covers/n2-06.webp'),
 'n2-07':require('../../../assets/long-radio-covers/n2-07.webp'),
 'n2-08':require('../../../assets/long-radio-covers/n2-08.webp'),
 'n2-09':require('../../../assets/long-radio-covers/n2-09.webp'),
 'n2-10':require('../../../assets/long-radio-covers/n2-10.webp'),
 ep01:require('../../../assets/long-radio-covers/ep01.webp'),
 'program:n2':require('../../../assets/long-radio-covers/program-n2.webp'),
 'program:original':require('../../../assets/long-radio-covers/program-original.webp'),
};
export const longRadioCoverImage=(id:string):number|null=>LONG_RADIO_COVER_IMAGES[radioCoverKey(id)]??null;

export function RadioCover({id,label,size='art',badge}:{id:string;label:string;size?:'large'|'art'|'tile'|'thumb'|'mini'|'small'|'player';badge?:string}){
 const scene=scenes[radioCoverKey(id)],wide=size==='large';
 const box=wide?{width:'100%' as const,height:214}:size==='art'?{width:236,height:236}:size==='tile'?{width:150,height:150}:size==='thumb'?{width:76,height:76}:size==='player'?{width:'100%' as const,aspectRatio:1}:size==='small'?{width:40,height:40}:{width:46,height:46};
 const img=speakingCoverImage(id)??longRadioCoverImage(id);
 if(img!=null)return <View accessible accessibilityRole="image" accessibilityLabel={`${label} 표지`} style={[s.cover,box,size==='mini'||size==='small'?s.small:size==='player'?s.player:size==='thumb'||size==='tile'?s.thumb:null,{backgroundColor:scene.sky}]}>
  <Image source={img} style={s.art} resizeMode="cover" accessible={false}/>
  {badge&&(size==='large'||size==='art'||size==='player')?<View style={[s.badge,{backgroundColor:scene.badge}]}><Text style={[s.badgeText,{color:scene.sky}]}>{badge}</Text></View>:null}
 </View>;
 const view=wide?`-80 0 ${W+160} ${H}`:`0 0 ${W} ${H}`;
 const animal=wide?{right:'7%' as const,bottom:6,width:168,height:168}:{right:'-4%' as const,bottom:'-2%' as const,width:'62%' as const,height:'62%' as const};
 return <View accessible accessibilityRole="image" accessibilityLabel={`${label} 표지`} style={[s.cover,box,size==='mini'||size==='small'?s.small:size==='player'?s.player:size==='thumb'||size==='tile'?s.thumb:null,{backgroundColor:scene.sky}]}>
  <Svg width="100%" height="100%" viewBox={view} preserveAspectRatio="xMidYMid slice">
   <Rect x={-400} y={-10} width={1000} height={220} fill={scene.sky}/>
   <Ellipse cx={100} cy={196} rx={420} ry={34} fill={scene.ground}/>
   {scene.draw()}
  </Svg>
  <Image source={displayPoster(scene.animal)} style={[s.animal,animal]} resizeMode="contain" accessible={false}/>
  {badge&&(size==='large'||size==='art'||size==='player')?<View style={[s.badge,{backgroundColor:scene.badge}]}><Text style={[s.badgeText,{color:scene.sky}]}>{badge}</Text></View>:null}
 </View>;
}
const s=StyleSheet.create({
 art:{width:'100%',height:'100%'},
 cover:{borderRadius:16,overflow:'hidden',alignSelf:'center'},thumb:{borderRadius:12,alignSelf:'flex-start'},small:{borderRadius:10,alignSelf:'auto'},player:{borderRadius:14,alignSelf:'stretch'},
 animal:{position:'absolute'},badge:{position:'absolute',right:12,top:12,paddingHorizontal:9,paddingVertical:4,borderRadius:999},badgeText:{fontSize:12,fontWeight:'800',letterSpacing:.4},
});
