/**
 * Topics of the speaking tab. To add or rename one, change a row here and nothing else.
 * - questions: asked word for word, and the AI never rewrites them.
 * - aiBrief, with no questions: the AI writes the question from this brief.
 * - askTopic: the user types what to talk about, and the AI writes the question from that. ask sets that field's label, example and length.
 * - language: what is spoken and recognised. charWeight counts its characters more or less (see below), rounded down.
 * - coach: 'reflect' is for questions with no right answer. missedLabel names the gap in the AI's reply. notice is a small line.
 * - languages: the topic can be practised in these languages (the first is the default). The chosen one is a per-topic setting
 *   (speakingArchive topicLanguage) and a record keeps it in its topic id, 'today-story@ja-JP' (see topicVariantId).
 * Answer guides and question-scope chips per topic live in supabase/functions/_shared/speakingGuides.ts.
 */
/** English letters come about twice as fast as Korean characters, so a letter counts half. */
export const ENGLISH_CHAR_WEIGHT=.5;
export type SpeakingLanguage='ko-KR'|'ja-JP'|'en-US';
export type SpeakingTopic={id:string;title:string;description:string;questions?:readonly string[];aiBrief?:string;askTopic?:boolean;ask?:{label:string;placeholder:string;maxLength:number};language?:SpeakingLanguage;charWeight?:number;coach?:'reflect';missedLabel?:string;notice?:string;/** 첫 화면 표지 타일 아래 짧은 설명 */caption?:string;languages?:readonly SpeakingLanguage[]};
export const SPEAKING_TOPICS:readonly SpeakingTopic[]=[
 {id:'executive-interview',title:'임원 면접',description:'임원 면접에서 받는 질문에 말로 답해 봐요',questions:[
  'AI가 개발 업무를 대체하는 상황에서 개발자의 역할은 무엇이라고 보십니까',
  '조직 내에서 다른 팀이나 부서가 협력하는 과정에서 발생한 어려움을 해결한 경험이 있나요?',
  '지원 직무에 필요한 역량 중 어떤 부분에서 특히 강점을 발휘할 수 있을지 설명해 주세요.',
  '업무 방식이 다른 상사/팀원과의 의견 차이를 좁히기 위해 노력했던 경험이 있나요?',
  '당신의 강점을 지원 직무에서 어떻게 활용할 수 있을지 설명해 주세요.',
 ]},
 {id:'personality-interview',caption:'AI가 질문해요',title:'인성 면접',description:'회사 인성 면접에서 받는 질문에 말로 답해요',aiBrief:"A Korean company personality interview (인성 면접) question in polite Korean: a behavioral or values question about the speaker's own experience or attitude, such as teamwork and conflict, failure, growth, values, motivation or pressure. A new question each time."},
 {id:'tech-interview',caption:'AI가 질문해요',title:'기술 면접',description:'개발 직군 기술 면접 질문에 설명해 봐요',aiBrief:'Technical interview question for a software developer: fundamentals, design decisions or trade-offs, asked so it can be explained out loud.'},
 /** Spoken Japanese packs more into each character and a learner goes slowly, so a character counts double toward the same steps. */
 {id:'japanese',caption:'글자 2배 인정',title:'일본어 말하기',description:'일본어로 묻고 일본어로 답해요',language:'ja-JP',charWeight:2,aiBrief:'A short, everyday spoken question written in Japanese for a Korean learner at about JLPT N3 level, answerable in a few sentences.'},
 {id:'electrical-engineer',caption:'실기 개념 설명',title:'전기공사기사',description:'실기 공부한 내용을 말로 설명해요',aiBrief:'A question asking to explain a concept for the Korean electrical construction engineer (전기공사기사) practical exam, such as wiring methods, calculations, or inspection standards.',notice:'AI가 만든 질문이라 내용이 틀릴 수 있어요.'},
 {id:'life',caption:'사랑, 행복, 성숙함',title:'삶과 생각',description:'사랑, 행복, 성숙함 같은 주제를 말로 풀어 봐요',coach:'reflect',missedLabel:'더 생각해 볼 관점',aiBrief:'An open reflective question about life, such as love, happiness or maturity. It has no right answer and is not about personal problems.'},
 /**
  * English interview (idea #15, changed 11/16): no résumé line any more; the AI asks as a US or Australian hiring interviewer,
  * and the scope chips (인성·기술·지원 동기·상황 대처, none = mixed) pick the kind. Questions saved from the résumé-line version stay
  * valid answers of this topic. English letters come about twice as fast as Korean characters (a learner's ~100 words a minute
  * is ~450 letters, against ~200 Korean characters), so a letter counts half.
  */
 {id:'english-interview',caption:'AI가 질문해요',title:'영어 면접',description:'미국·호주 면접관이 묻는 질문에 영어로 답해요',language:'en-US',charWeight:ENGLISH_CHAR_WEIGHT,aiBrief:"Write the question in English, as a US or Australian hiring interviewer would ask it: a behavioral question about a time the speaker did something, a technical explanation, motivation for the role, or a situational question. The scope areas pick the kind (인성 = behavioral, 기술 = technical explanation, 지원 동기 = motivation, 상황 대처 = situational); with none, pick any kind. One or two short sentences in plain English."},
 /** The AI asks follow-ups about the 1-3 short project notes saved for this topic (speakingArchive topicProjects); they are sent with each question request. */
 {id:'my-project',caption:'프로젝트로 꼬리 질문',title:'내 프로젝트 설명',description:'내 프로젝트를 면접관 꼬리 질문에 답하며 설명해요',aiBrief:"An interview follow-up question in polite Korean about one of the speaker's own projects (given as projects): how it is built, why a technology was chosen, a problem solved, results in numbers, teamwork, or what they would build differently."},
 {id:'today-story',caption:'하루를 말로 정리',title:'오늘 있었던 일',description:'오늘 있었던 일을 말로 정리해요',coach:'reflect',missedLabel:'더 말해 볼 것',languages:['ko-KR','ja-JP','en-US'],aiBrief:"A short reflective question in polite Korean about the speaker's own day today, such as the most memorable moment, something put off and why, or a small joy. It has no right answer and is not about personal problems."},
 {id:'one-minute',caption:'결론부터 1분',title:'1분 발표',description:'주제 하나를 결론부터 1분 동안 말해요',aiBrief:'A topic for a one-minute talk, in polite Korean: an everyday or work question with two sides or something to explain, such as the pros and cons of remote work, asking the speaker to give a view and explain it in one minute.'},
 {id:'other',caption:'주제를 직접 적어요',title:'기타',description:'말하고 싶은 주제를 직접 적어요',askTopic:true},
];
const VARIANT_BRIEF:Partial<Record<SpeakingLanguage,(brief:string)=>string>>={
 'ja-JP':b=>b.replace('in polite Korean','written in simple, natural Japanese for a Korean learner at about JLPT N3 level'),
 'en-US':b=>b.replace('in polite Korean','written in simple, natural English'),
};
/** 'today-story@ja-JP' → the topic in that language: same title, guide and scope; language, character weight and brief follow it. */
function variant(id:string):SpeakingTopic|undefined{
 const i=id.indexOf('@');if(i<=0)return undefined;
 const base=SPEAKING_TOPICS.find(t=>t.id===id.slice(0,i)),lang=id.slice(i+1) as SpeakingLanguage;
 if(!base?.languages?.includes(lang)||lang===base.languages[0])return undefined;
 return {...base,id,language:lang,charWeight:lang==='ja-JP'?2:lang==='en-US'?ENGLISH_CHAR_WEIGHT:undefined,...(base.aiBrief?{aiBrief:VARIANT_BRIEF[lang]?.(base.aiBrief)??base.aiBrief}:{})};
}
export const speakingTopic=(id:string)=>SPEAKING_TOPICS.find(t=>t.id===id)??variant(id);
/** The topic id a session and its records use for the chosen language: the plain id for the default language. */
export function topicVariantId(id:string,language?:SpeakingLanguage):string{
 const t=SPEAKING_TOPICS.find(x=>x.id===id);
 return t?.languages&&language&&language!==t.languages[0]&&t.languages.includes(language)?id+'@'+language:id;
}
/** How strongly a topic's characters count. Broken or missing means 1. */
export const speakingCharWeight=(id:string)=>speakingTopic(id)?.charWeight??(id.startsWith('pack-en-')?ENGLISH_CHAR_WEIGHT:1);
