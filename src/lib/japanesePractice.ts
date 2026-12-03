import {getDay,JAPANESE_RECITATION_MINUTES,withDay,type RoutineData,type Word} from './routineModel';

type ScriptLine={ja:string;reading:string;ko:string};
const line=(ja:string,reading:string,ko:string):ScriptLine=>({ja,reading,ko});
const scripts=[
 {id:'station',title:'역에서 길을 묻기',lines:[
  line('すみません。','すみません','실례합니다.'),
  line('駅はどこですか。','えきはどこですか','역은 어디예요?'),
  line('歩いて何分ですか。','あるいてなんぷんですか','걸어서 몇 분이에요?'),
  line('ここから近いですね。','ここからちかいですね','여기에서 가깝네요.'),
  line('教えてくれてありがとうございます。','おしえてくれてありがとうございます','알려 주셔서 감사합니다.'),
 ]},
 {id:'cafe',title:'카페에서 주문하기',lines:[
  line('こんにちは。','こんにちは','안녕하세요.'),
  line('温かいお茶をください。','あたたかいおちゃをください','따뜻한 차를 주세요.'),
  line('砂糖はいりません。','さとうはいりません','설탕은 필요 없어요.'),
  line('ここで飲みます。','ここでのみます','여기에서 마실게요.'),
  line('お会計をお願いします。','おかいけいをおねがいします','계산해 주세요.'),
 ]},
 {id:'morning',title:'나의 아침',lines:[
  line('朝七時に起きます。','あさしちじにおきます','아침 일곱 시에 일어나요.'),
  line('まず水を飲みます。','まずみずをのみます','먼저 물을 마셔요.'),
  line('窓を開けます。','まどをあけます','창문을 열어요.'),
  line('朝ご飯を食べます。','あさごはんをたべます','아침을 먹어요.'),
  line('それから家を出ます。','それからいえをでます','그다음 집을 나서요.'),
 ]},
 {id:'weekend',title:'주말 약속 잡기',lines:[
  line('土曜日は空いていますか。','どようびはあいていますか','토요일에 시간 있어요?'),
  line('一緒に映画を見ませんか。','いっしょにえいがをみませんか','같이 영화 볼래요?'),
  line('午後なら時間があります。','ごごならじかんがあります','오후라면 시간 있어요.'),
  line('駅の前で会いましょう。','えきのまえであいましょう','역 앞에서 만나요.'),
  line('楽しみにしています。','たのしみにしています','기대하고 있어요.'),
 ]},
 {id:'store',title:'가게에서 물건 고르기',lines:[
  line('これを見てもいいですか。','これをみてもいいですか','이걸 봐도 될까요?'),
  line('他の色はありますか。','ほかのいろはありますか','다른 색이 있나요?'),
  line('青い色が好きです。','あおいいろがすきです','파란색을 좋아해요.'),
  line('値段はいくらですか。','ねだんはいくらですか','가격이 얼마예요?'),
  line('では、これにします。','ではこれにします','그럼 이걸로 할게요.'),
 ]},
 {id:'library',title:'도서관에서 책 빌리기',lines:[
  line('日本語の本を探しています。','にほんごのほんをさがしています','일본어 책을 찾고 있어요.'),
  line('短い話を読みたいです。','みじかいはなしをよみたいです','짧은 이야기를 읽고 싶어요.'),
  line('この本を借りてもいいですか。','このほんをかりてもいいですか','이 책을 빌려도 되나요?'),
  line('いつまでに返しますか。','いつまでにかえしますか','언제까지 반납하면 되나요?'),
  line('来週持ってきます。','らいしゅうもってきます','다음 주에 가져올게요.'),
 ]},
 {id:'study',title:'오늘 공부 이야기',lines:[
  line('今日は新しい単語を覚えました。','きょうはあたらしいたんごをおぼえました','오늘은 새 단어를 외웠어요.'),
  line('最初は少し難しかったです。','さいしょはすこしむずかしかったです','처음에는 조금 어려웠어요.'),
  line('例文を声に出して読みました。','れいぶんをこえにだしてよみました','예문을 소리 내서 읽었어요.'),
  line('だんだん言えるようになりました。','だんだんいえるようになりました','점점 말할 수 있게 됐어요.'),
  line('明日も練習します。','あしたもれんしゅうします','내일도 연습할 거예요.'),
 ]},
];

