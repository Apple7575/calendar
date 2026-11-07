import {addDeck,emptyData,emptyDay,RoutineData} from '../lib/routineModel';
import {openSavedData,setAsideCount,validateRoutineData} from '../lib/safeLoad';
import {openBackup,validateBackup} from '../lib/routineBackup';
import {PROPOSED_MONEY_RATES,recordMoneyExpense,refundMoneyExpense,startMoneyRewards} from '../lib/moneyRewards';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** S1-08: a record that fails one check opens with only the failing lines set aside, kept as they were. */
const NOW=new Date('2026-11-07T12:00:00Z');
const uid='11111111-1111-4111-8111-111111111111';
function record():RoutineData{
 const d=addDeck(emptyData(),'단어',[{front:'一',back:'1'},{front:'二',back:'2'},{front:'三',back:'3'}],'d');
 d.days['2026-11-05']=emptyDay();d.days['2026-11-06']=emptyDay();
 d.bookSessions=[1,2].map(i=>({id:`s${i}`,subject:'수학',startedAt:'2026-11-06T01:00:00Z',completedAt:'2026-11-06T02:00:00Z',seconds:1500,note:'',next:''}));
 return d;
}
const brokenWord=(d:RoutineData,i:number)=>{d.words[i]={...d.words[i],card:{...d.words[i].card,due:'not a date'}};};

test('a record that passes every check opens as it is',()=>{
 const d=record(),opened=openSavedData(d,NOW);
 expect(opened).toBe(d);expect(setAsideCount(opened)).toBe(0);
});

test('one broken word is set aside; the other words and records open, in order',()=>{
 const d=record();brokenWord(d,1);const original=d.words[1];
 const opened=openSavedData(d,NOW);
 expect(opened.words.map(w=>w.front)).toEqual(['一','三']);
 expect(Object.keys(opened.days)).toEqual(['2026-11-05','2026-11-06']);expect(opened.bookSessions).toHaveLength(2);
 expect(opened.setAside).toEqual([{at:NOW.toISOString(),where:'words[1]',value:original}]);
 expect(()=>validateRoutineData(opened)).not.toThrow();
});

test('several broken lines in different places are each set aside alone',()=>{
 const d=record();brokenWord(d,0);
 d.bookSessions![1]={...d.bookSessions![1],seconds:-5};
 d.days['2026-11-05']={...emptyDay(),responses:NaN};
 d.bookTimer={phase:'focus',endsAt:1,remaining:60,duration:7} as any; // a focus length no table has
 const opened=openSavedData(d,NOW);
 expect(opened.setAside!.map(r=>r.where).sort()).toEqual(['bookSessions[1]','bookTimer','days.2026-11-05.responses','words[0]']);
 expect(opened.words).toHaveLength(2);expect(opened.bookSessions!.map(s=>s.id)).toEqual(['s1']);
 // A day is never dropped whole (PM 가): only the broken field is kept aside and opens as an empty day's value.
 expect(Object.keys(opened.days)).toEqual(['2026-11-05','2026-11-06']);expect(opened.days['2026-11-05'].responses).toBe(0);expect(opened.bookTimer).toBeUndefined();
 expect(setAsideCount(opened)).toBe(4);
});

test('when every line is broken the app still opens, empty, with all of them kept aside and its dates kept',()=>{
 const d=record();d.words.forEach((_,i)=>brokenWord(d,i));
 for(const k of Object.keys(d.days))d.days[k]={...emptyDay(),complete:'x' as any};
 d.bookSessions=d.bookSessions!.map(s=>({...s,completedAt:'never'}));
 const opened=openSavedData(d,NOW);
 expect(opened.words).toEqual([]);expect(opened.days).toEqual({'2026-11-05':emptyDay(),'2026-11-06':emptyDay()});expect(opened.bookSessions).toEqual([]);
 expect(setAsideCount(opened)).toBe(7);expect(opened.decks).toEqual(d.decks);
});

test('lines set aside earlier stay, and new ones are added after them',()=>{
 const d=record();brokenWord(d,2);const earlier={at:'2026-11-01T00:00:00.000Z',where:'words[9]',value:{id:'old'}};
 d.setAside=[earlier];
 const opened=openSavedData(d,NOW);
 expect(opened.setAside).toEqual([earlier,{at:NOW.toISOString(),where:'words[2]',value:d.words[2]}]);
 // Opening again changes nothing: the record now passes.
 expect(openSavedData(opened,NOW)).toBe(opened);
});

