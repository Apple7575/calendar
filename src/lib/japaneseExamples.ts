import type {Word} from './routineModel';

export type JapaneseExample={ja:string;ko:string};

const examples:Readonly<Record<string,readonly JapaneseExample[]>>={
 改札:[{ja:'改札の前で待っています。',ko:'개찰구 앞에서 기다리고 있어요.'},{ja:'切符を持って改札を通ります。',ko:'표를 들고 개찰구를 통과해요.'}],
 切符:[{ja:'駅で切符を買いました。',ko:'역에서 표를 샀어요.'},{ja:'切符はどこで買えますか。',ko:'표는 어디에서 살 수 있나요?'}],
 予定:[{ja:'明日の予定を教えてください。',ko:'내일 일정을 알려 주세요.'},{ja:'雨なので予定を変えました。',ko:'비가 와서 일정을 바꿨어요.'}],
 約束:[{ja:'友達と会う約束をしました。',ko:'친구와 만나기로 약속했어요.'},{ja:'約束の時間より早く着きました。',ko:'약속 시간보다 일찍 도착했어요.'}],
 練習:[{ja:'発表の前に何度も練習しました。',ko:'발표 전에 여러 번 연습했어요.'},{ja:'毎朝、日本語の発音を練習しています。',ko:'매일 아침 일본어 발음을 연습하고 있어요.'}],
 図書館:[{ja:'図書館で日本語の本を借りました。',ko:'도서관에서 일본어 책을 빌렸어요.'},{ja:'宿題があるので図書館へ行きます。',ko:'숙제가 있어서 도서관에 가요.'}],
};

export function extraJapaneseExamples(word:Word,deckWords:readonly Word[],matches:(sentence:string,word:string)=>unknown):JapaneseExample[]{
 const headword=word.fields?.Word?.trim();
 if(!headword)return [];
 const seen=new Set([word.fields?.Sentence?.trim()]);
 const out:JapaneseExample[]=[];
 for(const example of examples[headword]??[]){if(!seen.has(example.ja)){seen.add(example.ja);out.push(example)}}
 for(const card of deckWords){
  if(out.length===3)break;
  const ja=card.fields?.Sentence?.trim(),ko=card.fields?.Sentence_Meaning?.trim();
  if(!ja||!ko||seen.has(ja)||!matches(ja,headword))continue;
  seen.add(ja);out.push({ja,ko});
 }
 return out;
}