export function dailyScript(day:string){
 const epochDay=Math.floor(Date.parse(`${day}T00:00:00Z`)/86400000);
 return scripts[Number.isFinite(epochDay)?((epochDay%scripts.length)+scripts.length)%scripts.length:0];
}

const spokenForm=(value:string)=>value.normalize('NFKC')
 .replace(/[\p{P}\p{Z}\s]/gu,'')
 .replace(/[ァ-ヶ]/g,char=>String.fromCharCode(char.charCodeAt(0)-96))
 .replace(/7(?=時)/g,'七');

// Readings for the authored scripts. Alternate each written token independently so
// recognition such as「今日はあたらしい単語を覚えました」counts as the same line.
const scriptReadings:Readonly<Record<string,string>>={
 駅:'えき',歩:'ある',何分:'なんぷん',近:'ちか',教:'おし',温:'あたた',茶:'ちゃ',砂糖:'さとう',飲:'の',会計:'かいけい',願:'ねが',
 七時:'しちじ',起:'お',水:'みず',窓:'まど',開:'あ',朝:'あさ',飯:'はん',食:'た',家:'いえ',出:'で',
 土曜日:'どようび',空:'あ',一緒:'いっしょ',映画:'えいが',見:'み',午後:'ごご',時間:'じかん',前:'まえ',会:'あ',楽:'たの',
 他:'ほか',色:'いろ',青:'あお',好:'す',値段:'ねだん',日本語:'にほんご',本:'ほん',探:'さが',短:'みじか',話:'はなし',読:'よ',借:'か',返:'かえ',来週:'らいしゅう',持:'も',
 今日:'きょう',新:'あたら',単語:'たんご',覚:'おぼ',最初:'さいしょ',少:'すこ',難:'むずか',例文:'れいぶん',声:'こえ',言:'い',明日:'あした',練習:'れんしゅう',
};

export function scriptSpeechLines(script:ReturnType<typeof dailyScript>):string[][]{
 return script.lines.map(line=>{
  let choices=[''];
  for(const part of spokenForm(line.ja).match(/朝(?=七時)|来週(?=持)|\p{Script=Han}+|[^\p{Script=Han}]+/gu)??[]){
   const reading=scriptReadings[part];
   choices=reading?choices.flatMap(prefix=>[prefix+part,prefix+reading]):choices.map(prefix=>prefix+part);
  }
  return [...choices,line.reading];
 });
}

/** Match the selected lines in order. Each line may be recognized in its written form or entirely in kana. */
export function matchJapaneseSpeech(transcript:string,lines:readonly (readonly string[])[]):boolean{
 const spoken=spokenForm(transcript);
 if(!spoken||!lines.length)return false;
 let offsets=[0];
 for(const variants of lines){
  const forms=[...new Set(variants.map(spokenForm).filter(Boolean))];
  offsets=[...new Set(offsets.flatMap(offset=>forms.filter(value=>spoken.startsWith(value,offset)).map(value=>offset+value.length)))];
  if(!offsets.length)return false;
 }
 return offsets.includes(spoken.length);
}

export function saveJapaneseRecitation(data:RoutineData,day:string,scriptId:string,transcript:string):RoutineData{
 const script=dailyScript(day);
 if(getDay(data,day).japaneseRecitation===script.id||script.id!==scriptId||!matchJapaneseSpeech(transcript,scriptSpeechLines(script)))return data;
 // The reward amount is saved with the matching attempt. Older completion-only rows don't pay.
 return withDay(data,day,current=>({...current,japaneseRecitation:script.id,bonus:{...current.bonus,japaneseRecitation:JAPANESE_RECITATION_MINUTES}}));
}

export function japanesePracticeWords(words:readonly Word[],day:string){
 const usable=words.filter(word=>word.kind!=='sentence'&&word.active!==false&&!word.suspended&&word.fields?.Word&&word.fields.Word_Meaning);
 const unique=[...new Map(usable.map(word=>[word.fields!.Word,word])).values()];
 if(unique.length<=5)return unique;
 const dayNumber=Number(day.replace(/-/g,''));
 const start=(Number.isSafeInteger(dayNumber)&&dayNumber>=0?dayNumber*5:0)%unique.length;
 return [...unique.slice(start,start+5),...unique.slice(0,Math.max(0,start+5-unique.length))];
}