test('build-50 money lines are still repaired, not set aside; a truly broken money line is',()=>{
 let d=startMoneyRewards(record(),'2026-11-06','wallet',PROPOSED_MONEY_RATES,NOW);
 d=refundMoneyExpense(recordMoneyExpense(d,'e1',3000,'간식',NOW),'e1',NOW);
 d.money!.entries.push({id:'promise:2026-11-05',kind:'adjustment',amount:500,at:NOW.toISOString(),note:'약속'} as any);
 d.money!.entries.push({id:'bad',kind:'reward',amount:1.5,at:NOW.toISOString(),note:'?'} as any);
 const opened=openSavedData(d,NOW);
 expect(opened.setAside!.map(r=>r.where)).toEqual(['money.entries[3]']);
 expect(opened.money!.entries.map(e=>[e.id,e.kind])).toEqual([['e1','expense'],['refund:e1','refund'],['promise:2026-11-05','reward']]);
});

test('a wallet whose own fields are broken is set aside whole',()=>{
 const d=startMoneyRewards(record(),'2026-11-06','wallet',PROPOSED_MONEY_RATES,NOW);d.money={...d.money!,startedAt:'?'};
 const opened=openSavedData(d,NOW);
 expect(opened.setAside!.map(r=>r.where)).toEqual(['money']);expect(opened.setAside![0].value).toEqual(d.money);
 // No entries yet, so nothing to carry over: a new wallet with the same rates, started now.
 expect(opened.money).toEqual({id:'wallet',startedAt:NOW.toISOString(),rates:d.money!.rates,days:{},entries:[]});
});

test('a record that is not routine data at all is still refused',()=>{
 expect(()=>openSavedData({version:2} as any,NOW)).toThrow();
 expect(()=>openSavedData(null as any,NOW)).toThrow();
});

test('a record with lines set aside can be backed up again',()=>{
 const d=record();brokenWord(d,0);
 const opened=openSavedData(d,NOW);
 expect(()=>validateBackup({schema:'routine.backup.v1',userId:uid,createdAt:NOW.toISOString(),data:opened},uid)).not.toThrow();
});

test('opening a backup file sets aside its broken lines but still checks whose backup it is',()=>{
 const d=record();brokenWord(d,1);
 const file={schema:'routine.backup.v1',userId:uid,createdAt:NOW.toISOString(),data:d};
 expect(()=>validateBackup(JSON.parse(JSON.stringify(file)),uid)).toThrow();
 const opened=openBackup(JSON.parse(JSON.stringify(file)),uid,NOW);
 expect(opened.data.words).toHaveLength(2);expect(setAsideCount(opened.data)).toBe(1);
 expect(()=>openBackup(JSON.parse(JSON.stringify(file)),'22222222-2222-4222-8222-222222222222',NOW)).toThrow('같은 계정');
});

test('the backup check refuses a set-aside list that is not a list',()=>{
 const d={...record(),setAside:'x' as any};
 expect(()=>validateBackup({schema:'routine.backup.v1',userId:uid,createdAt:NOW.toISOString(),data:d},uid)).toThrow();
});

// Time limits are loose on purpose: other sessions run jest on this machine too, and a busy machine once broke 5 s.
test('a large record with every word broken still opens in a few seconds',()=>{
 const d=addDeck(emptyData(),'단어',Array.from({length:3000},(_,i)=>({front:`w${i}`,back:'뜻'})),'d');
 d.words.forEach((_,i)=>brokenWord(d,i));
 const t=Date.now(),opened=openSavedData(d,NOW);
 expect(opened.words).toEqual([]);expect(setAsideCount(opened)).toBe(3000);
 expect(Date.now()-t).toBeLessThan(15000);
},30000);

test('a large record with one broken word keeps the rest',()=>{
 const rows=(n:string)=>Array.from({length:10000},(_,i)=>({front:`${n}${i}`,back:'뜻'})),d=addDeck(addDeck(emptyData(),'가',rows('a'),'a'),'나',rows('b'),'b');brokenWord(d,12345);
 const t=Date.now(),opened=openSavedData(d,NOW);
 expect(opened.words).toHaveLength(19999);expect(opened.setAside!.map(r=>r.where)).toEqual(['words[12345]']);
 expect(Date.now()-t).toBeLessThan(15000);
},30000);

test('a "__proto__" key in a file never changes the opened record, and is kept aside like any other line',()=>{
 const d=record();brokenWord(d,0);
 const file:RoutineData=JSON.parse(JSON.stringify(d).replace(/^\{/,'{"__proto__":{"polluted":true},"constructor":{"x":1},'));
 const opened=openSavedData(file,NOW);
 expect(Object.getPrototypeOf(opened)).toBe(Object.prototype);expect((opened as any).polluted).toBeUndefined();
 expect(Object.prototype.hasOwnProperty.call(opened,'constructor')).toBe(false);
 expect(opened.setAside!.map(r=>r.where).sort()).toEqual(['__proto__','constructor','words[0]']);
 expect(opened.setAside!.find(r=>r.where==='__proto__')!.value).toEqual({polluted:true});
});
