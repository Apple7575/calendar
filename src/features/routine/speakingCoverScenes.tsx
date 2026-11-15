import React from 'react';
import {Circle,G,Line,Path,Rect,Text as SvgText} from 'react-native-svg';
import type {AnimalCharacterId} from './animalAssets';

/**
 * 말하기 주제 표지(대표님 11/15 승인 시안). 라디오 표지(RadioCovers)와 같은 틀: 200×200 상자, 장면은 x 0..125, 동물은 오른쪽.
 * 대표색(sky)은 말하는 화면 배경 그라데이션 시작색이라 조금 어둡게 둔다. 영어 면접은 포인트 파랑과 겹치지 않게 초록.
 */
export type CoverScene={sky:string;ground:string;ink:string;badge:string;animal:AnimalCharacterId;draw:()=>React.ReactNode};
export const SPEAKING_COVER_PREFIX='speaking:';
export const speakingCoverScenes:Record<string,CoverScene>={
 // 임원 면접: 회의실 탁자, 넥타이, 물컵
 'speaking:executive-interview':{sky:'#34406A',ground:'#46568A',ink:'#F3E7C9',badge:'#C9A24A',animal:'C06',draw:()=><G>
  <Rect x={14} y={26} width={96} height={46} rx={4} fill="#26304F" stroke="#C9A24A" strokeWidth={3}/>
  <Line x1={24} y1={60} x2={46} y2={44} stroke="#C9A24A" strokeWidth={3} strokeLinecap="round"/><Line x1={46} y1={44} x2={62} y2={52} stroke="#C9A24A" strokeWidth={3} strokeLinecap="round"/><Line x1={62} y1={52} x2={96} y2={34} stroke="#C9A24A" strokeWidth={3} strokeLinecap="round"/>
  <Path d="M4 128 h124 l-10 14 h-104z" fill="#7A5A34"/><Rect x={18} y={142} width={7} height={26} fill="#5D4428"/><Rect x={108} y={142} width={7} height={26} fill="#5D4428"/>
  <Path d="M48 80 h18 l-4 8 l8 34 l-13 10 l-13 -10 l8 -34z" fill="#C8553D"/><Path d="M48 80 h18 l-4 8 h-10z" fill="#9E3D2B"/>
  <Line x1={52} y1={98} x2={64} y2={104} stroke="#F3E7C9" strokeWidth={2.5}/><Line x1={51} y1={110} x2={65} y2={116} stroke="#F3E7C9" strokeWidth={2.5}/>
  <Rect x={92} y={104} width={14} height={24} rx={2} fill="#BFD8F2" opacity={0.85}/><Rect x={92} y={114} width={14} height={14} rx={2} fill="#8FB8E0"/>
  <Rect x={14} y={112} width={24} height={16} rx={2} fill="#F3E7C9"/><Line x1={18} y1={118} x2={34} y2={118} stroke="#7A5A34" strokeWidth={2}/><Line x1={18} y1={123} x2={30} y2={123} stroke="#7A5A34" strokeWidth={2}/>
 </G>},
 // 기술 면접: 노트북 화면 속 코드 괄호 { }
 'speaking:tech-interview':{sky:'#14555A',ground:'#1F6E73',ink:'#E6FFFA',badge:'#3FB5A6',animal:'C11',draw:()=><G>
  <Rect x={14} y={58} width={96} height={64} rx={6} fill="#0E2F31" stroke="#9FE3D8" strokeWidth={3}/>
  <Rect x={21} y={65} width={82} height={50} rx={3} fill="#103F42"/>
  <Path d="M42 74 q-8 0 -8 8 v6 q0 4 -5 4 q5 0 5 4 v6 q0 8 8 8" stroke="#3FB5A6" strokeWidth={4} fill="none" strokeLinecap="round"/>
  <Path d="M82 74 q8 0 8 8 v6 q0 4 5 4 q-5 0 -5 4 v6 q0 8 -8 8" stroke="#3FB5A6" strokeWidth={4} fill="none" strokeLinecap="round"/>
  <Line x1={50} y1={84} x2={74} y2={84} stroke="#F2C14E" strokeWidth={3} strokeLinecap="round"/><Line x1={50} y1={93} x2={68} y2={93} stroke="#E6FFFA" strokeWidth={3} strokeLinecap="round"/><Line x1={50} y1={102} x2={72} y2={102} stroke="#F28AB2" strokeWidth={3} strokeLinecap="round"/>
  <Path d="M4 122 h116 l-8 10 h-100z" fill="#9FE3D8"/>
  <Rect x={22} y={24} width={32} height={22} rx={6} fill="#E6FFFA"/><Path d="M30 46 l-4 8 l10 -8z" fill="#E6FFFA"/><SvgText x={38} y={40} fontSize={13} fontWeight="800" fill="#14555A" textAnchor="middle">?</SvgText>
 </G>},
 // 일본어 말하기: 도리이, 말풍선 あ
 'speaking:japanese':{sky:'#8E2433',ground:'#A83A48',ink:'#FFF1EA',badge:'#F0D5C8',animal:'C07',draw:()=><G>
  <Circle cx={96} cy={42} r={16} fill="#F0D5C8"/>
  <Path d="M8 70 q58 -12 116 0 v8 q-58 -10 -116 0z" fill="#E8402F"/><Rect x={16} y={84} width={100} height={7} fill="#E8402F"/>
  <Rect x={30} y={76} width={9} height={92} fill="#D33526"/><Rect x={94} y={76} width={9} height={92} fill="#D33526"/><Rect x={62} y={78} width={8} height={13} fill="#D33526"/>
  <Rect x={24} y={164} width={22} height={6} fill="#3B1A12"/><Rect x={88} y={164} width={22} height={6} fill="#3B1A12"/>
  <Path d="M18 20 h44 q8 0 8 8 v20 q0 8 -8 8 h-26 l-10 9 v-9 h-8 q-8 0 -8 -8 v-20 q0 -8 8 -8z" fill="#FFF1EA"/>
  <SvgText x={40} y={47} fontSize={24} fontWeight="800" fill="#8E2433" textAnchor="middle">あ</SvgText>
 </G>},
 // 전기공사기사: 변압기, 전선, 번개
 'speaking:electrical-engineer':{sky:'#7A4A0A',ground:'#93600F',ink:'#FFF4D6',badge:'#F3B53C',animal:'C14',draw:()=><G>
  <Line x1={-20} y1={34} x2={140} y2={44} stroke="#3D2A06" strokeWidth={2.5}/><Line x1={-20} y1={46} x2={140} y2={56} stroke="#3D2A06" strokeWidth={2.5}/>
  <Rect x={48} y={30} width={8} height={140} fill="#5A3B0C"/><Rect x={30} y={40} width={44} height={6} rx={2} fill="#5A3B0C"/>
  <Rect x={18} y={84} width={46} height={58} rx={6} fill="#C9CED6" stroke="#3D2A06" strokeWidth={3}/>
  {[0,1,2].map(i=><Rect key={i} x={24} y={94+i*14} width={34} height={6} rx={2} fill="#8E949E"/>)}
  <Rect x={24} y={76} width={8} height={10} rx={2} fill="#3D2A06"/><Rect x={50} y={76} width={8} height={10} rx={2} fill="#3D2A06"/>
  <Path d="M100 60 l-20 40 h16 l-10 34 l28 -46 h-16 l12 -28z" fill="#F3B53C" stroke="#FFF4D6" strokeWidth={2} strokeLinejoin="round"/>
 </G>},
 // 삶과 생각: 창가 화분, 하트
 'speaking:life':{sky:'#7E3A62',ground:'#94507A',ink:'#FFE9F0',badge:'#F2A7B8',animal:'C13',draw:()=><G>
  <Rect x={12} y={24} width={88} height={92} rx={6} fill="#F7D9E3" stroke="#4A1D3F" strokeWidth={3}/>
  <Line x1={56} y1={24} x2={56} y2={116} stroke="#4A1D3F" strokeWidth={3}/><Line x1={12} y1={70} x2={100} y2={70} stroke="#4A1D3F" strokeWidth={3}/>
  <Circle cx={34} cy={46} r={10} fill="#FFF3C9"/>
  <Rect x={4} y={116} width={110} height={8} rx={3} fill="#4A1D3F"/>
  <Path d="M38 116 l4 -26 h28 l4 26z" fill="#C8553D"/>
  <Path d="M56 90 v-22" stroke="#4E8A4A" strokeWidth={4} strokeLinecap="round"/><Path d="M56 76 q-14 -2 -16 -14 q14 0 16 14z" fill="#7FB069"/><Path d="M56 72 q12 -4 16 -16 q-14 2 -16 16z" fill="#7FB069"/>
  <Path d="M94 140 q-14 -10 -14 -20 q0 -8 8 -8 q4 0 6 4 q2 -4 6 -4 q8 0 8 8 q0 10 -14 20z" fill="#F2A7B8"/>
 </G>},
 // 영어 면접 꼬리 질문: 이력서 한 장, 말풍선 A (초록)
 'speaking:english-interview':{sky:'#245E3E',ground:'#2F7D4F',ink:'#EAFBEF',badge:'#9FE0A8',animal:'C12',draw:()=><G>
  <Rect x={14} y={52} width={64} height={86} rx={5} fill="#F7FFF8" stroke="#0F3A24" strokeWidth={3}/>
  <Circle cx={30} cy={70} r={8} fill="#9FE0A8"/><Line x1={44} y1={66} x2={68} y2={66} stroke="#0F3A24" strokeWidth={3} strokeLinecap="round"/><Line x1={44} y1={75} x2={62} y2={75} stroke="#9AB5A2" strokeWidth={3} strokeLinecap="round"/>
  {[0,1,2,3].map(i=><Line key={i} x1={22} y1={92+i*11} x2={i===1?54:70} y2={92+i*11} stroke={i===1?'#E07A5F':'#9AB5A2'} strokeWidth={3} strokeLinecap="round"/>)}
  <Path d="M64 14 h48 q8 0 8 8 v22 q0 8 -8 8 h-22 l-12 10 v-10 h-14 q-8 0 -8 -8 v-22 q0 -8 8 -8z" fill="#9FE0A8"/>
  <SvgText x={88} y={42} fontSize={24} fontWeight="900" fill="#0F3A24" textAnchor="middle">A</SvgText>
 </G>},
 // 기타: 물음표 말풍선
 'speaking:other':{sky:'#3A3A46',ground:'#4A4A58',ink:'#FFFFFF',badge:'#B9B9C6',animal:'C09',draw:()=><G>
  <Path d="M16 30 h80 q12 0 12 12 v40 q0 12 -12 12 h-46 l-18 16 v-16 h-16 q-12 0 -12 -12 v-40 q0 -12 12 -12z" fill="#F4F4F8"/>
  <SvgText x={56} y={80} fontSize={48} fontWeight="900" fill="#3A3A46" textAnchor="middle">?</SvgText>
  <Circle cx={24} cy={140} r={8} fill="#B9B9C6"/><Circle cx={46} cy={156} r={5} fill="#B9B9C6"/>
 </G>},
 // 내 질문 묶음: 겹쳐 쌓인 카드 묶음
 'speaking:pack':{sky:'#1E4A66',ground:'#28607F',ink:'#EAF8FF',badge:'#5EC8FF',animal:'C17',draw:()=><G>
  <Rect x={22} y={44} width={80} height={56} rx={8} fill="#2E6F95" transform="rotate(-10 62 72)"/>
  <Rect x={22} y={54} width={80} height={56} rx={8} fill="#5EC8FF" transform="rotate(-4 62 82)"/>
  <Rect x={22} y={66} width={80} height={56} rx={8} fill="#EAF8FF" stroke="#0B1A24" strokeWidth={2.5}/>
  <Line x1={32} y1={84} x2={90} y2={84} stroke="#0B1A24" strokeWidth={3} strokeLinecap="round"/><Line x1={32} y1={96} x2={78} y2={96} stroke="#7FA9C2" strokeWidth={3} strokeLinecap="round"/><Line x1={32} y1={108} x2={84} y2={108} stroke="#7FA9C2" strokeWidth={3} strokeLinecap="round"/>
  <Circle cx={100} cy={30} r={12} fill="#EAF8FF"/><Path d="M100 23 v14 M93 30 h14" stroke="#1E4A66" strokeWidth={3} strokeLinecap="round"/>
 </G>},
 // 인성 면접: 표지는 검은 고양이 그림(assets/speaking-covers). 여기는 배경 색만 쓴다.
 'speaking:personality-interview':{sky:'#4A3424',ground:'#6B4E36',ink:'#FFFFFF',badge:'#E8C9A0',animal:'C05',draw:()=><G/>},
 // 내 프로젝트 설명: 표지는 검은 고양이 그림(assets/speaking-covers). 여기는 배경 색만 쓴다.
 'speaking:my-project':{sky:'#2B1F4F',ground:'#41307A',ink:'#FFFFFF',badge:'#A98BFF',animal:'C05',draw:()=><G/>},
 // 오늘 있었던 일: 표지는 검은 고양이 그림(assets/speaking-covers). 여기는 배경 색만 쓴다.
 'speaking:today-story':{sky:'#4A2410',ground:'#6E3818',ink:'#FFFFFF',badge:'#FFB070',animal:'C05',draw:()=><G/>},
 // 1분 발표: 표지는 검은 고양이 그림(assets/speaking-covers). 여기는 배경 색만 쓴다.
 'speaking:one-minute':{sky:'#4A1414',ground:'#6E1E1E',ink:'#FFFFFF',badge:'#FF7A6B',animal:'C05',draw:()=><G/>},
 // 영상 요약: 표지는 검은 고양이 그림(assets/speaking-covers). 여기는 배경 색만 쓴다.
 'speaking:video-summary':{sky:'#1A0A0A',ground:'#3A1010',ink:'#FFFFFF',badge:'#FF3B3B',animal:'C05',draw:()=><G/>},
 // 모르는 주제(지운 묶음 등): 마이크
 'speaking:default':{sky:'#2B3440',ground:'#38434F',ink:'#FFFFFF',badge:'#5EC8FF',animal:'C05',draw:()=><G>
  <Rect x={44} y={40} width={36} height={60} rx={18} fill="#D8DEEA"/>{[0,1,2].map(i=><Line key={i} x1={50} y1={58+i*12} x2={74} y2={58+i*12} stroke="#9AA5BD" strokeWidth={3}/>)}
  <Path d="M34 86 q0 32 28 32 q28 0 28 -32" stroke="#D8DEEA" strokeWidth={5} fill="none"/><Rect x={59} y={118} width={6} height={20} fill="#D8DEEA"/><Rect x={42} y={138} width={40} height={8} rx={4} fill="#D8DEEA"/>
  {[0,1].map(i=><Path key={i} d={`M${100+i*10} ${56-i*6} a${18+i*10} ${18+i*10} 0 0 1 0 ${44+i*14}`} stroke="#5EC8FF" strokeOpacity={0.9-i*0.3} strokeWidth={4} fill="none" strokeLinecap="round"/>)}
 </G>},
};
/** 주제 id → 표지 키. 내 질문 묶음(pack-…)은 묶음 표지, 모르는 주제는 기본(마이크) 표지. */
export function speakingCoverId(topicId:string|undefined):string{
 if(!topicId)return 'speaking:default';
 if(topicId.startsWith('pack-'))return 'speaking:pack';
 const key=SPEAKING_COVER_PREFIX+topicId.split('@')[0];
 return speakingCoverScenes[key]?key:'speaking:default';
}
