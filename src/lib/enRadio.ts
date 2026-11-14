// 영어 긴 라디오(대표님 11/13): B2 · C1 · C2 각 5편. 대본은 assets/radio/en/en-*.json, 문장·단어 음성은 enRadioAudio.
// 플레이어·대본 화면은 일본어 라디오와 같은 것을 쓴다. LongSentence.ja는 "원문" 칸이라 영어 문장도 여기에 넣는다.
import enB2 from '../../assets/radio/en/en-b2.json';
import enC1 from '../../assets/radio/en/en-c1.json';
import enC2 from '../../assets/radio/en/en-c2.json';
import type {LongProgram,N2SentenceRow,PrepWord} from './longRadio';

export const EN_LEVELS=['B2','C1','C2'] as const;
export type EnLevel=typeof EN_LEVELS[number];
type EnSentence={id:number;p:number;en:string;ko:string};
type EnWord={word:string;meaning:string;pos:string;example:{en:string;ko:string};sentence:number};
type EnProgramRaw={id:string;title:string;subtitle:string;sentences:EnSentence[];words:EnWord[]};
type EnFile={level:string;programs:EnProgramRaw[]};

/** 표지: 기존 라디오 그림을 난이도별로 다르게 돌려 쓴다(영어 전용 그림은 나중에). */
const COVERS:Record<EnLevel,string[]>={B2:['n2-02','n2-07','n2-10','n2-06','n2-09'],C1:['n2-04','n2-01','n2-08','n2-03','n2-05'],C2:['n2-05','n2-03','n2-08','n2-01','n2-04']};
export const EN_COLLECTION:Record<EnLevel,{id:string;title:string;description:string;cover:string}>={
 B2:{id:'en-b2',title:'영어 긴 라디오 · B2',description:'일상 이야기를 자연스러운 영어로 들어요.',cover:'n2-02'},
 C1:{id:'en-c1',title:'영어 긴 라디오 · C1',description:'생각할 거리를 깊이 있는 영어로 들어요.',cover:'n2-04'},
 C2:{id:'en-c2',title:'영어 긴 라디오 · C2',description:'원어민 수준의 에세이형 영어로 들어요.',cover:'n2-05'},
};
const CHARS_PER_SECOND=14;
const pad=(n:number,w=3)=>String(n).padStart(w,'0');
export const enSentenceId=(pid:string,n:number)=>`${pid}.s${pad(n)}`;
export const enSentenceAudioKey=(pid:string,n:number)=>`${pid}/s${pad(n)}`;

export function enLongProgram(level:EnLevel,p:EnProgramRaw,index:number):LongProgram{
 const sentences=p.sentences.map(s=>({id:enSentenceId(p.id,s.id),ja:s.en,ko:s.ko,audio:enSentenceAudioKey(p.id,s.id),paragraph:s.p}));
 const words=p.words.map(w=>({word:w.word,reading:'',meaning:w.meaning,firstSentence:enSentenceId(p.id,w.sentence)}));
 const durationSeconds=Math.round(p.sentences.reduce((n,s)=>n+s.en.length,0)/CHARS_PER_SECOND);
 return {id:p.id,title:p.title,subtitle:p.subtitle,unit:'문장',lang:'en',level,cover:COVERS[level][index%5],durationSeconds,words,sentences};
}
export function enRows(p:EnProgramRaw):N2SentenceRow[]{
 return p.sentences.map(s=>({id:enSentenceId(p.id,s.id),n:s.id,paragraph:s.p,ja:s.en,ko:s.ko,audio:enSentenceAudioKey(p.id,s.id)}));
}
export function enPrep(p:EnProgramRaw):PrepWord[]{
 return p.words.map((w,i)=>{const n=pad(i+1,2);return {id:`${p.id}.w${n}`,word:w.word,reading:'',meaning:w.meaning,pos:w.pos,surface:w.word,sentenceId:enSentenceId(p.id,w.sentence),
  example:{ja:w.example.en,ko:w.example.ko},audio:{word:`en-prep/${p.id}/w${n}`,example:`en-prep/${p.id}/e${n}`,sentence:enSentenceAudioKey(p.id,w.sentence)}}});
}
const FILES:[EnLevel,EnFile][]=[['B2',enB2 as EnFile],['C1',enC1 as EnFile],['C2',enC2 as EnFile]];
export const EN_PROGRAMS:LongProgram[]=FILES.flatMap(([level,f])=>f.programs.map((p,i)=>enLongProgram(level,p,i)));
export const EN_ROWS:Record<string,N2SentenceRow[]>=Object.fromEntries(FILES.flatMap(([,f])=>f.programs.map(p=>[p.id,enRows(p)])));
export const EN_PREP:Record<string,PrepWord[]>=Object.fromEntries(FILES.flatMap(([,f])=>f.programs.map(p=>[p.id,enPrep(p)])));
