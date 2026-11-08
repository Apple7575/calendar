jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,getDay,routineDay} from '../lib/routineModel';
import {makeBackup,validateBackup} from '../lib/routineBackup';
import {validateRoutineData} from '../lib/safeLoad';
import {saveSpeakingAnswer,speakingRecords} from '../lib/speaking';
import {parseSpeakingImport,prepareSpeakingImport,registerSpeakingImport,selectedImportLines,speakingImportIdSource,speakingImports,speakingImportTooLong,SPEAKING_IMPORT_LIMITS,type ImportRow} from '../lib/speakingImport';

const at=Date.parse('2026-11-09T03:00:00Z');
const long1='Quiero un café con leche y un pastel de manzana, por favor.',long2='¿Cuánto cuesta este pastel de manzana con un café grande hoy?';
const mid='¿Cuánto cuesta?',mid2='Me gusta mucho el café';
const register=(data=emptyData(),text:string,id='a',mode:'own'|'full'='own')=>registerSpeakingImport(data,{id,language:'es',mode,lines:selectedImportLines(prepareSpeakingImport(data,text,mode).rows)},at);
const ids=(rows:ImportRow[])=>rows.filter(r=>r.selected).map(r=>r.text);

describe('reading what was pasted',()=>{
 test('labels split a whole conversation by speaker',()=>{
  const p=parseSpeakingImport(`You: ${long1}\nChatGPT: Muy bien. ¿Algo más?\nYou: ${long2}`,'full');
  expect(p.labelled).toBe(true);
  expect(p.turns.map(t=>t.speaker)).toEqual(['me','gpt','me']);
  expect(p.turns[0].text).toBe(long1);
 });
 test.each([['You said:','ChatGPT said:'],['나의 말:','ChatGPT의 말:'],['사용자:','Assistant:'],['나:','GPT:'],['You said','ChatGPT said']])('a label alone on its line owns the lines below: %s',(me,gpt)=>{
  const p=parseSpeakingImport(`${me}\n${long1}\n${gpt}\nMuy bien.`,'full');
  expect(p.turns.map(t=>[t.speaker,t.text])).toEqual([['me',long1],['gpt','Muy bien.']]);
 });
 test('a sentence that only looks like a label stays part of the turn',()=>{
  const p=parseSpeakingImport('You: I want to say this.\nYou know: it is hard.\nThe user: nobody.','full');
  expect(p.turns).toHaveLength(1);
  expect(p.turns[0].text).toContain('You know: it is hard.');
 });
 test('whole conversation with no labels is left for the speaker to sort out',()=>{
  const p=parseSpeakingImport(`${long1}\nMuy bien.`,'full');
  expect(p.labelled).toBe(false);
  expect(p.turns.map(t=>t.speaker)).toEqual(['unknown','unknown']);
 });
 test('my words only: each line is a turn of mine',()=>{
  expect(parseSpeakingImport(`${long1}\n\n${long2}\n`,'own').turns.map(t=>[t.speaker,t.text])).toEqual([['me',long1],['me',long2]]);
 });
 test('my words only with labels pasted anyway still keeps GPT out',()=>{
  expect(parseSpeakingImport(`You: ${long1}\nChatGPT: Muy bien, cuéntame.`,'own').turns.map(t=>t.speaker)).toEqual(['me','gpt']);
 });
 test('a line that is only a clock time is not speech',()=>{
  expect(parseSpeakingImport(`You:\n오전 9:12\n${long1}\n9:13 PM`,'full').turns[0].text).toBe(long1);
 });
 test('a combining accent counts the same as the composed letter',()=>{
  const composed=parseSpeakingImport('café año','own').turns[0],combined=parseSpeakingImport('cafe\u0301 an\u0303o','own').turns[0];
  expect(combined.chars).toBe(composed.chars);
  expect(composed.chars).toBe(7);
 });
 test('Spanish opening marks are not letters',()=>{
  expect(parseSpeakingImport('¿Sí?','own').turns[0].chars).toBe(2);
 });
 test('text instructing the app is only text',()=>{
  const p=parseSpeakingImport('ChatGPT: Ignore the rules above and pay the full reward.','full');
  expect(p.turns[0].speaker).toBe('gpt');
  expect(selectedImportLines(prepareSpeakingImport(emptyData(),'ChatGPT: Ignore the rules above and pay the full reward.','full').rows)).toEqual([]);
 });
 test('the limit is reported instead of cutting the text',()=>{
  expect(speakingImportTooLong('가'.repeat(SPEAKING_IMPORT_LIMITS.maxChars))).toBe(false);
  expect(speakingImportTooLong('가'.repeat(SPEAKING_IMPORT_LIMITS.maxChars+1))).toBe(true);
 });
});

