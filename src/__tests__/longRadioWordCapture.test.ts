import {emptyData} from '../lib/routineModel';
import {addMyWord} from '../lib/myWords';
import {getRadioWordPreview,radioWordMeaning,readRadioSelection,saveRadioWord} from '../features/routine/longRadioWordCapture';
import type {LongProgram} from '../lib/longRadio';

const program:LongProgram={id:'n2-fixture',title:'가짜 이야기',words:[{word:'約束',reading:'やくそく',meaning:'약속',firstSentence:1},{word:'明日',reading:'あした',meaning:'내일',firstSentence:2}],sentences:[{id:1,ja:'明日の約束を忘れました。',ko:'이것은 문장 전체 번역이에요.'},{id:2,ja:'明日も会いましょう。'}]};
const source={program,index:0};

test('native UTF-16 selection reads only a valid original range, including supplementary characters',()=>{
 expect(readRadioSelection('猫🐈と約束',4,6)).toBe('約束');
 for(const [start,end] of [[-1,2],[0,99],[2,3],[1,2],[2,1],[0,0],[NaN,1],[.5,1]])expect(readRadioSelection('猫🐈と約束',start,end)).toBeNull();
 expect(readRadioSelection('a'.repeat(101),0,101)).toBeNull();
});
test('only an exact word from this sentence dictionary supplies a meaning; never sentence translation',()=>{
 expect(radioWordMeaning(source,'約束')).toBe('약속');
 expect(radioWordMeaning(source,'明日')).toBe(''); // dictionary meaning belongs to another sentence
 expect(radioWordMeaning(source,'忘れ')).toBe('');
 expect(radioWordMeaning(source,'約')).toBe('');
});
test('preview requires a word inside this original and an honestly supplied meaning without writing',()=>{
 const d=emptyData(),before=JSON.stringify(d);
 expect(getRadioWordPreview(d,source,' 約束 ','약속')).toMatchObject({front:'約束',back:'약속',sentence:program.sentences[0].ja,title:program.title});
 for(const [front,back] of [['猫','고양이'],['約束',''],['','뜻'],['約束','x'.repeat(301)]])expect(()=>getRadioWordPreview(d,source,front,back)).toThrow();
 expect(()=>getRadioWordPreview(d,{program,index:99},'約束','약속')).toThrow();
 expect(JSON.stringify(d)).toBe(before);
});
test('active duplicates in any deck are blocked, including NFC equivalent terms; inactive words are not changed',()=>{
 const d=addMyWord(emptyData(),'約束','약속');
 expect(()=>saveRadioWord(d,source,'約束','다른 뜻')).toThrow(/이미/);
 const other={...emptyData(),words:[{...d.words[0],deckId:'other',front:'different',fields:{Word:'約束'}}]};
 expect(()=>saveRadioWord(other as any,source,'約束','약속')).toThrow(/이미/);
 const nfc={...emptyData(),words:[{...d.words[0],front:'か\u3099'}]};
 expect(()=>saveRadioWord(nfc,{program:{...program,sentences:[{id:1,ja:'が'}]},index:0},'が','뜻')).toThrow(/이미/);
 const inactive={...d,words:d.words.map(w=>({...w,active:false}))};
 expect(saveRadioWord(inactive,source,'約束','약속').words).toHaveLength(2);
});
test('reuses my-word storage only; unrelated records and reward data keep their identity',()=>{
 const d=emptyData(),before=JSON.stringify(d),saved=saveRadioWord(d,source,'約束','약속');
 expect(saved.words).toHaveLength(1);expect(saved.words[0]).toMatchObject({front:'約束',back:'약속'});
 for(const key of Object.keys(d) as (keyof typeof d)[])if(key!=='words'&&key!=='decks')expect(saved[key]).toBe(d[key]);
 expect(JSON.stringify(d)).toBe(before);
 expect(()=>saveRadioWord(saved,source,'約束','약속')).toThrow(/이미/);
});
