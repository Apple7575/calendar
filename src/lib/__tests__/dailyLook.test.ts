import { dailyLookScope, parseDailyLook, validateDraft } from '../dailyLookModel';
import { createDailyLookStore, DailyLookError, type DailyLookPorts } from '../dailyLookStore';
import type { DailyLookDraft } from '../dailyLookModel';
import {copyDailyLookPhoto,freshDailyLookCache,type DailyLookFilePorts} from '../dailyLookFiles';

const id = (n:number) => `10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const now = new Date(2026,10,12,12);
const capturedAt = now.toISOString();
const draft = (n=1):DailyLookDraft => ({id:id(n),day:'2026-11-12',face:{captureId:id(n+10),uri:'file:///cache/face.jpg',hash:'a'.repeat(64),width:300,height:400,capturedAt},outfit:{captureId:id(n+20),uri:'file:///cache/outfit.jpg',hash:'b'.repeat(64),width:300,height:400,capturedAt}});
function fixture() {
  let raw:string|null=null, serial=100;
  const ports:DailyLookPorts={read:jest.fn(async()=>raw),write:jest.fn(async(_k,value)=>{raw=value}),copy:jest.fn(async()=>{}),uuid:()=>id(serial++),now:()=>now};
  return {ports,store:createDailyLookStore(ports),raw:(value:string|null)=>{raw=value}};
}
describe('daily look private model and storage',()=>{
  it('encodes account paths and rejects missing/oversize scopes',()=>{
    expect(dailyLookScope('../A/한')).toMatch(/^u[0-9a-f]+$/);
    expect(dailyLookScope('A')).not.toBe(dailyLookScope('a'));
    expect(()=>dailyLookScope('')).toThrow();
    expect(()=>dailyLookScope('a'.repeat(61))).toThrow();
  });
  it('distinguishes absent metadata from corrupt metadata, never repairs it',()=>{
    expect(parseDailyLook(null)).toEqual({version:1,sessions:[]});
    for(const value of ['', '{}','null','{"version":2,"sessions":[]}']) expect(()=>parseDailyLook(value)).toThrow();
  });
  it('uses the existing 04:00 day and rejects crossing it',()=>{
    const d=draft(); const before=new Date(2026,10,13,3,59);const after=new Date(2026,10,13,4);
    expect(()=>validateDraft(d,before)).not.toThrow();
    expect(()=>validateDraft(d,after)).toThrow();
    d.face.capturedAt=new Date(2026,10,12,3,59).toISOString();
    expect(()=>validateDraft(d,now)).toThrow();
  });
  it('locks writes until a successful read and after a parse/read failure',async()=>{
    const {store,ports,raw}=fixture();const owner=store.owner('A');
    await expect(owner.save(draft(),()=>true)).rejects.toMatchObject({code:'locked'});
    raw('broken');await expect(owner.load(()=>true)).rejects.toMatchObject({code:'read'});
    await expect(owner.save(draft(),()=>true)).rejects.toMatchObject({code:'locked'});
    expect(ports.copy).not.toHaveBeenCalled();expect(ports.write).not.toHaveBeenCalled();
    raw(null);await owner.load(()=>true);await owner.save(draft(),()=>true);
    expect(ports.copy).toHaveBeenCalledTimes(2);expect(ports.write).toHaveBeenCalledTimes(1);
  });
  it('awaits both copies and metadata; retries same session idempotently',async()=>{
    const {store,ports}=fixture();const owner=store.owner('A');await owner.load(()=>true);
    const first=await owner.save(draft(),()=>true);const second=await owner.save(draft(),()=>true);
    expect(second).toEqual(first);expect(ports.copy).toHaveBeenCalledTimes(2);expect(ports.write).toHaveBeenCalledTimes(1);
    expect(parseDailyLook(JSON.stringify({version:1,sessions:[first]})).sessions).toHaveLength(1);
    const foreign={...first,face:{...first.face,fileName:'../other.jpg'}};
    expect(()=>parseDailyLook(JSON.stringify({version:1,sessions:[foreign]}))).toThrow();
  });
  it('serializes competing owners of the same key without replacing a saved day',async()=>{
    const {store,ports}=fixture();const a=store.owner('A'),b=store.owner('A');await a.load(()=>true);await b.load(()=>true);
    const results=await Promise.allSettled([a.save(draft(1),()=>true),b.save(draft(2),()=>true)]);
    expect(results.map(r=>r.status)).toEqual(['fulfilled','rejected']);expect(ports.write).toHaveBeenCalledTimes(1);
  });
  it.each(['copy','write'] as const)('does not report success on %s failure and the queue recovers',async stage=>{
    const {store,ports}=fixture();const owner=store.owner('A');await owner.load(()=>true);
    (ports[stage] as jest.Mock).mockRejectedValueOnce(new Error('failure'));
    await expect(owner.save(draft(),()=>true)).rejects.toBeInstanceOf(DailyLookError);
    const saved=await owner.save(draft(),()=>true);expect(saved.id).toBe(draft().id);
  });
  it('rejects exact-byte duplicates within the pair before copying',async()=>{
    const {store,ports}=fixture();const owner=store.owner('A');await owner.load(()=>true);const d=draft();d.outfit.hash=d.face.hash;
    await expect(owner.save(d,()=>true)).rejects.toMatchObject({code:'duplicate'});expect(ports.copy).not.toHaveBeenCalled();
  });
  it('rejects stale A→B→A operations using generation identity',async()=>{
    const {store,ports}=fixture();const owner=store.owner('A');let generation=1;const current=()=>generation===1;
    await owner.load(current);generation=3;
    await expect(owner.save(draft(),current)).rejects.toMatchObject({code:'stale'});expect(ports.write).not.toHaveBeenCalled();
  });
  it('rechecks stale identity after copy and before metadata write',async()=>{
    const {store,ports}=fixture();const owner=store.owner('A');let active=true;await owner.load(()=>active);
    (ports.copy as jest.Mock).mockImplementationOnce(async()=>{active=false});
    await expect(owner.save(draft(),()=>active)).rejects.toMatchObject({code:'stale'});expect(ports.write).not.toHaveBeenCalled();
  });
  it('locks on IO read failure and never overwrites another account',async()=>{
    const {store,ports}=fixture();const owner=store.owner('A');
    (ports.read as jest.Mock).mockRejectedValueOnce(new Error('IO'));
    await expect(owner.load(()=>true)).rejects.toMatchObject({code:'read'});
    await expect(owner.save(draft(),()=>true)).rejects.toMatchObject({code:'locked'});
    expect(store.owner('B').key).not.toBe(owner.key);expect(ports.write).not.toHaveBeenCalled();
  });
  it('keeps an already-issued old write ordered before a new A load',async()=>{
    const {store,ports,raw}=fixture();const old=store.owner('A');await old.load(()=>true);
    let finish!:()=>void,issued!:()=>void,active=true;
    const started=new Promise<void>(resolve=>{issued=resolve});
    (ports.write as jest.Mock).mockImplementationOnce(async(_key,value)=>{issued();await new Promise<void>(resolve=>{finish=resolve});raw(value)});
    const oldResult=old.save(draft(),()=>active).catch(error=>error);
    await started;active=false;const newer=store.owner('A');const load=newer.load(()=>true);
    finish();expect(await oldResult).toMatchObject({code:'stale'});expect((await load).sessions).toHaveLength(1);
    expect(ports.write).toHaveBeenCalledTimes(1);
  });
  it('validates schema and photo paths before exposing references',async()=>{
    const {store}=fixture();const owner=store.owner('A');await owner.load(()=>true);const saved=await owner.save(draft(),()=>true);
    for(const fileName of ['../x.jpg','file:///x.jpg','%2e%2e/x.jpg',saved.face.fileName.replace('-face-','-outfit-')]){
      expect(()=>parseDailyLook(JSON.stringify({version:1,sessions:[{...saved,face:{...saved.face,fileName}}]}))).toThrow();
    }
    expect(()=>parseDailyLook(JSON.stringify({version:1,sessions:[saved,saved]}))).toThrow();
  });
});
describe('native file guard algorithm with synthetic file ports (no Expo disk IO)',()=>{
 function files(){const sizes=new Map<string,number>([['file:///cache/new.jpg',200]]);const ports:DailyLookFilePorts={cacheRoot:'file:///cache/',documentRoot:'file:///documents/',stat:uri=>({exists:sizes.has(uri),size:sizes.get(uri)??0}),ensureDirectory:jest.fn(),copy:jest.fn((source,target)=>{sizes.set(target,sizes.get(source)!);})};return {sizes,ports};}
 const name=`${id(1)}-face-${id(100)}.jpg`,scope=dailyLookScope('fake');
 it('rejects external cache URIs and path/encoding bypasses before stat',()=>{
   const {ports}=files();ports.stat=jest.fn(ports.stat);
   for(const uri of ['file:///other/a.jpg','file:///cache2/a.jpg','file:///cache/../x.jpg','file:///cache/%2e%2e/x.jpg','file:///cache/a.jpg?x=1','https://example.invalid/a.jpg'])expect(()=>freshDailyLookCache(uri,ports)).toThrow();
   expect(ports.stat).not.toHaveBeenCalled();
 });
 it('keeps source and fails on destination collision or wrong copy size',()=>{
   const {ports,sizes}=files();const target=`file:///documents/daily-look/${scope}/${name}`;sizes.set(target,50);
   expect(()=>copyDailyLookPhoto(scope,'file:///cache/new.jpg',name,ports)).toThrow('destination exists');expect(ports.copy).not.toHaveBeenCalled();expect(sizes.get(target)).toBe(50);
   sizes.delete(target);ports.copy=jest.fn((_source,target)=>{sizes.set(target,1)});
   expect(()=>copyDailyLookPhoto(scope,'file:///cache/new.jpg',name,ports)).toThrow('copy failed');expect(sizes.get('file:///cache/new.jpg')).toBe(200);
   sizes.delete(target);ports.copy=jest.fn(()=>{throw new Error('synthetic copy IO')});
   expect(()=>copyDailyLookPhoto(scope,'file:///cache/new.jpg',name,ports)).toThrow('synthetic copy IO');expect(sizes.get('file:///cache/new.jpg')).toBe(200);
 });
 it('rejects missing/empty/oversize source, bad scope and invalid filename',()=>{
   const {ports,sizes}=files();for(const size of [0,30_000_001]){sizes.set('file:///cache/new.jpg',size);expect(()=>copyDailyLookPhoto(scope,'file:///cache/new.jpg',name,ports)).toThrow();}
   expect(()=>copyDailyLookPhoto('../owner','file:///cache/new.jpg',name,ports)).toThrow();expect(()=>copyDailyLookPhoto(scope,'file:///cache/new.jpg','../x.jpg',ports)).toThrow();expect(ports.copy).not.toHaveBeenCalled();
 });
});