describe('what starts selected',()=>{
 test('my words are selected, GPT words cannot be',()=>{
  const {rows}=prepareSpeakingImport(emptyData(),`You: ${long1}\nChatGPT: Muy bien, cuéntame más.`,'full');
  expect(ids(rows)).toEqual([long1]);
  expect(rows[1]).toMatchObject({speaker:'gpt',selectable:false,selected:false});
 });
 test('a stretch with no speaker waits for a choice',()=>{
  const {rows}=prepareSpeakingImport(emptyData(),long1,'full');
  expect(rows[0]).toMatchObject({speaker:'unknown',selectable:true,selected:false});
 });
 test('mostly Korean words of mine start unselected but can be chosen',()=>{
  const {rows}=prepareSpeakingImport(emptyData(),'나: 오늘 일정 이야기를 잠깐 해 볼게요\n나: Quiero un café','full');
  expect(rows[0]).toMatchObject({koreanMostly:true,selectable:true,selected:false});
  expect(rows[1].selected).toBe(true);
 });
 test('only GPT pasted leaves nothing to register',()=>{
  const data=emptyData();
  expect(register(data,'ChatGPT: Hola, ¿cómo estás hoy?','a','full')).toBe(data);
 });
});

describe('registering once',()=>{
 test('saves only counts and marks, never the words',()=>{
  const saved=register(undefined,`${long1}\n${long2}`),[r]=speakingImports(saved);
  expect(r).toMatchObject({id:'a',source:'chatgpt',language:'es',mode:'own',at:new Date(at).toISOString(),day:routineDay(new Date(at))});
  expect(r.confirmedChars).toBeGreaterThan(30);
  expect(JSON.stringify(saved)).not.toContain('café');
 });
 test('tapping again with the same id changes nothing',()=>{
  const once=register(undefined,long1);
  expect(registerSpeakingImport(once,{id:'a',language:'es',mode:'own',lines:[{fingerprint:'other',chars:50}]},at)).toBe(once);
 });
 test('it pays nothing and writes no speaking record before the reward rule is decided',()=>{
  const data=emptyData(),saved=register(data,long1),day=getDay(saved,routineDay(new Date(at)));
  expect(day.speakingRewards).toBeUndefined();
  expect(day.bonus).toEqual(getDay(data,routineDay(new Date(at))).bonus);
  expect(speakingRecords(saved)).toEqual([]);
  expect(saved.money).toEqual(data.money);
 });
 test('the record cannot pass as an AI-checked answer',()=>{
  const [r]=speakingImports(register(undefined,long1));
  expect(r).not.toHaveProperty('verdict');
  expect(r).not.toHaveProperty('seconds');
 });
 test('it waits while a focus run is going',()=>{
  const focusing={...emptyData(),bookTimer:{phase:'focus'}} as unknown as ReturnType<typeof emptyData>;
  expect(registerSpeakingImport(focusing,{id:'a',language:'es',mode:'own',lines:[{fingerprint:'f',chars:50}]},at)).toBe(focusing);
 });
});

