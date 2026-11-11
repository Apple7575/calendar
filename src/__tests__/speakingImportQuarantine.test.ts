jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,type RoutineData} from '../lib/routineModel';
import {openSavedData} from '../lib/safeLoad';
import {makeBackup,openBackup} from '../lib/routineBackup';
import {prepareSpeakingImport,registerSpeakingImport,selectedImportLines,speakingImportCredit,speakingImports} from '../lib/speakingImport';

const now=new Date('2026-11-11T03:00:00Z');
const sentence='Quiero un café con leche y un pastel de manzana, por favor.';
const other='Hoy voy a estudiar una nueva lección antes de preparar la cena con mi familia.';
const copy=<T,>(x:T):T=>JSON.parse(JSON.stringify(x));
const lines=(data:RoutineData,text=sentence)=>selectedImportLines(prepareSpeakingImport(data,text,'own').rows);
const save=(data:RoutineData,id='original',text=sentence)=>registerSpeakingImport(data,{id,language:'es',mode:'own',lines:lines(data,text)},now.getTime());
const damaged=()=>{
 const data=save(emptyData());data.speakingImports![0].confirmedChars=-1;
 return {data,original:copy(data.speakingImports![0]),opened:openSavedData(data,now)};
};

test('Ada reproducer: a quarantined import still marks the same sentence already registered',()=>{
 const {original,opened}=damaged();
 expect(opened.setAside).toContainEqual({at:now.toISOString(),where:'speakingImports[0]',value:original});
 expect(speakingImports(opened)).toEqual([]);
 expect(prepareSpeakingImport(opened,sentence,'own').rows[0]).toMatchObject({state:'already',selected:false,selectable:false});
 expect(save(opened,'retry')).toBe(opened);
});

test('stale selections cannot credit or register a quarantined fingerprint',()=>{
 const stale=lines(emptyData()),{opened}=damaged();
 expect(speakingImportCredit(opened,stale,'es',now.getTime())).toMatchObject({lines:[],credited:0,paid:0,minutes:0});
 expect(registerSpeakingImport(opened,{id:'retry',language:'es',mode:'own',lines:stale},now.getTime())).toBe(opened);
});

test('a quarantined registration id remains used even if the supplied lines differ',()=>{
 const {opened}=damaged();
 expect(registerSpeakingImport(opened,{id:'original',language:'es',mode:'own',lines:lines(emptyData(),other)},now.getTime())).toBe(opened);
});

test('two synthetic backup round trips keep the block and preserve the damaged original',()=>{
 const {original,opened}=damaged();let restored=opened;
 for(let i=0;i<2;i++)restored=openBackup(copy(makeBackup(restored,'synthetic-owner')),'synthetic-owner',now).data;
 expect(prepareSpeakingImport(restored,sentence,'own').rows[0].state).toBe('already');
 expect(restored.setAside?.find(r=>r.where==='speakingImports[0]')?.value).toEqual(original);
 expect(JSON.stringify(restored)).not.toContain(sentence);
});

test('intact rows and quarantined rows both keep their markers',()=>{
 const data=save(save(emptyData()),'other',other);data.speakingImports![0].confirmedChars=-1;
 const opened=openSavedData(data,now);
 expect(speakingImports(opened).map(r=>r.id)).toEqual(['other']);
 expect(prepareSpeakingImport(opened,sentence+'\n'+other,'own').rows.map(r=>r.state)).toEqual(['already','already']);
});

test('a whole list kept aside contributes markers but no active records or restored payouts',()=>{
 const saved=save(emptyData()),record=saved.speakingImports![0];
 const data={...emptyData(),setAside:[{at:now.toISOString(),where:'speakingImports',value:[record]}]};
 expect(speakingImports(data)).toEqual([]);
 expect(prepareSpeakingImport(data,sentence,'own').rows[0].state).toBe('already');
 expect(save(data,'retry')).toBe(data);
 expect(data.days).toEqual(emptyData().days);
});

test('only valid string markers are salvaged from a damaged row without coercion',()=>{
 const data=save(emptyData()),fingerprint=data.speakingImports![0].fingerprints[0];
 data.speakingImports![0].fingerprints=[null,1,fingerprint,{}] as never;
 const opened=openSavedData(data,now);
 expect(prepareSpeakingImport(opened,sentence,'own').rows[0].state).toBe('already');
 expect(speakingImportCredit(opened,[{fingerprint:'1',chars:10}],'es',now.getTime()).credited).toBe(5);
});

test('unrelated paths and malformed values cannot supply import markers or crash the reader',()=>{
 const record=save(emptyData()).speakingImports![0];
 const data={...emptyData(),setAside:[
  {at:'',where:'words[0]',value:record},{at:'',where:'speakingImportsFake[0]',value:record},
  {at:'',where:'speakingImports[0].extra',value:record},
  ...[null,1,'broken',[],{id:1,fingerprints:'broken'}].map(value=>({at:'',where:'speakingImports[0]',value})),
 ]};
 expect(prepareSpeakingImport(data,sentence,'own').rows[0].state).toBe('new');
 expect(()=>prepareSpeakingImport({...data,setAside:null as never},sentence,'own')).not.toThrow();
});

test('reading quarantined markers is read-only and fresh speech still uses the existing credit calculation',()=>{
 const {opened}=damaged(),before=copy(opened);
 const preview=speakingImportCredit(opened,lines(emptyData(),other),'es',now.getTime());
 expect(preview.credited).toBe(Math.floor(lines(emptyData(),other).reduce((n,l)=>n+l.chars,0)/2));
 expect(speakingImports(opened)).toEqual([]);
 expect(opened).toEqual(before);
});
