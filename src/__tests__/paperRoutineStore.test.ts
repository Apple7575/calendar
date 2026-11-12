import {paperSession,PaperAdapter} from '../features/paperRoutine/store';
import {paperScope,paperStorageKey} from '../features/paperRoutine/model';

const day='2026-11-13',id='paper-'+day+'-12345678-1234-4123-8123-123456789abc';
const later='paper-2026-11-14-12345678-1234-4123-8123-123456789abc';
function fixture(){
 const values=new Map<string,string>();let now=Date.parse('2026-11-12T12:00:00Z'),n=0;
 const adapter:PaperAdapter={get:jest.fn(async k=>values.get(k)??null),set:jest.fn(async(k,v)=>{values.set(k,v);}),now:()=>now,copyPhoto:jest.fn(async(_,scope,paper)=>`file:///paper-routine/${scope}/${paper}/${++n}.jpg`),ownsPhoto:(uri,scope,paper)=>uri.startsWith(`file:///paper-routine/${scope}/${paper}/`)};
 return {values,adapter,setNow:(v:string)=>{now=Date.parse(v);}};
}
function deferred<T>(){let resolve!:(v:T)=>void;const promise=new Promise<T>(r=>{resolve=r;});return {promise,resolve};}
test('scope is injective and has no raw path segments, including Unicode',()=>{
 const inputs=['a/b','a%2Fb','a..b','😀','\ud83d','a','A'];
 const scopes=inputs.map(paperScope);expect(new Set(scopes).size).toBe(inputs.length);expect(scopes.every(s=>/^u[0-9a-f]+$/.test(s))).toBe(true);expect(()=>paperScope('')).toThrow();
});
test.each(['{bad',JSON.stringify({version:2,sheets:[]})])('bad stored bytes remain intact and writes lock: %s',async raw=>{
 const {adapter,values}=fixture();values.set(paperStorageKey('a'),raw);const session=paperSession('a',adapter,()=>true);
 await expect(session.load()).rejects.toThrow();await expect(session.create(id,day,[])).rejects.toThrow();expect(adapter.set).not.toHaveBeenCalled();expect(values.get(paperStorageKey('a'))).toBe(raw);
});
test('read failure locks writes; explicit retry can recover',async()=>{
 const {adapter}=fixture();(adapter.get as jest.Mock).mockRejectedValueOnce(new Error('disk unavailable'));const session=paperSession('a',adapter,()=>true);
 await expect(session.load()).rejects.toThrow('disk');await expect(session.create(id,day,[])).rejects.toThrow();expect(adapter.set).not.toHaveBeenCalled();await session.load();expect((await session.create(id,day,[])).sheets).toHaveLength(1);
});
test.each(['nightPhoto','morningPhoto'].flatMap(field=>[null,false,0,''].map(value=>({field,value}))))('explicit invalid optional photo locks writes: $field=$value',async({field,value})=>{
 const {adapter,values}=fixture(),session=paperSession('a',adapter,()=>true);await session.load();await session.create(id,day,[]);
 const key=paperStorageKey('a'),saved=JSON.parse(values.get(key)!);saved.sheets[0][field]=value;const raw=JSON.stringify(saved);values.set(key,raw);(adapter.set as jest.Mock).mockClear();
 await expect(session.load()).rejects.toThrow();await expect(session.create(later,'2026-11-14',[])).rejects.toThrow();await expect(session.attach(id,'night','file:///cache/new.jpg',id)).rejects.toThrow();
 expect(values.get(key)).toBe(raw);expect(adapter.set).not.toHaveBeenCalled();expect(adapter.copyPhoto).not.toHaveBeenCalled();
});
test('copy then metadata await; failed metadata preserves the old attachment and retry works',async()=>{
 const {adapter,values}=fixture(),session=paperSession('a',adapter,()=>true);await session.load();await session.create(id,day,[]);
 (adapter.set as jest.Mock).mockRejectedValueOnce(new Error('full disk'));
 await expect(session.attach(id,'night','file:///cache/new.jpg',id)).rejects.toThrow('full disk');expect(JSON.parse(values.get(paperStorageKey('a'))!).sheets[0].nightPhoto).toBeUndefined();
 const result=await session.attach(id,'night','file:///cache/new.jpg',id);expect(result.sheets[0].nightPhoto?.uri).toContain('/2.jpg');
 await expect(session.attach(id,'night','file:///cache/new.jpg',id)).rejects.toThrow('이미');expect(adapter.copyPhoto).toHaveBeenCalledTimes(2);
});
test('copy failure and morning-without-night cannot write metadata',async()=>{
 const {adapter}=fixture(),session=paperSession('a',adapter,()=>true);await session.load();await session.create(id,day,[]);(adapter.set as jest.Mock).mockClear();
 (adapter.copyPhoto as jest.Mock).mockRejectedValueOnce(new Error('copy failed'));
 await expect(session.attach(id,'night','file:///cache/new.jpg',id)).rejects.toThrow('copy failed');expect(adapter.set).not.toHaveBeenCalled();
 await expect(session.attach(id,'morning','file:///cache/new.jpg',id)).rejects.toThrow();expect(adapter.set).not.toHaveBeenCalled();
});
test('same key sessions merge latest data through one queue and recover after rejected jobs',async()=>{
 const {adapter,setNow}=fixture(),a=paperSession('a',adapter,()=>true),b=paperSession('a',adapter,()=>true);await a.load();await b.load();await a.create(id,day,[]);
 await expect(b.create(id,day,[])).rejects.toThrow();setNow('2026-11-13T12:00:00Z');const next=await b.create(later,'2026-11-14',[]);expect(next.sheets.map(s=>s.id)).toEqual([id,later]);
});
test('late load and camera-copy result cannot cross an owner generation',async()=>{
 const {adapter}=fixture();let generation=1;const read=deferred<string|null>();(adapter.get as jest.Mock).mockReturnValueOnce(read.promise);
 const old=paperSession('a',adapter,()=>generation===1),loading=old.load();await Promise.resolve();generation=2;read.resolve(null);await expect(loading).rejects.toThrow('계정');
 const fresh=paperSession('a',adapter,()=>generation===2);await fresh.load();await fresh.create(id,day,[]);
 const copied=deferred<string>();(adapter.copyPhoto as jest.Mock).mockReturnValueOnce(copied.promise);const task=fresh.attach(id,'night','file:///cache/new.jpg',id);
 for(let i=0;i<8;i++)await Promise.resolve();generation=3;copied.resolve(`file:///paper-routine/${paperScope('a')}/${id}/1.jpg`);
 await expect(task).rejects.toThrow('계정');expect(adapter.set).toHaveBeenCalledTimes(1);
});
test('A→B→A retains queue; old unissued writes are rejected while new generation can load',async()=>{
 const {adapter,values}=fixture();let generation=1;const old=paperSession('a',adapter,()=>generation===1);await old.load();
 const blocked=deferred<void>();(adapter.set as jest.Mock).mockImplementationOnce(async(k,v)=>{await blocked.promise;values.set(k,v);});
 const published=old.create(id,day,[]);for(let i=0;i<8;i++)await Promise.resolve();const queued=old.create(id,day,[]);generation=2;
 const b=paperSession('b',adapter,()=>generation===2);await b.load();generation=3;
 const fresh=paperSession('a',adapter,()=>generation===3),newLoad=fresh.load();blocked.resolve();
 await expect(published).rejects.toThrow('계정');await expect(queued).rejects.toThrow('계정');expect((await newLoad).sheets).toHaveLength(1);expect(values.has(paperStorageKey('b'))).toBe(false);
});
test('rejects foreign account photo references on load without overwriting',async()=>{
 const {adapter,values}=fixture(),session=paperSession('a',adapter,()=>true);await session.load();await session.create(id,day,[]);const key=paperStorageKey('a'),data=JSON.parse(values.get(key)!);data.sheets[0].nightPhoto={uri:'file:///foreign/image.jpg',takenAt:'2026-11-12T12:00:00Z'};values.set(key,JSON.stringify(data));
 await expect(session.load()).rejects.toThrow('위치');const old=values.get(key);await expect(session.create(id,day,[])).rejects.toThrow();expect(values.get(key)).toBe(old);
});
test('morning pairs only on target routine day, never changes targetDay',async()=>{
 const {adapter,setNow}=fixture(),session=paperSession('a',adapter,()=>true);await session.load();await session.create(id,day,[]);await session.attach(id,'night','file:///cache/night.jpg',id);
 await expect(session.attach(id,'morning','file:///cache/morning.jpg',id)).rejects.toThrow('날짜');setNow('2026-11-13T00:00:00Z');const paired=await session.attach(id,'morning','file:///cache/morning.jpg',id);expect(paired.sheets[0].targetDay).toBe(day);expect(paired.sheets[0].morningPhoto).toBeDefined();
});
test('03:59→04:00 during photo copying keeps the explicit target civil date fixed',async()=>{
 const {adapter,setNow}=fixture();setNow(new Date(2026,10,13,3,59).toISOString());const session=paperSession('a',adapter,()=>true);await session.load();await session.create(id,day,[]);
 (adapter.copyPhoto as jest.Mock).mockImplementationOnce(async(_,scope,paper)=>{setNow(new Date(2026,10,13,4,0).toISOString());return `file:///paper-routine/${scope}/${paper}/boundary.jpg`;});
 const result=await session.attach(id,'night','file:///cache/night.jpg',id);expect(result.sheets[0].targetDay).toBe(day);expect(result.sheets[0].nightPhoto).toBeDefined();expect(result.sheets[0].id).toBe(id);
 const morning=await session.attach(id,'morning','file:///cache/morning.jpg',id);expect(morning.sheets[0].targetDay).toBe(day);
});