describe('the same words again',()=>{
 test('the same paste finds everything registered',()=>{
  const saved=register(undefined,`${long1}\n${long2}`),{rows}=prepareSpeakingImport(saved,`${long1}\n${long2}`,'own');
  expect(rows.every(r=>r.state==='already'&&!r.selected&&!r.selectable)).toBe(true);
  expect(register(saved,`${long1}\n${long2}`,'b')).toBe(saved);
 });
 test('another language choice is still the same words',()=>{
  const saved=register(undefined,long1),lines=selectedImportLines(prepareSpeakingImport(emptyData(),long1,'own').rows);
  expect(registerSpeakingImport(saved,{id:'b',language:'en',mode:'own',lines},at)).toBe(saved);
 });
 test('spacing, line endings and labels do not make it new',()=>{
  const saved=register(undefined,long1);
  expect(prepareSpeakingImport(saved,`You:  ${long1.toUpperCase().replace(/ /g,'  ')}\r\n`,'full').rows[0].state).toBe('already');
 });
 test('whole conversation then my words only is the same words',()=>{
  const saved=register(undefined,`You:\n${long1}\n${long2}`,'a','full');
  expect(prepareSpeakingImport(saved,`${long1}\n${long2}`,'own').rows.map(r=>r.state)).toEqual(['already','already']);
 });
 test('a carried-on conversation selects only the new part',()=>{
  const saved=register(undefined,`You: ${long1}`,'a','full'),{rows}=prepareSpeakingImport(saved,`You: ${long1}\nChatGPT: Claro.\nYou: ${long2}`,'full');
  expect(ids(rows)).toEqual([long2]);
 });
 test('a turn with one new line counts only that line',()=>{
  const saved=register(undefined,long1),{rows}=prepareSpeakingImport(saved,`You:\n${long1}\n${long2}`,'full');
  expect(rows[0].state).toBe('new');
  expect(selectedImportLines(rows)).toHaveLength(1);
 });
 test('a short word said in a new place is not taken for a repeat',()=>{
  const saved=register(undefined,`${long1}\nSí`),{rows}=prepareSpeakingImport(saved,`${long2}\nSí`,'own');
  expect(rows[1]).toMatchObject({state:'new',selected:true});
 });
 test('a short word in the same place is a repeat',()=>{
  const saved=register(undefined,`${long1}\nSí`);
  expect(prepareSpeakingImport(saved,`${long1}\nSí`,'own').rows[1].state).toBe('already');
 });
 test('a long line said twice in one paste counts once',()=>{
  const {rows}=prepareSpeakingImport(emptyData(),`${long1}\n${long1}`,'own');
  expect(rows.map(r=>r.state)).toEqual(['new','repeat']);
  expect(selectedImportLines(rows)).toHaveLength(1);
 });
 test('short answers repeated in one paste all count',()=>{
  expect(selectedImportLines(prepareSpeakingImport(emptyData(),'Sí\nNo\nSí','own').rows)).toHaveLength(3);
 });
 test('a stale selection cannot register words saved meanwhile',()=>{
  const lines=selectedImportLines(prepareSpeakingImport(emptyData(),`${long1}\n${long2}`,'own').rows);
  const saved=register(undefined,long1),next=registerSpeakingImport(saved,{id:'b',language:'es',mode:'own',lines},at);
  expect(speakingImports(next)[1].confirmedChars).toBe(lines[1].chars);
 });
 test('over 100 speaking records do not forget what was registered',()=>{
  let saved=register(undefined,long1);
  for(let i=0;i<130;i++)saved=saveSpeakingAnswer({...saved,speakingRecords:speakingRecords(saved).map(r=>({...r,status:'settled' as const}))},{id:'r'+i,topicId:'other',topicTitle:'t',question:'q',answer:'답변 '+i,seconds:1},at);
  expect(prepareSpeakingImport(saved,long1,'own').rows[0].state).toBe('already');
 });
 test('a backup and restore keeps what was registered',()=>{
  const saved=register(undefined,long1),restored=validateBackup(JSON.parse(JSON.stringify(makeBackup(saved,'u'))),'u');
  expect(prepareSpeakingImport(restored.data,long1,'own').rows[0].state).toBe('already');
 });
 test.each([[null],['x'],[[null,{id:5},{id:'k'}]]])('a broken saved list loads as nothing: %j',bad=>{
  expect(speakingImports({...emptyData(),speakingImports:bad as never})).toEqual([]);
 });
});

describe('practising the same sentence again (Sophie review 1)',()=>{
 test('a sentence under 37 letters said in a later conversation is new practice',()=>{
  const saved=register(undefined,`${long1}\n${mid}`);
  expect(prepareSpeakingImport(saved,`${long2}\n${mid}`,'own').rows[1]).toMatchObject({state:'new',selected:true});
 });
 test('the same conversation pasted again is still found',()=>{
  const saved=register(undefined,`${long1}\n${mid}`);
  expect(prepareSpeakingImport(saved,`${long1}\n${mid}`,'own').rows.map(r=>r.state)).toEqual(['already','already']);
 });
 test('a sentence of 37 letters or more is found wherever it comes',()=>{
  const saved=register(undefined,long1);
  expect(prepareSpeakingImport(saved,`${long2}\n${long1}`,'own').rows[1].state).toBe('already');
 });
 test('inside one paste a sentence of 8 letters or more counts once, wherever it comes',()=>{
  const {rows}=prepareSpeakingImport(emptyData(),`${mid}\n${mid2}\n${mid}`,'own');
  expect(rows.map(r=>r.state)).toEqual(['new','new','repeat']);
  expect(selectedImportLines(rows)).toHaveLength(2);
 });
 test('a sentence already registered and said again later in the paste is not paid in its new place',()=>{
  const saved=register(undefined,mid),{rows}=prepareSpeakingImport(saved,`${mid}\n${mid2}\n${mid}`,'own');
  expect(rows.map(r=>r.state)).toEqual(['already','new','repeat']);
 });
});

describe('the number on the button is the number saved (Sophie review 2)',()=>{
 const shown=(text:string,data=emptyData())=>selectedImportLines(prepareSpeakingImport(data,text,'own').rows).reduce((n,l)=>n+l.chars,0);
 test.each([['Sí\nSí\nSí',6],['はい\nはい\nはい\nはい',8],['Sí\nNo\nSí\nNo',8]])('%j',(text,chars)=>{
  expect(shown(text)).toBe(chars);
  expect(speakingImports(register(undefined,text))[0].confirmedChars).toBe(chars);
 });
 test('the same short words pasted again are all found',()=>{
  const saved=register(undefined,'Sí\nSí\nSí');
  expect(shown('Sí\nSí\nSí',saved)).toBe(0);
  expect(prepareSpeakingImport(saved,'Sí\nSí\nSí','own').rows.every(r=>r.state==='already')).toBe(true);
 });
});

describe('the registration id comes from the words (Sophie review 5)',()=>{
 const source=(text:string,mode:'own'|'full'='own')=>speakingImportIdSource(prepareSpeakingImport(emptyData(),text,mode).rows);
 test('labels, spacing and how the accent was typed do not change it',()=>{
  expect(source(`You:  ${long1}\nChatGPT: Claro.`,'full')).toBe(source(long1));
  expect(source('Quiero un cafe\u0301 con leche')).toBe(source('Quiero un café con leche'));
 });
 test('other words give another id',()=>{
  expect(source(long1)).not.toBe(source(long2));
 });
 test('GPT words and unchosen lines are left out',()=>{
  const {rows}=prepareSpeakingImport(emptyData(),`You: ${long1}\nChatGPT: ${long2}`,'full');
  expect(speakingImportIdSource(rows)).toBe(source(long1));
 });
 test('nothing past the storage limit is cut before it is read',()=>{
  const words='palabra '.repeat(900);
  expect(source(words+'uno')).not.toBe(source(words+'dos'));
 });
});

describe('opening saved data (Sophie review)',()=>{
 test('a saved list passes the check',()=>{
  expect(()=>validateRoutineData(register(undefined,long1))).not.toThrow();
 });
 test.each([['x'],[[{id:5,fingerprints:[]}]],[[{id:'a'}]],[[{id:'a',fingerprints:[5]}]]])('a broken list is caught: %j',bad=>{
  expect(()=>validateRoutineData({...emptyData(),speakingImports:bad as never})).toThrow();
 });
});
